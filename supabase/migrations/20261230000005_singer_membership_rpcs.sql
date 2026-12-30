-- Phase 7 Migration 0005: Singer Membership RPCs (P07, P08, P11, P14, P17, BR01/02/08/09)
-- Target: LOCAL / AUTHORIZED TEST DATABASE ONLY.
-- Prerequisite: Enable Anonymous Sign-Ins in Supabase Auth before testing guest joins.
-- Source contract: docs/domain/room_lifecycle.md, docs/database/schema.md §4

-- ---------------------------------------------------------------------------
-- Helper: resolves authenticated permanent OR anonymous user to app_private.identities.
-- Never accepts a client-supplied actor ID.
-- ---------------------------------------------------------------------------
create or replace function app_private.resolve_any_identity()
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_identity_id uuid;
begin
  if v_uid is null then
    return null;
  end if;

  if not exists (select 1 from auth.users u where u.id = v_uid) then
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

revoke all on function app_private.resolve_any_identity() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Helper: internal member departure/removal cleanup (UX46, UX47, BR02, P17).
-- Caller MUST hold room lock.
-- ---------------------------------------------------------------------------
create or replace function app_private.deactivate_member_internal(
  p_room_id uuid,
  p_member_id uuid,
  p_new_status text,
  p_reason text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := now();
  v_cancelled_pending integer := 0;
  v_stopped_current boolean := false;
  v_ps app_private.playback_state;
  v_current_res app_private.reservations;
  v_new_res_status text;
begin
  update app_private.room_members
  set status = p_new_status,
      left_at = v_now,
      end_reason = p_reason
  where id = p_member_id
    and room_id = p_room_id
    and status = 'active';

  -- Cancel all pending reservations belonging to the departing/removed singer.
  update app_private.reservations
  set status = 'cancelled',
      position = null,
      terminal_at = v_now,
      end_reason = p_reason,
      updated_at = v_now
  where room_id = p_room_id
    and singer_member_id = p_member_id
    and status = 'pending';
  get diagnostics v_cancelled_pending = row_count;

  -- Check if this singer holds the current active/committed performance (BR02, P17).
  select * into v_ps
  from app_private.playback_state
  where room_id = p_room_id
  for update;

  if found and v_ps.current_reservation_id is not null then
    select * into v_current_res
    from app_private.reservations
    where id = v_ps.current_reservation_id
      and room_id = p_room_id
    for update;

    if found
      and v_current_res.singer_member_id = p_member_id
      and v_current_res.status in ('committed', 'playing')
    then
      v_stopped_current := true;
      v_new_res_status := case
        when v_current_res.status = 'committed' then 'cancelled'
        else 'stopped'
      end;

      update app_private.reservations
      set status = v_new_res_status,
          position = null,
          terminal_at = v_now,
          end_reason = p_reason,
          updated_at = v_now
      where id = v_current_res.id;

      if v_ps.current_attempt_id is not null then
        update app_private.performance_attempts
        set status = v_new_res_status,
            ended_at = v_now,
            end_reason = p_reason
        where id = v_ps.current_attempt_id
          and status in ('created', 'started');
      end if;

      update app_private.playback_commands
      set status = 'superseded',
          result_code = p_reason
      where room_id = p_room_id
        and status = 'pending';

      update app_private.playback_state
      set phase = 'CLEARING',
          current_reservation_id = null,
          current_attempt_id = null,
          generation = generation + 1,
          phase_deadline = null,
          error_deadline = null,
          continuation = 'advance',
          pending_command_id = null,
          reason_code = p_reason,
          updated_at = v_now
      where room_id = p_room_id;
    end if;
  end if;

  -- Renumber remaining pending reservations densely 1..N.
  perform app_private.normalize_pending_positions(p_room_id);

  return jsonb_build_object(
    'cancelled_pending_count', v_cancelled_pending,
    'stopped_current', v_stopped_current
  );
end;
$$;

revoke all on function app_private.deactivate_member_internal(uuid, uuid, text, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- public.get_join_context(p_code)
-- Minimal non-leaking lookup for /join?code=... (no singer lists, no display secrets).
-- ---------------------------------------------------------------------------
create or replace function public.get_join_context(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_clean_code text;
  v_room app_private.rooms;
  v_identity_id uuid := app_private.resolve_any_identity();
  v_active_member app_private.room_members;
  v_is_removed boolean := false;
  v_is_owner boolean := false;
begin
  v_clean_code := upper(btrim(coalesce(p_code, '')));
  if v_clean_code !~ '^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{6}$' then
    return jsonb_build_object('ok', false, 'error_code', 'ROOM_NOT_FOUND');
  end if;

  select * into v_room
  from app_private.rooms
  where code = v_clean_code;

  if not found then
    return jsonb_build_object('ok', false, 'error_code', 'ROOM_NOT_FOUND');
  end if;

  if v_identity_id is not null then
    v_is_owner := (v_room.owner_identity_id = v_identity_id);

    select * into v_active_member
    from app_private.room_members
    where room_id = v_room.id
      and identity_id = v_identity_id
      and status = 'active'
    limit 1;

    v_is_removed := exists (
      select 1
      from app_private.room_members
      where room_id = v_room.id
        and identity_id = v_identity_id
        and status = 'removed'
    );
  end if;

  return jsonb_build_object(
    'ok', true,
    'room', jsonb_build_object(
      'code', v_room.code,
      'name', v_room.name,
      'status', v_room.status
    ),
    'is_owner', v_is_owner,
    'is_removed', v_is_removed,
    'existing_member', case
      when v_active_member.id is not null then jsonb_build_object(
        'id', v_active_member.id,
        'display_name', v_active_member.display_name,
        'color_key', v_active_member.color_key
      )
      else null
    end
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- public.join_room(p_code, p_display_name, p_color_key, p_request_id)
-- Approved rules: UX11/17/18/19/34/35, BR01/08/09, P07/08/11/14.
-- ---------------------------------------------------------------------------
create or replace function public.join_room(
  p_code text,
  p_display_name text,
  p_color_key text,
  p_request_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_identity_id uuid := app_private.resolve_any_identity();
  v_clean_code text;
  v_display_name text;
  v_name_key text;
  v_actor_scope text;
  v_body_hash bytea;
  v_receipt app_private.mutation_receipts;
  v_room app_private.rooms;
  v_existing app_private.room_members;
  v_claim_owner uuid;
  v_new_member app_private.room_members;
begin
  if v_identity_id is null then
    return jsonb_build_object('ok', false, 'error_code', 'AUTH_REQUIRED');
  end if;

  if p_request_id is null then
    return jsonb_build_object('ok', false, 'error_code', 'INVALID_INPUT');
  end if;

  v_clean_code := upper(btrim(coalesce(p_code, '')));
  if v_clean_code !~ '^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{6}$' then
    return jsonb_build_object('ok', false, 'error_code', 'ROOM_NOT_FOUND');
  end if;

  v_display_name := btrim(normalize(coalesce(p_display_name, ''), NFC));
  if char_length(v_display_name) < 2
    or char_length(v_display_name) > 24
    or v_display_name ~ '[\x01-\x1F\x7F-\x9F]'
  then
    return jsonb_build_object('ok', false, 'error_code', 'INVALID_INPUT', 'reason', 'INVALID_NAME');
  end if;

  if p_color_key is null or p_color_key not in (
    'violet', 'pink', 'blue', 'green', 'amber', 'cyan',
    'red', 'indigo', 'orange', 'teal', 'lime', 'rose'
  ) then
    return jsonb_build_object('ok', false, 'error_code', 'INVALID_INPUT', 'reason', 'INVALID_COLOR');
  end if;

  v_name_key := app_private.normalize_name_key(v_display_name);

  select * into v_room
  from app_private.rooms
  where code = v_clean_code
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'error_code', 'ROOM_NOT_FOUND');
  end if;

  if v_room.status <> 'active' then
    return jsonb_build_object('ok', false, 'error_code', 'ROOM_CLOSED');
  end if;

  v_actor_scope := 'subject:' || v_identity_id::text;
  v_body_hash := sha256(
    convert_to(
      jsonb_build_object(
        'code', v_clean_code,
        'display_name', v_display_name,
        'color_key', p_color_key
      )::text,
      'UTF8'
    )
  );

  select * into v_receipt
  from app_private.mutation_receipts
  where actor_scope = v_actor_scope
    and operation = 'join_room'
    and request_id = p_request_id;

  if found then
    if v_receipt.body_hash <> v_body_hash then
      return jsonb_build_object('ok', false, 'error_code', 'INVALID_INPUT', 'reason', 'IDEMPOTENCY_CONFLICT');
    end if;

    select * into v_existing
    from app_private.room_members
    where id = (v_receipt.result_ref ->> 'member_id')::uuid
      and room_id = v_room.id
      and identity_id = v_identity_id;

    if found and v_existing.status = 'active' then
      return jsonb_build_object(
        'ok', true,
        'result_code', v_receipt.result_code,
        'room', jsonb_build_object('id', v_room.id, 'code', v_room.code, 'name', v_room.name, 'status', v_room.status),
        'member', jsonb_build_object('id', v_existing.id, 'display_name', v_existing.display_name, 'color_key', v_existing.color_key, 'status', v_existing.status)
      );
    end if;
  end if;

  -- Recover existing active membership without allowing rename/recolor (UX19, BR08).
  select * into v_existing
  from app_private.room_members
  where room_id = v_room.id
    and identity_id = v_identity_id
    and status = 'active'
  limit 1;

  if found then
    return jsonb_build_object(
      'ok', true,
      'result_code', 'RECOVERED',
      'room', jsonb_build_object('id', v_room.id, 'code', v_room.code, 'name', v_room.name, 'status', v_room.status),
      'member', jsonb_build_object('id', v_existing.id, 'display_name', v_existing.display_name, 'color_key', v_existing.color_key, 'status', v_existing.status)
    );
  end if;

  -- P11: removed subject is barred from rejoining the same room.
  if exists (
    select 1
    from app_private.room_members
    where room_id = v_room.id
      and identity_id = v_identity_id
      and status = 'removed'
  ) then
    return jsonb_build_object('ok', false, 'error_code', 'MEMBERSHIP_REVOKED');
  end if;

  -- P11: historical name claims prevent name takeover; original voluntary leaver may reuse.
  select c.identity_id into v_claim_owner
  from app_private.room_name_claims c
  where c.room_id = v_room.id
    and c.name_key = v_name_key;

  if found and v_claim_owner <> v_identity_id then
    return jsonb_build_object('ok', false, 'error_code', 'NAME_TAKEN');
  end if;

  if not found then
    insert into app_private.room_name_claims (room_id, name_key, identity_id)
    values (v_room.id, v_name_key, v_identity_id);
  end if;

  insert into app_private.room_members (
    room_id,
    identity_id,
    display_name,
    name_key,
    color_key,
    status
  ) values (
    v_room.id,
    v_identity_id,
    v_display_name,
    v_name_key,
    p_color_key,
    'active'
  )
  returning * into v_new_member;

  update app_private.rooms
  set room_revision = room_revision + 1,
      updated_at = now()
  where id = v_room.id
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
    'join_room',
    p_request_id,
    v_body_hash,
    'JOINED',
    jsonb_build_object('room_id', v_room.id, 'member_id', v_new_member.id)
  );

  return jsonb_build_object(
    'ok', true,
    'result_code', 'JOINED',
    'room', jsonb_build_object('id', v_room.id, 'code', v_room.code, 'name', v_room.name, 'status', v_room.status),
    'member', jsonb_build_object('id', v_new_member.id, 'display_name', v_new_member.display_name, 'color_key', v_new_member.color_key, 'status', v_new_member.status)
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- public.leave_room(p_room_id, p_request_id)
-- Explicit voluntary leave (UX46, BR02, P11). Host keeps owner authority.
-- ---------------------------------------------------------------------------
create or replace function public.leave_room(
  p_room_id uuid,
  p_request_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_identity_id uuid := app_private.resolve_any_identity();
  v_actor_scope text;
  v_body_hash bytea;
  v_receipt app_private.mutation_receipts;
  v_room app_private.rooms;
  v_member app_private.room_members;
  v_cleanup jsonb;
begin
  if v_identity_id is null then
    return jsonb_build_object('ok', false, 'error_code', 'AUTH_REQUIRED');
  end if;

  if p_room_id is null or p_request_id is null then
    return jsonb_build_object('ok', false, 'error_code', 'INVALID_INPUT');
  end if;

  select * into v_room
  from app_private.rooms
  where id = p_room_id
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'error_code', 'ROOM_NOT_FOUND');
  end if;

  v_actor_scope := 'subject:' || v_identity_id::text;
  v_body_hash := sha256(
    convert_to(jsonb_build_object('room_id', p_room_id)::text, 'UTF8')
  );

  select * into v_receipt
  from app_private.mutation_receipts
  where actor_scope = v_actor_scope
    and operation = 'leave_room'
    and request_id = p_request_id;

  if found then
    if v_receipt.body_hash <> v_body_hash then
      return jsonb_build_object('ok', false, 'error_code', 'INVALID_INPUT', 'reason', 'IDEMPOTENCY_CONFLICT');
    end if;
    return jsonb_build_object('ok', true, 'result_code', v_receipt.result_code, 'details', v_receipt.result_ref);
  end if;

  if v_room.status <> 'active' then
    return jsonb_build_object('ok', false, 'error_code', 'ROOM_CLOSED');
  end if;

  select * into v_member
  from app_private.room_members
  where room_id = p_room_id
    and identity_id = v_identity_id
    and status = 'active'
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'error_code', 'INVALID_STATE');
  end if;

  v_cleanup := app_private.deactivate_member_internal(
    p_room_id,
    v_member.id,
    'left',
    'VOLUNTARY_LEAVE'
  );

  update app_private.rooms
  set room_revision = room_revision + 1,
      queue_version = case
        when coalesce((v_cleanup ->> 'cancelled_pending_count')::integer, 0) > 0
          or coalesce((v_cleanup ->> 'stopped_current')::boolean, false)
        then queue_version + 1
        else queue_version
      end,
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
    'leave_room',
    p_request_id,
    v_body_hash,
    'LEFT',
    v_cleanup
  );

  return jsonb_build_object('ok', true, 'result_code', 'LEFT', 'details', v_cleanup);
end;
$$;

-- ---------------------------------------------------------------------------
-- public.remove_singer(p_room_id, p_member_id, p_request_id)
-- Owner removes non-owner singer (UX47, BR02, P11).
-- ---------------------------------------------------------------------------
create or replace function public.remove_singer(
  p_room_id uuid,
  p_member_id uuid,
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
  v_member app_private.room_members;
  v_cleanup jsonb;
begin
  if v_identity_id is null then
    return jsonb_build_object('ok', false, 'error_code', 'AUTH_REQUIRED');
  end if;

  if p_room_id is null or p_member_id is null or p_request_id is null then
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
    convert_to(jsonb_build_object('room_id', p_room_id, 'member_id', p_member_id)::text, 'UTF8')
  );

  select * into v_receipt
  from app_private.mutation_receipts
  where actor_scope = v_actor_scope
    and operation = 'remove_singer'
    and request_id = p_request_id;

  if found then
    if v_receipt.body_hash <> v_body_hash then
      return jsonb_build_object('ok', false, 'error_code', 'INVALID_INPUT', 'reason', 'IDEMPOTENCY_CONFLICT');
    end if;
    return jsonb_build_object('ok', true, 'result_code', v_receipt.result_code, 'details', v_receipt.result_ref);
  end if;

  if v_room.status <> 'active' then
    return jsonb_build_object('ok', false, 'error_code', 'ROOM_CLOSED');
  end if;

  select * into v_member
  from app_private.room_members
  where id = p_member_id
    and room_id = p_room_id
  for update;

  if not found or v_member.status <> 'active' then
    return jsonb_build_object('ok', false, 'error_code', 'INVALID_STATE');
  end if;

  -- P11: owner cannot kick themselves.
  if v_member.identity_id = v_room.owner_identity_id then
    return jsonb_build_object('ok', false, 'error_code', 'FORBIDDEN', 'reason', 'CANNOT_REMOVE_OWNER');
  end if;

  v_cleanup := app_private.deactivate_member_internal(
    p_room_id,
    v_member.id,
    'removed',
    'HOST_REMOVED'
  );

  update app_private.rooms
  set room_revision = room_revision + 1,
      queue_version = case
        when coalesce((v_cleanup ->> 'cancelled_pending_count')::integer, 0) > 0
          or coalesce((v_cleanup ->> 'stopped_current')::boolean, false)
        then queue_version + 1
        else queue_version
      end,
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
    'remove_singer',
    p_request_id,
    v_body_hash,
    'REMOVED',
    v_cleanup
  );

  return jsonb_build_object('ok', true, 'result_code', 'REMOVED', 'details', v_cleanup);
end;
$$;

-- ---------------------------------------------------------------------------
-- public.get_room_shell(p_code)
-- Verified active member OR room owner snapshot for /room/[code]/(singer)/*.
-- ---------------------------------------------------------------------------
create or replace function public.get_room_shell(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_identity_id uuid := app_private.resolve_any_identity();
  v_clean_code text;
  v_room app_private.rooms;
  v_member app_private.room_members;
  v_is_owner boolean := false;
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
  where code = v_clean_code;

  if not found then
    return jsonb_build_object('ok', false, 'error_code', 'ROOM_NOT_FOUND');
  end if;

  v_is_owner := (v_room.owner_identity_id = v_identity_id);

  select * into v_member
  from app_private.room_members
  where room_id = v_room.id
    and identity_id = v_identity_id
    and status = 'active'
  limit 1;

  -- Closed room: non-owner has no live room access (P19).
  if v_room.status <> 'active' and not v_is_owner then
    return jsonb_build_object('ok', false, 'error_code', 'ROOM_CLOSED');
  end if;

  if not v_is_owner and v_member.id is null then
    if exists (
      select 1
      from app_private.room_members
      where room_id = v_room.id
        and identity_id = v_identity_id
        and status = 'removed'
    ) then
      return jsonb_build_object('ok', false, 'error_code', 'MEMBERSHIP_REVOKED');
    end if;
    return jsonb_build_object('ok', false, 'error_code', 'FORBIDDEN');
  end if;

  select ps.phase into v_phase
  from app_private.playback_state ps
  where ps.room_id = v_room.id;

  return jsonb_build_object(
    'ok', true,
    'room', jsonb_build_object(
      'id', v_room.id,
      'code', v_room.code,
      'name', v_room.name,
      'status', v_room.status,
      'room_revision', v_room.room_revision,
      'queue_version', v_room.queue_version,
      'playback_phase', coalesce(v_phase, 'IDLE')
    ),
    'is_owner', v_is_owner,
    'member', case
      when v_member.id is not null then jsonb_build_object(
        'id', v_member.id,
        'display_name', v_member.display_name,
        'color_key', v_member.color_key,
        'status', v_member.status
      )
      else null
    end
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- public.get_host_room_members(p_room_id)
-- Owner-only active singer list for /room/[code]/manage (HST-05).
-- ---------------------------------------------------------------------------
create or replace function public.get_host_room_members(p_room_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_identity_id uuid := app_private.resolve_host_identity(false);
  v_room app_private.rooms;
  v_members jsonb := '[]'::jsonb;
begin
  if v_identity_id is null then
    return jsonb_build_object('ok', false, 'error_code', 'AUTH_REQUIRED');
  end if;

  select * into v_room
  from app_private.rooms
  where id = p_room_id;

  if not found or v_room.owner_identity_id <> v_identity_id then
    return jsonb_build_object('ok', false, 'error_code', 'FORBIDDEN');
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', m.id,
        'display_name', m.display_name,
        'color_key', m.color_key,
        'is_owner', (m.identity_id = v_room.owner_identity_id),
        'joined_at', m.joined_at,
        'pending_count', (
          select count(*)::integer
          from app_private.reservations res
          where res.room_id = v_room.id
            and res.singer_member_id = m.id
            and res.status = 'pending'
        )
      )
      order by m.joined_at asc
    ),
    '[]'::jsonb
  )
    into v_members
  from app_private.room_members m
  where m.room_id = v_room.id
    and m.status = 'active';

  return jsonb_build_object('ok', true, 'members', v_members);
end;
$$;

-- Least-privilege execution grants.
revoke all on function public.get_join_context(text) from public;
grant execute on function public.get_join_context(text) to anon, authenticated;

revoke all on function public.join_room(text, text, text, uuid) from public, anon;
grant execute on function public.join_room(text, text, text, uuid) to authenticated;

revoke all on function public.leave_room(uuid, uuid) from public, anon;
grant execute on function public.leave_room(uuid, uuid) to authenticated;

revoke all on function public.remove_singer(uuid, uuid, uuid) from public, anon;
grant execute on function public.remove_singer(uuid, uuid, uuid) to authenticated;

revoke all on function public.get_room_shell(text) from public, anon;
grant execute on function public.get_room_shell(text) to authenticated;

revoke all on function public.get_host_room_members(uuid) from public, anon;
grant execute on function public.get_host_room_members(uuid) to authenticated;
