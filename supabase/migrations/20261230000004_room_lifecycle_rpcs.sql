-- Phase 6 Migration 0004: Room Lifecycle RPCs (P06, P09, P10, P13, P14, P19)
-- Target: LOCAL / AUTHORIZED TEST DATABASE ONLY.
-- Source contract: docs/domain/room_lifecycle.md, docs/database/schema.md §4

-- ---------------------------------------------------------------------------
-- Helper: returns verified permanent host identity UUID (creating identity
-- mapping if first room action) or NULL if anonymous / unauthenticated /
-- unverified email (when p_require_verified = true).
-- ---------------------------------------------------------------------------
create or replace function app_private.resolve_host_identity(
  p_require_verified boolean default false
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_is_anon boolean;
  v_confirmed_at timestamptz;
  v_identity_id uuid;
begin
  if v_uid is null then
    return null;
  end if;

  select coalesce(u.is_anonymous, false), u.email_confirmed_at
    into v_is_anon, v_confirmed_at
  from auth.users u
  where u.id = v_uid;

  if not found or v_is_anon then
    return null;
  end if;

  if p_require_verified and v_confirmed_at is null then
    return null;
  end if;

  insert into app_private.identities (auth_user_id)
  values (v_uid)
  on conflict (auth_user_id) do nothing;

  select i.id into v_identity_id
  from app_private.identities i
  where i.auth_user_id = v_uid;

  return v_identity_id;
end;
$$;

revoke all on function app_private.resolve_host_identity(boolean) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Helper: safe room summary projection (no secrets or provider payloads).
-- ---------------------------------------------------------------------------
create or replace function app_private.room_summary_json(p_room app_private.rooms)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', p_room.id,
    'code', p_room.code,
    'name', p_room.name,
    'status', p_room.status,
    'countdown_seconds', p_room.countdown_seconds,
    'scoring_enabled', p_room.scoring_enabled,
    'celebration_sound_enabled', p_room.celebration_sound_enabled,
    'room_revision', p_room.room_revision,
    'queue_version', p_room.queue_version,
    'created_at', p_room.created_at,
    'updated_at', p_room.updated_at,
    'closed_at', p_room.closed_at
  );
$$;

revoke all on function app_private.room_summary_json(app_private.rooms) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- public.create_room(p_name, p_request_id)
-- Approved rules: UX29, UX31, UX32, UX49, P06, P13, P14.
-- ---------------------------------------------------------------------------
create or replace function public.create_room(
  p_name text,
  p_request_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_is_anon boolean;
  v_confirmed_at timestamptz;
  v_identity_id uuid;
  v_actor_scope text;
  v_clean_name text;
  v_body_hash bytea;
  v_receipt app_private.mutation_receipts;
  v_existing_room app_private.rooms;
  v_new_room app_private.rooms;
  v_code text;
  v_attempt integer;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error_code', 'AUTH_REQUIRED');
  end if;

  if p_request_id is null then
    return jsonb_build_object('ok', false, 'error_code', 'INVALID_INPUT');
  end if;

  select coalesce(u.is_anonymous, false), u.email_confirmed_at
    into v_is_anon, v_confirmed_at
  from auth.users u
  where u.id = v_uid;

  if not found or v_is_anon then
    return jsonb_build_object('ok', false, 'error_code', 'FORBIDDEN');
  end if;

  if v_confirmed_at is null then
    return jsonb_build_object('ok', false, 'error_code', 'FORBIDDEN', 'reason', 'EMAIL_NOT_VERIFIED');
  end if;

  v_clean_name := btrim(normalize(coalesce(p_name, ''), NFC));
  if char_length(v_clean_name) < 1
    or char_length(v_clean_name) > 60
    or v_clean_name ~ '[\x01-\x1F\x7F-\x9F]'
  then
    return jsonb_build_object('ok', false, 'error_code', 'INVALID_INPUT');
  end if;

  v_identity_id := app_private.resolve_host_identity(true);
  if v_identity_id is null then
    return jsonb_build_object('ok', false, 'error_code', 'FORBIDDEN');
  end if;

  -- Serialize concurrent create attempts for the same owner.
  perform 1 from app_private.identities where id = v_identity_id for update;

  v_actor_scope := 'host:' || v_identity_id::text;
  v_body_hash := sha256(convert_to(jsonb_build_object('name', v_clean_name)::text, 'UTF8'));

  select * into v_receipt
  from app_private.mutation_receipts
  where actor_scope = v_actor_scope
    and operation = 'create_room'
    and request_id = p_request_id;

  if found then
    if v_receipt.body_hash <> v_body_hash then
      return jsonb_build_object('ok', false, 'error_code', 'INVALID_INPUT', 'reason', 'IDEMPOTENCY_CONFLICT');
    end if;

    select * into v_new_room
    from app_private.rooms
    where id = (v_receipt.result_ref ->> 'room_id')::uuid
      and owner_identity_id = v_identity_id;

    if found then
      return jsonb_build_object(
        'ok', true,
        'result_code', v_receipt.result_code,
        'room', app_private.room_summary_json(v_new_room)
      );
    end if;
  end if;

  select * into v_existing_room
  from app_private.rooms
  where owner_identity_id = v_identity_id
    and status = 'active'
  limit 1;

  if found then
    return jsonb_build_object(
      'ok', false,
      'error_code', 'ACTIVE_ROOM_EXISTS',
      'existing_room', app_private.room_summary_json(v_existing_room)
    );
  end if;

  -- P06: CSPRNG code, max 10 collision retries.
  for v_attempt in 1..10 loop
    v_code := app_private.generate_room_code();
    exit when not exists (select 1 from app_private.rooms where code = v_code);
    v_code := null;
  end loop;

  if v_code is null then
    return jsonb_build_object('ok', false, 'error_code', 'INTERNAL_ERROR', 'reason', 'CODE_ALLOCATION_FAILED');
  end if;

  insert into app_private.rooms (
    owner_identity_id,
    code,
    name,
    status,
    countdown_seconds,
    scoring_enabled,
    celebration_sound_enabled,
    room_revision,
    queue_version
  ) values (
    v_identity_id,
    v_code,
    v_clean_name,
    'active',
    5,
    true,
    true,
    0,
    0
  )
  returning * into v_new_room;

  insert into app_private.playback_state (
    room_id,
    phase,
    sequence_running
  ) values (
    v_new_room.id,
    'IDLE',
    false
  );

  perform app_private.touch_room_notice(v_new_room.id, 0);

  insert into app_private.mutation_receipts (
    room_id,
    actor_scope,
    operation,
    request_id,
    body_hash,
    result_code,
    result_ref
  ) values (
    v_new_room.id,
    v_actor_scope,
    'create_room',
    p_request_id,
    v_body_hash,
    'CREATED',
    jsonb_build_object('room_id', v_new_room.id, 'room_code', v_new_room.code)
  );

  return jsonb_build_object(
    'ok', true,
    'result_code', 'CREATED',
    'room', app_private.room_summary_json(v_new_room)
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- public.get_host_dashboard()
-- Returns owner's active room (if any) and read-only closed rooms list (P19).
-- ---------------------------------------------------------------------------
create or replace function public.get_host_dashboard()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_identity_id uuid := app_private.resolve_host_identity(false);
  v_active_room app_private.rooms;
  v_active_json jsonb := null;
  v_closed_json jsonb := '[]'::jsonb;
begin
  if v_identity_id is null then
    return jsonb_build_object('ok', false, 'error_code', 'AUTH_REQUIRED');
  end if;

  select * into v_active_room
  from app_private.rooms
  where owner_identity_id = v_identity_id
    and status = 'active'
  limit 1;

  if found then
    v_active_json := app_private.room_summary_json(v_active_room) || jsonb_build_object(
      'active_member_count', (
        select count(*)::integer
        from app_private.room_members m
        where m.room_id = v_active_room.id and m.status = 'active'
      ),
      'pending_count', (
        select count(*)::integer
        from app_private.reservations res
        where res.room_id = v_active_room.id and res.status = 'pending'
      )
    );
  end if;

  select coalesce(jsonb_agg(item order by closed_at desc), '[]'::jsonb)
    into v_closed_json
  from (
    select
      r.closed_at,
      app_private.room_summary_json(r) || jsonb_build_object(
        'completed_count', (
          select count(*)::integer
          from app_private.reservations res
          where res.room_id = r.id and res.status = 'completed'
        ),
        'cancelled_count', (
          select count(*)::integer
          from app_private.reservations res
          where res.room_id = r.id and res.status = 'cancelled'
        )
      ) as item
    from app_private.rooms r
    where r.owner_identity_id = v_identity_id
      and r.status = 'closed'
    order by r.closed_at desc
    limit 50
  ) closed_rows;

  return jsonb_build_object(
    'ok', true,
    'active_room', v_active_json,
    'closed_rooms', v_closed_json
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- public.get_host_room(p_code)
-- Owner-only room snapshot for /room/[code]/manage (Phase 6 subset).
-- ---------------------------------------------------------------------------
create or replace function public.get_host_room(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_identity_id uuid := app_private.resolve_host_identity(false);
  v_clean_code text;
  v_room app_private.rooms;
  v_phase text;
begin
  if v_identity_id is null then
    return jsonb_build_object('ok', false, 'error_code', 'AUTH_REQUIRED');
  end if;

  v_clean_code := upper(btrim(coalesce(p_code, '')));
  if v_clean_code !~ '^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{6}$' then
    return jsonb_build_object('ok', false, 'error_code', 'ROOM_NOT_FOUND');
  end if;

  select * into v_room
  from app_private.rooms
  where code = v_clean_code
    and owner_identity_id = v_identity_id;

  if not found then
    return jsonb_build_object('ok', false, 'error_code', 'ROOM_NOT_FOUND');
  end if;

  select ps.phase into v_phase
  from app_private.playback_state ps
  where ps.room_id = v_room.id;

  return jsonb_build_object(
    'ok', true,
    'room', app_private.room_summary_json(v_room) || jsonb_build_object(
      'playback_phase', coalesce(v_phase, 'IDLE'),
      'active_member_count', (
        select count(*)::integer
        from app_private.room_members m
        where m.room_id = v_room.id and m.status = 'active'
      ),
      'pending_count', (
        select count(*)::integer
        from app_private.reservations res
        where res.room_id = v_room.id and res.status = 'pending'
      ),
      'completed_count', (
        select count(*)::integer
        from app_private.reservations res
        where res.room_id = v_room.id and res.status = 'completed'
      ),
      'cancelled_count', (
        select count(*)::integer
        from app_private.reservations res
        where res.room_id = v_room.id and res.status = 'cancelled'
      ),
      'has_active_display', exists (
        select 1
        from app_private.display_sessions ds
        where ds.room_id = v_room.id
          and ds.status = 'active'
          and ds.lease_expires_at > now()
      )
    )
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- public.update_room_settings(...)
-- Owner active room only. Settings snapshot on next committed performance (P10).
-- ---------------------------------------------------------------------------
create or replace function public.update_room_settings(
  p_room_id uuid,
  p_countdown_seconds smallint,
  p_scoring_enabled boolean,
  p_celebration_sound_enabled boolean,
  p_request_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_identity_id uuid := app_private.resolve_host_identity(false);
  v_actor_scope text;
  v_body_hash bytea;
  v_receipt app_private.mutation_receipts;
  v_room app_private.rooms;
begin
  if v_identity_id is null then
    return jsonb_build_object('ok', false, 'error_code', 'AUTH_REQUIRED');
  end if;

  if p_room_id is null
    or p_request_id is null
    or p_countdown_seconds is null
    or p_countdown_seconds < 3
    or p_countdown_seconds > 10
    or p_scoring_enabled is null
    or p_celebration_sound_enabled is null
  then
    return jsonb_build_object('ok', false, 'error_code', 'INVALID_INPUT');
  end if;

  select * into v_room
  from app_private.rooms
  where id = p_room_id
  for update;

  if not found or v_room.owner_identity_id <> v_identity_id then
    return jsonb_build_object('ok', false, 'error_code', 'FORBIDDEN');
  end if;

  if v_room.status <> 'active' then
    return jsonb_build_object('ok', false, 'error_code', 'ROOM_CLOSED');
  end if;

  v_actor_scope := 'host:' || v_identity_id::text;
  v_body_hash := sha256(
    convert_to(
      jsonb_build_object(
        'room_id', p_room_id,
        'countdown_seconds', p_countdown_seconds,
        'scoring_enabled', p_scoring_enabled,
        'celebration_sound_enabled', p_celebration_sound_enabled
      )::text,
      'UTF8'
    )
  );

  select * into v_receipt
  from app_private.mutation_receipts
  where actor_scope = v_actor_scope
    and operation = 'update_room_settings'
    and request_id = p_request_id;

  if found then
    if v_receipt.body_hash <> v_body_hash then
      return jsonb_build_object('ok', false, 'error_code', 'INVALID_INPUT', 'reason', 'IDEMPOTENCY_CONFLICT');
    end if;
    return jsonb_build_object(
      'ok', true,
      'result_code', v_receipt.result_code,
      'room', app_private.room_summary_json(v_room)
    );
  end if;

  update app_private.rooms
  set countdown_seconds = p_countdown_seconds,
      scoring_enabled = p_scoring_enabled,
      celebration_sound_enabled = p_celebration_sound_enabled,
      room_revision = room_revision + 1,
      updated_at = now()
  where id = p_room_id
  returning * into v_room;

  perform app_private.touch_room_notice(v_room.id, v_room.room_revision);

  insert into app_private.mutation_receipts (
    room_id,
    actor_scope,
    operation,
    request_id,
    body_hash,
    result_code,
    result_ref
  ) values (
    v_room.id,
    v_actor_scope,
    'update_room_settings',
    p_request_id,
    v_body_hash,
    'UPDATED',
    jsonb_build_object('room_id', v_room.id, 'room_revision', v_room.room_revision)
  );

  return jsonb_build_object(
    'ok', true,
    'result_code', 'UPDATED',
    'room', app_private.room_summary_json(v_room)
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- public.close_room(p_room_id, p_confirmed, p_request_id)
-- Permanent manual closure applying approved P09 semantics atomically.
-- ---------------------------------------------------------------------------
create or replace function public.close_room(
  p_room_id uuid,
  p_confirmed boolean,
  p_request_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_identity_id uuid := app_private.resolve_host_identity(false);
  v_actor_scope text;
  v_body_hash bytea;
  v_receipt app_private.mutation_receipts;
  v_room app_private.rooms;
  v_now timestamptz := now();
begin
  if v_identity_id is null then
    return jsonb_build_object('ok', false, 'error_code', 'AUTH_REQUIRED');
  end if;

  if p_room_id is null or p_request_id is null or p_confirmed is distinct from true then
    return jsonb_build_object('ok', false, 'error_code', 'INVALID_INPUT');
  end if;

  select * into v_room
  from app_private.rooms
  where id = p_room_id
  for update;

  if not found or v_room.owner_identity_id <> v_identity_id then
    return jsonb_build_object('ok', false, 'error_code', 'FORBIDDEN');
  end if;

  v_actor_scope := 'host:' || v_identity_id::text;
  v_body_hash := sha256(
    convert_to(
      jsonb_build_object('room_id', p_room_id, 'confirmed', true)::text,
      'UTF8'
    )
  );

  select * into v_receipt
  from app_private.mutation_receipts
  where actor_scope = v_actor_scope
    and operation = 'close_room'
    and request_id = p_request_id;

  if found then
    if v_receipt.body_hash <> v_body_hash then
      return jsonb_build_object('ok', false, 'error_code', 'INVALID_INPUT', 'reason', 'IDEMPOTENCY_CONFLICT');
    end if;
    return jsonb_build_object(
      'ok', true,
      'result_code', v_receipt.result_code,
      'room', app_private.room_summary_json(v_room)
    );
  end if;

  if v_room.status <> 'active' then
    return jsonb_build_object('ok', false, 'error_code', 'ROOM_CLOSED');
  end if;

  -- Lock playback state row in documented lock order (room -> playback).
  perform 1 from app_private.playback_state where room_id = p_room_id for update;

  -- P09: cancel pending and committed-not-yet-started reservations (retain records).
  update app_private.reservations
  set status = 'cancelled',
      position = null,
      terminal_at = v_now,
      end_reason = 'ROOM_CLOSED',
      updated_at = v_now
  where room_id = p_room_id
    and status in ('pending', 'committed');

  -- P09: mark active unfinished playing reservation stopped (preserve completed scores).
  update app_private.reservations
  set status = 'stopped',
      position = null,
      terminal_at = v_now,
      end_reason = 'ROOM_CLOSED',
      updated_at = v_now
  where room_id = p_room_id
    and status = 'playing';

  -- Close any active performance attempt without altering completed attempts/scores.
  update app_private.performance_attempts
  set status = case when status = 'created' then 'cancelled' else 'stopped' end,
      ended_at = v_now,
      end_reason = 'ROOM_CLOSED'
  where room_id = p_room_id
    and status in ('created', 'started');

  -- Supersede pending transport commands.
  update app_private.playback_commands
  set status = 'superseded',
      result_code = 'ROOM_CLOSED'
  where room_id = p_room_id
    and status = 'pending';

  -- Revoke active/pending display sessions and unconsumed launch tokens.
  update app_private.display_sessions
  set status = 'revoked',
      revoked_at = v_now
  where room_id = p_room_id
    and status in ('pending', 'active');

  update app_private.display_launch_tokens
  set revoked_at = v_now
  where room_id = p_room_id
    and consumed_at is null
    and revoked_at is null;

  -- Transition playback state to terminal CLOSED.
  update app_private.playback_state
  set phase = 'CLOSED',
      sequence_running = false,
      current_reservation_id = null,
      current_attempt_id = null,
      active_display_id = null,
      generation = generation + 1,
      phase_deadline = null,
      error_deadline = null,
      continuation = null,
      pending_command_id = null,
      reason_code = 'ROOM_CLOSED',
      updated_at = v_now
  where room_id = p_room_id;

  -- Permanently close the room.
  update app_private.rooms
  set status = 'closed',
      closed_at = v_now,
      room_revision = room_revision + 1,
      queue_version = queue_version + 1,
      updated_at = v_now
  where id = p_room_id
  returning * into v_room;

  perform app_private.touch_room_notice(v_room.id, v_room.room_revision);

  insert into app_private.mutation_receipts (
    room_id,
    actor_scope,
    operation,
    request_id,
    body_hash,
    result_code,
    result_ref
  ) values (
    v_room.id,
    v_actor_scope,
    'close_room',
    p_request_id,
    v_body_hash,
    'CLOSED',
    jsonb_build_object('room_id', v_room.id, 'room_revision', v_room.room_revision)
  );

  return jsonb_build_object(
    'ok', true,
    'result_code', 'CLOSED',
    'room', app_private.room_summary_json(v_room)
  );
end;
$$;

-- Least-privilege execution grants: authenticated callers only.
revoke all on function public.create_room(text, uuid) from public, anon;
revoke all on function public.get_host_dashboard() from public, anon;
revoke all on function public.get_host_room(text) from public, anon;
revoke all on function public.update_room_settings(uuid, smallint, boolean, boolean, uuid) from public, anon;
revoke all on function public.close_room(uuid, boolean, uuid) from public, anon;

grant execute on function public.create_room(text, uuid) to authenticated;
grant execute on function public.get_host_dashboard() to authenticated;
grant execute on function public.get_host_room(text) to authenticated;
grant execute on function public.update_room_settings(uuid, smallint, boolean, boolean, uuid) to authenticated;
grant execute on function public.close_room(uuid, boolean, uuid) to authenticated;
