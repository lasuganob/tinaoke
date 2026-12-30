-- Phase 11 Migration 0009: Playback Engine and Display Leases (P01/03/04/10/12/17/18)
-- Target: LOCAL / AUTHORIZED TEST DATABASE ONLY.
-- Source contract: docs/domain/playback_lifecycle.md, docs/architecture/display_ownership.md

-- ---------------------------------------------------------------------------
-- One room lock serializes controls, lease rotation, events and due transitions.
-- Heartbeats use the shared room lock from room_sync. Record returns even when
-- the executor misses the entire presence window between two polls.
-- ---------------------------------------------------------------------------
alter table app_private.display_sessions add column ready boolean not null default false;
alter table app_private.playback_state add column failure_ids uuid[] not null default '{}';
alter table app_private.reservations add column retry_count smallint not null default 0
  check (retry_count between 0 and 2);

create or replace function app_private.clear_absence_deadline()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.revoked_at is null then
    update app_private.playback_state
    set error_deadline = null
    where room_id = new.room_id and error_deadline is not null;
  end if;
  return new;
end;
$$;

revoke all on function app_private.clear_absence_deadline() from public, anon, authenticated;
create trigger host_returned after insert or update of last_seen_at on app_private.host_presence
  for each row execute function app_private.clear_absence_deadline();

-- ---------------------------------------------------------------------------
-- app_private.playback_step: called only through the two scoped entry points
-- below or by a separately authorized database reconciler (action TICK).
-- ---------------------------------------------------------------------------
create or replace function app_private.playback_step(
  p_room uuid,
  p_action text,
  p_input jsonb,
  p_secret text default null,
  p_executor boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  r app_private.rooms;
  s app_private.playback_state;
  d app_private.display_sessions;
  q app_private.reservations;
  a app_private.performance_attempts;
  cmd app_private.playback_commands;
  receipt app_private.mutation_receipts;
  actor uuid := app_private.current_identity_id();
  owner_ok boolean;
  own_song boolean;
  live boolean;
  ready boolean;
  now_at timestamptz;
  last_host timestamptz;
  claim uuid;
  token text;
  v_request uuid;
  scope_key text;
  body bytea;
  result jsonb;
  context jsonb;
  changed boolean := false;
  queue_changed boolean := false;
  advance boolean := false;
  interrupt boolean := false;
  issue text;
  settle text;
  retry boolean := false;
  restart boolean := false;
  event_kind text;
  video text;
  stale constant jsonb := '{"error":"Playback changed. Refresh and try again."}';
  denied constant jsonb := '{"error":"Access denied"}';
  invalid constant jsonb := '{"error":"Action unavailable"}';
begin
  if p_action is null or jsonb_typeof(p_input) is distinct from 'object' then
    return invalid;
  end if;
  select * into r from app_private.rooms where id = p_room and status = 'active' for update;
  if not found then return denied; end if;
  select * into s from app_private.playback_state where room_id = p_room for update;
  if not found then return invalid; end if;
  now_at := clock_timestamp();
  owner_ok := coalesce(actor = r.owner_identity_id, false);
  select * into d from app_private.display_sessions where id = s.active_display_id and room_id = p_room;
  live := coalesce(d.status = 'active' and d.lease_expires_at > now_at and d.epoch = s.display_epoch, false);
  ready := live and d.ready;
  select * into q from app_private.reservations where id = s.current_reservation_id;
  select * into a from app_private.performance_attempts where id = s.current_attempt_id;
  select * into cmd from app_private.playback_commands where id = s.pending_command_id;
  own_song := exists (
    select 1 from app_private.room_members where id = q.singer_member_id
      and identity_id = actor and status = 'active' and room_id = p_room
  );
  context := jsonb_build_object('epoch', s.display_epoch::text, 'generation', s.generation::text,
    'attempt', s.current_attempt_id, 'phase', s.phase, 'command', s.pending_command_id);

  -- Only a verified host can issue a capability. A room UUID never grants control.
  if p_executor then
    if p_secret is null or p_secret !~ '^[0-9a-f]{64}$' then return denied; end if;
    if p_action = 'CLAIM' then
      update app_private.display_launch_tokens set consumed_at = now_at
      where room_id = p_room and token_hash = sha256(convert_to(p_secret, 'UTF8'))
        and consumed_at is null and revoked_at is null and expires_at > now_at and method = 'tv_browser';
      if not found then return denied; end if;
      token := encode(extensions.gen_random_bytes(32), 'hex');
      insert into app_private.display_sessions(room_id, method, credential_hash, created_at)
      values (p_room, 'tv_browser', sha256(convert_to(token, 'UTF8')), now_at)
      returning id into claim;
      update app_private.display_launch_tokens set pending_display_id = claim
        where token_hash = sha256(convert_to(p_secret, 'UTF8'));
      changed := true;
    elsif p_action = 'POLL' and exists (
      select 1 from app_private.display_sessions where room_id = p_room
        and credential_hash = sha256(convert_to(p_secret, 'UTF8')) and status = 'pending'
        and created_at + interval '5 minutes' > now_at
    ) then
      return '{"pending":true}';
    elsif not live or d.credential_hash <> sha256(convert_to(p_secret, 'UTF8')) then
      return denied;
    end if;
    scope_key := 'display:' || d.id;
  elsif p_action <> 'TICK' then
    if not app_private.is_room_owner_or_active_member(p_room) then return denied; end if;
    if p_action = 'READ' then
      return jsonb_build_object(
        'context', context, 'ready', ready, 'owner', owner_ok,
        'canStop', own_song and a.started_at is not null and s.phase in ('PLAYING','PAUSED','BUFFERING','BLOCKED'),
        'started', a.started_at is not null,
        'title', (select title from app_private.media_catalog where id = q.media_id and expires_at > now_at),
        'hasQueue', exists (select 1 from app_private.reservations where room_id = p_room and position = 1),
        'retries', coalesce(q.retry_count, 0), 'continuation', s.continuation,
        'deadline', s.phase_deadline, 'reason', s.reason_code,
        'claims', case when owner_ok then (
          select coalesce(jsonb_agg(jsonb_build_object('id', id, 'created', created_at)), '[]')
          from app_private.display_sessions where room_id = p_room and status = 'pending'
            and created_at + interval '5 minutes' > now_at
        ) else '[]'::jsonb end
      );
    end if;
    if not owner_ok and p_action <> 'STOP_MINE' then return denied; end if;
    if p_action = 'ISSUE' then
      token := encode(extensions.gen_random_bytes(32), 'hex');
      insert into app_private.display_launch_tokens(room_id, issued_by_identity_id, token_hash, method, expires_at)
      values (p_room, actor, sha256(convert_to(token, 'UTF8')), 'tv_browser', now_at + interval '5 minutes');
      return jsonb_build_object('token', token);
    end if;
    scope_key := 'user:' || actor;
  end if;

  if p_action not in ('TICK','POLL','CLAIM') then
    v_request := (p_input->>'request')::uuid;
    if v_request is null then return invalid; end if;
    body := sha256(convert_to(jsonb_build_array(p_room, p_action, p_input)::text, 'UTF8'));
    select * into receipt from app_private.mutation_receipts
      where actor_scope = scope_key and operation = 'playback' and request_id = v_request;
    if found then
      if receipt.body_hash <> body then return invalid; end if;
      return receipt.result_ref;
    end if;
    if p_input->'context' is distinct from context then return stale; end if;
  end if;

  -- Rotation fences the previous executor before any new command can be sent.
  if p_action in ('TRANSFER','DECLINE') then
    select id into claim from app_private.display_sessions where room_id = p_room
      and id = (p_input->>'claim')::uuid and status = 'pending'
      and created_at + interval '5 minutes' > now_at;
    if not found then return stale; end if;
    if p_action = 'DECLINE' then
      update app_private.display_sessions set status = 'revoked', revoked_at = now_at where id = claim;
    end if;
    changed := true;
  end if;
  if p_action = 'TRANSFER' or (p_action = 'CLAIM' and not live) then
    update app_private.display_sessions set status = 'revoked', revoked_at = now_at
      where room_id = p_room and status = 'active';
    s.display_epoch := s.display_epoch + 1;
    s.active_display_id := claim;
    update app_private.display_sessions set status = 'active', epoch = s.display_epoch,
      lease_expires_at = now_at + interval '30 seconds', last_seen_at = now_at
      where id = claim returning * into d;
    interrupt := true;
    ready := false;
  elsif p_action in ('TICK','POLL') then
    if not live and s.active_display_id is not null then
      update app_private.display_sessions set status = 'expired', revoked_at = now_at where id = d.id;
      s.active_display_id := null;
      interrupt := true;
    elsif p_action = 'POLL' and p_input->'heartbeat' = 'true'::jsonb then
      update app_private.display_sessions set last_seen_at = now_at, lease_expires_at = now_at + interval '30 seconds'
        where id = d.id;
    end if;
    if cmd.deadline_at <= now_at then
      update app_private.playback_commands set status = 'expired' where id = cmd.id;
      interrupt := true;
    end if;
    if not interrupt and ready then
      if s.phase = 'COUNTDOWN' and s.phase_deadline <= now_at then
        issue := 'LOAD';
      elsif s.phase = 'CLEARING' and cmd.id is null then
        issue := 'CLEAR';
      elsif s.phase = 'ERROR' then
        select max(last_seen_at) into last_host from app_private.host_presence
          where room_id = p_room and host_identity_id = r.owner_identity_id and revoked_at is null;
        if last_host is null or last_host <= now_at - interval '30 seconds' then
          if s.error_deadline is null then
            s.error_deadline := greatest(s.updated_at, last_host + interval '30 seconds') + interval '30 seconds';
            changed := true;
          end if;
          if s.error_deadline <= now_at then settle := 'failed'; end if;
        end if;
      end if;
    end if;
    if s.phase = 'SCORING' and s.phase_deadline <= now_at then advance := true; end if;

  -- Display events must match the full server-issued context and command.
  elsif p_executor and p_action <> 'CLAIM' then
    if cmd.deadline_at <= now_at then return stale; end if;
    event_kind := p_action;
    if p_action = 'READY' and not ready then
      update app_private.display_sessions set ready = true where id = d.id;
      ready := true;
    elsif not ready then
      return invalid;
    elsif p_action = 'CLEARED' and cmd.type = 'CLEAR' and s.phase = 'CLEARING' then
      advance := s.continuation = 'advance';
      s.phase := 'IDLE';
      s.sequence_running := false;
      s.continuation := null;
    elsif p_action = 'PLAYING' and (
      (s.phase in ('LOADING','BLOCKED','BUFFERING') and coalesce(cmd.type,'LOAD') in ('LOAD','RESUME'))
      or (s.phase = 'PAUSED' and cmd.type = 'RESUME')
    ) then
      update app_private.performance_attempts set status = 'started', started_at = coalesce(started_at, now_at)
        where id = a.id;
      update app_private.reservations set status = 'playing' where id = q.id;
      s.phase := 'PLAYING';
    elsif p_action = 'PAUSED' and a.started_at is not null and
      (cmd.type = 'PAUSE' or (s.phase = 'BUFFERING' and cmd.id is null)) then
      s.phase := 'PAUSED';
    elsif p_action = 'BUFFERING' and s.phase in ('LOADING','PLAYING') then
      s.phase := 'BUFFERING';
    elsif p_action = 'AUTOPLAY_BLOCKED' and s.phase in ('LOADING','PLAYING','BUFFERING','PAUSED') then
      s.phase := 'BLOCKED';
    elsif p_action = 'ENDED' and a.started_at is not null and s.phase in ('PLAYING','PAUSED','BUFFERING') then
      settle := 'completed';
      s.failure_ids := '{}';
    elsif p_action = 'ERROR' and s.phase in ('LOADING','PLAYING','BUFFERING','PAUSED','BLOCKED') then
      if p_input->>'reason' in ('VIDEO_REMOVED','VIDEO_PRIVATE','EMBED_DENIED','VIDEO_UNAVAILABLE') then
        if not q.id = any(s.failure_ids) then s.failure_ids := array_append(s.failure_ids, q.id); end if;
        if cardinality(s.failure_ids) >= 3 then
          interrupt := true;
        else
          s.phase := 'ERROR';
          s.reason_code := p_input->>'reason';
        end if;
      else
        interrupt := true;
      end if;
    else
      return invalid;
    end if;
    if cmd.id is not null and p_action <> 'BUFFERING' then
      update app_private.playback_commands set ack_at = now_at,
        status = case when p_action in ('CLEARED','PLAYING','PAUSED') then 'acknowledged'
                      when p_action = 'ENDED' then 'superseded' else 'failed' end,
        result_code = p_action where id = cmd.id;
      s.pending_command_id := null;
    end if;
    changed := true;
  elsif p_action not in ('CLAIM','TRANSFER','DECLINE') then
    -- Human controls. Stop and skip can supersede pending transport requests.
    if p_action = 'STOP' and s.phase in ('CLEARING','RECOVERY') and q.id is null then
      s.continuation := 'idle';
      s.sequence_running := false;
      if s.phase = 'RECOVERY' then
        s.phase := 'IDLE';
        s.continuation := null;
      end if;
    elsif p_action = 'STOP' and s.phase = 'SCORING' then
      settle := 'retain';
    elsif p_action = 'STOP' and q.status in ('committed','playing') then
      settle := 'returned';
    elsif p_action = 'SKIP' and q.status in ('committed','playing') then
      settle := case when s.phase = 'ERROR' then 'failed' else 'skipped' end;
    elsif p_action = 'STOP_MINE' and own_song and a.started_at is not null
      and s.phase in ('PLAYING','PAUSED','BUFFERING','BLOCKED') then
      settle := 'stopped';
    elsif not ready then
      return '{"error":"A ready display is required"}';
    elsif p_action = 'START' and s.phase = 'IDLE' and exists (
      select 1 from app_private.reservations where room_id = p_room and position = 1
    ) then
      advance := true;
    elsif p_action = 'CONTINUE' and s.phase = 'RECOVERY' and q.id is null and s.continuation = 'advance' then
      advance := true;
    elsif cmd.id is not null then
      return invalid;
    elsif p_action = 'PAUSE' and s.phase in ('PLAYING','BUFFERING') and a.started_at is not null then
      issue := 'PAUSE';
    elsif p_action = 'RESUME' and s.phase = 'PAUSED' then
      issue := 'RESUME';
    elsif p_action = 'RETRY' and s.phase = 'ERROR' and q.retry_count < 2 then
      retry := true;
    elsif p_action = 'RESTART' and s.phase in ('PLAYING','PAUSED','BUFFERING','BLOCKED','LOADING','RECOVERY')
      and q.status in ('playing','committed') then
      restart := true;
    else
      return invalid;
    end if;
    changed := true;
  end if;

  if interrupt then
    s.generation := s.generation + 1;
    s.pending_command_id := null;
    if s.phase not in ('IDLE','SCORING') then
      s.phase := 'RECOVERY';
      s.reason_code := case when cardinality(s.failure_ids) >= 3 then 'FAILURE_HOLD' else 'RECOVERY_REQUIRED' end;
      s.phase_deadline := null;
      s.error_deadline := null;
    end if;
    changed := true;
  end if;

  -- Commit the logical outcome once before releasing the next queue item.
  if settle is not null then
    s.generation := s.generation + 1;
    s.phase_deadline := null;
    s.error_deadline := null;
    s.pending_command_id := null;
    s.reason_code := null;
    if settle <> 'retain' then
      update app_private.performance_attempts set status = settle, ended_at = now_at, end_reason = settle
        where id = a.id and status in ('created','started');
      if not found then return stale; end if;
      if settle = 'returned' then
        update app_private.reservations set position = position + 1 where room_id = p_room and status = 'pending';
        update app_private.reservations set status = 'pending', position = 1 where id = q.id;
        queue_changed := true;
      else
        update app_private.reservations set status = settle, terminal_at = now_at, end_reason = settle where id = q.id;
      end if;
    end if;
    if settle = 'completed' then
      if a.scoring_enabled then
        insert into app_private.scores(room_id, reservation_id, attempt_id, score)
          values (p_room, q.id, a.id, app_private.draw_entertainment_score());
        s.phase := 'SCORING';
        s.phase_deadline := now_at + interval '5 seconds';
      else
        advance := true;
      end if;
    else
      s.current_reservation_id := null;
      s.current_attempt_id := null;
      s.sequence_running := settle not in ('returned','retain');
      s.continuation := case when s.sequence_running then 'advance' else 'idle' end;
      if ready then
        s.phase := 'CLEARING';
        issue := 'CLEAR';
      else
        s.phase := 'RECOVERY';
      end if;
    end if;
    changed := true;
  end if;

  if advance then
    s.phase_deadline := null;
    s.current_reservation_id := null;
    s.current_attempt_id := null;
    s.continuation := null;
    s.pending_command_id := null;
    s.reason_code := null;
    s.generation := s.generation + 1;
    select * into q from app_private.reservations where room_id = p_room and position = 1 for update;
    if not found then
      s.sequence_running := false;
      s.phase := 'IDLE';
    elsif not ready then
      s.phase := 'RECOVERY';
      s.continuation := 'advance';
    else
      update app_private.reservations set status = 'committed', position = null, priority_flag = false where id = q.id;
      perform app_private.normalize_pending_positions(p_room);
      queue_changed := true;
      s.current_reservation_id := q.id;
      a.countdown_seconds := r.countdown_seconds;
      a.scoring_enabled := r.scoring_enabled;
      a.sound_enabled := r.celebration_sound_enabled;
    end if;
    changed := true;
  elsif retry or restart then
    update app_private.performance_attempts set ended_at = now_at,
      status = case when retry then 'retried' else 'restarted' end where id = a.id;
    if retry then
      update app_private.reservations set retry_count = retry_count + 1 where id = q.id;
      issue := 'LOAD';
    end if;
    s.failure_ids := '{}';
    s.generation := s.generation + 1;
  end if;

  if (advance and s.current_reservation_id is not null) or retry or restart then
    insert into app_private.performance_attempts(
      room_id, reservation_id, attempt_number, countdown_seconds, scoring_enabled, sound_enabled
    ) values (
      p_room, q.id, (select coalesce(max(attempt_number), 0) + 1 from app_private.performance_attempts where reservation_id = q.id),
      a.countdown_seconds, a.scoring_enabled, a.sound_enabled
    ) returning id into s.current_attempt_id;
    s.sequence_running := true;
    s.phase := 'COUNTDOWN';
    s.phase_deadline := now_at + make_interval(secs => a.countdown_seconds);
    s.error_deadline := null;
    s.reason_code := null;
  end if;

  if issue = 'LOAD' then
    select video_id into video from app_private.media_catalog where id = q.media_id
      and availability = 'available' and expires_at > now_at;
    s.phase_deadline := null;
    s.generation := s.generation + 1;
    if video is null then
      s.phase := 'RECOVERY';
      s.reason_code := 'MEDIA_UNAVAILABLE';
      issue := null;
    else
      s.phase := 'LOADING';
    end if;
    changed := true;
  end if;
  if issue is not null then
    s.command_seq := s.command_seq + 1;
    insert into app_private.playback_commands(
      room_id, display_id, epoch, generation, seq, attempt_id, actor_identity_id, type, issued_at, deadline_at
    ) values (
      p_room, s.active_display_id, s.display_epoch, s.generation, s.command_seq, s.current_attempt_id,
      case when not p_executor then actor end, issue, now_at, now_at + interval '30 seconds'
    ) returning id into s.pending_command_id;
    changed := true;
  end if;

  if changed then
    update app_private.playback_commands set status = 'superseded'
      where id = cmd.id and id is distinct from s.pending_command_id and status = 'pending';
    update app_private.playback_state set
      phase = s.phase, sequence_running = s.sequence_running,
      current_reservation_id = s.current_reservation_id, current_attempt_id = s.current_attempt_id,
      active_display_id = s.active_display_id, display_epoch = s.display_epoch,
      generation = s.generation, command_seq = s.command_seq, phase_deadline = s.phase_deadline,
      error_deadline = s.error_deadline, continuation = s.continuation,
      consecutive_failures = cardinality(s.failure_ids), failure_ids = s.failure_ids,
      pending_command_id = s.pending_command_id, reason_code = s.reason_code,
      updated_at = case when phase = 'ERROR' and s.phase = 'ERROR' then updated_at else now_at end
    where room_id = p_room;
    update app_private.rooms set room_revision = room_revision + 1,
      queue_version = queue_version + queue_changed::integer
    where id = p_room returning * into r;
    perform app_private.touch_room_notice(p_room, r.room_revision);
  end if;

  if event_kind is not null then
    insert into app_private.playback_events(id, room_id, display_id, epoch, generation, attempt_id, command_id, kind, outcome_code)
    values (v_request, p_room, d.id, d.epoch, (context->>'generation')::bigint,
      (context->>'attempt')::uuid, cmd.id, event_kind, 'ACCEPTED');
  end if;
  result := jsonb_build_object('ok', true, 'revision', r.room_revision::text);
  if v_request is not null then
    insert into app_private.mutation_receipts(room_id, actor_scope, operation, request_id, body_hash, result_code, result_ref)
      values (p_room, scope_key, 'playback', v_request, body, 'OK', result);
  end if;
  if p_action = 'CLAIM' then
    return jsonb_build_object('credential', token, 'pending', live, 'displayId', claim);
  elsif p_action = 'POLL' then
    select * into cmd from app_private.playback_commands where id = s.pending_command_id;
    return jsonb_build_object(
      'context', jsonb_build_object('epoch', s.display_epoch::text, 'generation', s.generation::text,
        'attempt', s.current_attempt_id, 'phase', s.phase, 'command', s.pending_command_id),
      'ready', ready, 'serverTime', now_at, 'deadline', s.phase_deadline,
      'leaseExpires', (select lease_expires_at from app_private.display_sessions where id = d.id),
      'type', cmd.type, 'seq', cmd.seq::text, 'commandDeadline', cmd.deadline_at,
      'video', case when cmd.type = 'LOAD' then (
        select m.video_id from app_private.reservations x join app_private.media_catalog m on m.id = x.media_id
          where x.id = s.current_reservation_id and m.expires_at > now_at
      ) end
    );
  end if;
  return result;
end;
$$;

revoke all on function app_private.playback_step(uuid, text, jsonb, text, boolean) from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Separate entry points prevent a human session from asserting display events.
-- The display endpoint requires a high-entropy capability on every call.
-- ---------------------------------------------------------------------------
create or replace function public.playback_control(p_room uuid, p_action text, p_input jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_action in ('READ','ISSUE','TRANSFER','DECLINE','START','PAUSE','RESUME','RESTART',
                  'SKIP','STOP','STOP_MINE','RETRY','CONTINUE') then
    return app_private.playback_step(p_room, p_action, p_input);
  end if;
  return '{"error":"Invalid control"}';
end;
$$;

create or replace function public.display_playback(p_room uuid, p_action text, p_input jsonb, p_secret text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_action in ('CLAIM','POLL','READY','PLAYING','PAUSED','BUFFERING','AUTOPLAY_BLOCKED','ENDED','ERROR','CLEARED') then
    return app_private.playback_step(p_room, p_action, p_input, p_secret, true);
  end if;
  return '{"error":"Invalid event"}';
end;
$$;

revoke all on function public.playback_control(uuid, text, jsonb) from public, anon;
grant execute on function public.playback_control(uuid, text, jsonb) to authenticated;

revoke all on function public.display_playback(uuid, text, jsonb, text) from public, anon, authenticated;
grant execute on function public.display_playback(uuid, text, jsonb, text) to service_role;

-- ---------------------------------------------------------------------------
-- Trusted, bounded reconciliation entry point. Scheduling is a separate gate.
-- ---------------------------------------------------------------------------
create or replace function public.reconcile_playback(p_room uuid)
returns jsonb
language sql
security definer
set search_path = ''
as $$
  select app_private.playback_step(p_room, 'TICK', '{}'::jsonb);
$$;

revoke all on function public.reconcile_playback(uuid) from public, anon, authenticated;
grant execute on function public.reconcile_playback(uuid) to service_role;
