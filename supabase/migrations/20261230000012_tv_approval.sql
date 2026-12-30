-- TV Host Approval Migration 0012: Short URLs and Browser-Bound Requests (P04, UX30)
-- Target: LOCAL / AUTHORIZED TEST DATABASE ONLY.
-- Source contract: docs/architecture/display_ownership.md, docs/database/schema.md

alter table app_private.display_sessions
  add column request_epoch bigint,
  add column request_hash bytea,
  add column decided_at timestamptz,
  add column decided_by uuid references app_private.identities(id);

create unique index display_request_hash_idx on app_private.display_sessions(request_hash)
  where request_hash is not null;
create index display_request_time_idx on app_private.display_sessions(room_id, created_at)
  where request_epoch is not null;

-- ---------------------------------------------------------------------------
-- Stop legacy token claims at the server boundary, including previously issued
-- URLs. Existing active leases can finish normally. No room data is deleted.
-- ---------------------------------------------------------------------------
create or replace function public.display_playback(p_room uuid, p_action text, p_input jsonb, p_secret text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_action in ('POLL','READY','PLAYING','PAUSED','BUFFERING','AUTOPLAY_BLOCKED','ENDED','ERROR','CLEARED') then
    return app_private.playback_step(p_room, p_action, p_input, p_secret, true);
  end if;
  return '{"error":"Invalid event"}';
end;
$$;

revoke all on function public.display_playback(uuid, text, jsonb, text) from public, anon, authenticated;
grant execute on function public.display_playback(uuid, text, jsonb, text) to service_role;

-- ---------------------------------------------------------------------------
-- public.tv_request: server-only pending proof. An unrelated random credential
-- keeps even an approved row unusable until the requesting TV exchanges proof.
-- ---------------------------------------------------------------------------
create or replace function public.tv_request(
  p_code text,
  p_action text,
  p_secret text,
  p_label text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_room app_private.rooms;
  v_state app_private.playback_state;
  v_session app_private.display_sessions;
  v_hash bytea;
  v_now timestamptz;
  v_key text;
begin
  if p_secret is null or p_secret !~ '^[a-f0-9]{64}$'
     or p_action is null or p_action not in ('REQUEST','STATUS') then
    return '{"status":"denied"}';
  end if;
  select * into v_room from app_private.rooms
    where code = p_code and status = 'active' for update;
  if not found then return '{"status":"denied"}'; end if;
  select * into v_state from app_private.playback_state where room_id = v_room.id;
  if not found then return '{"status":"denied"}'; end if;
  v_now := clock_timestamp();
  v_hash := sha256(convert_to(p_secret, 'UTF8'));

  select * into v_session from app_private.display_sessions where request_hash = v_hash;
  if found then
    if v_session.room_id <> v_room.id then return '{"status":"denied"}'; end if;
    if v_session.status = 'active' and v_session.id = v_state.active_display_id
       and v_session.epoch = v_state.display_epoch and v_session.lease_expires_at > v_now then
      v_key := encode(extensions.gen_random_bytes(32), 'hex');
      update app_private.display_sessions
        set credential_hash = sha256(convert_to(v_key, 'UTF8')), request_hash = null
        where id = v_session.id;
      return jsonb_build_object('status', 'approved', 'credential', v_key);
    elsif v_session.status = 'revoked' and v_session.decided_by is not null then
      return '{"status":"declined"}';
    elsif v_session.status <> 'pending' or v_session.request_epoch <> v_state.display_epoch
       or v_session.created_at + interval '5 minutes' <= v_now then
      if v_session.status = 'pending' then
        update app_private.display_sessions set status = 'expired', revoked_at = v_now where id = v_session.id;
        update app_private.rooms set room_revision = room_revision + 1 where id = v_room.id;
        perform app_private.touch_room_notice(v_room.id, v_room.room_revision + 1);
      end if;
      return '{"status":"expired"}';
    end if;
  else
    if p_action <> 'REQUEST' then return '{"status":"denied"}'; end if;
    if (select count(*) from app_private.display_sessions
          where room_id = v_room.id and request_epoch is not null
            and created_at > v_now - interval '1 minute') >= 10 then
      return '{"status":"limited"}';
    end if;
    insert into app_private.display_sessions(
      room_id, method, credential_hash, request_hash, request_epoch, created_at, label
    ) values (
      v_room.id, 'tv_browser', extensions.gen_random_bytes(32), v_hash, v_state.display_epoch,
      v_now, left(regexp_replace(coalesce(p_label, 'TV browser'), '[[:cntrl:]]', '', 'g'), 80)
    ) returning * into v_session;
    update app_private.rooms set room_revision = room_revision + 1 where id = v_room.id;
    perform app_private.touch_room_notice(v_room.id, v_room.room_revision + 1);
  end if;
  return jsonb_build_object('status', 'pending', 'created', v_session.created_at);
end;
$$;

revoke all on function public.tv_request(text, text, text, text) from public, anon, authenticated;
grant execute on function public.tv_request(text, text, text, text) to service_role;

-- ---------------------------------------------------------------------------
-- public.playback_control: project pending requests only to the verified owner.
-- Reuse the existing transactional epoch rotation and recovery transition.
-- ---------------------------------------------------------------------------
create or replace function public.playback_control(p_room uuid, p_action text, p_input jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := app_private.current_identity_id();
  v_session app_private.display_sessions;
  v_epoch bigint;
  v_live boolean;
  v_result jsonb;
  v_now timestamptz;
begin
  if p_action in ('START','PAUSE','RESUME','RESTART','SKIP','STOP','STOP_MINE','RETRY','CONTINUE') then
    return app_private.playback_step(p_room, p_action, p_input);
  end if;
  if p_action = 'READ' then
    v_result := app_private.playback_step(p_room, 'READ', p_input);
    if v_result->>'owner' is distinct from 'true' then return v_result; end if;
  elsif p_action in ('APPROVE','TRANSFER','DECLINE') then
    perform 1 from app_private.rooms
      where id = p_room and owner_identity_id = v_actor and status = 'active' for update;
    if not found then return '{"error":"Access denied"}'; end if;
  else
    return '{"error":"Invalid control"}';
  end if;

  v_now := clock_timestamp();
  select s.display_epoch, exists (
    select 1 from app_private.display_sessions d
    where d.id = s.active_display_id and d.status = 'active' and d.lease_expires_at > v_now
  ) into v_epoch, v_live from app_private.playback_state s where s.room_id = p_room;

  if p_action = 'READ' then
    return v_result || jsonb_build_object('occupied', v_live, 'claims', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', d.id, 'created', d.created_at, 'label', d.label,
        'expiresIn', ceil(extract(epoch from d.created_at + interval '5 minutes' - v_now))::integer
      ) order by d.created_at), '[]'::jsonb)
      from app_private.display_sessions d where d.room_id = p_room and d.status = 'pending'
        and d.request_epoch = v_epoch and d.created_at + interval '5 minutes' > v_now
    ));
  end if;

  select * into v_session from app_private.display_sessions
    where id = (p_input->>'claim')::uuid and room_id = p_room and status = 'pending'
      and request_epoch = v_epoch and created_at + interval '5 minutes' > v_now;
  if not found then return '{"error":"Request expired or already resolved. Refresh the room."}'; end if;
  if (p_action = 'APPROVE' and v_live) or (p_action = 'TRANSFER' and not v_live) then
    return '{"error":"Display changed. Review the request again."}';
  end if;
  v_result := app_private.playback_step(p_room,
    case when p_action = 'DECLINE' then 'DECLINE' else 'TRANSFER' end, p_input);
  if v_result->>'ok' = 'true' then
    update app_private.display_sessions set decided_at = v_now, decided_by = v_actor where id = v_session.id;
    if p_action <> 'DECLINE' then
      update app_private.display_sessions set status = 'revoked', revoked_at = v_now
        where room_id = p_room and status = 'pending';
    end if;
  end if;
  return v_result;
end;
$$;

revoke all on function public.playback_control(uuid, text, jsonb) from public, anon;
grant execute on function public.playback_control(uuid, text, jsonb) to authenticated;
