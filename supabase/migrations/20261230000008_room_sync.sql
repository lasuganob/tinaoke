-- Phase 10 Migration 0008: Room Synchronization and Host Presence (P02, P18)
-- Target: LOCAL / AUTHORIZED TEST DATABASE ONLY.
-- Source contract: docs/architecture/realtime_sync.md, docs/database/schema.md

-- ---------------------------------------------------------------------------
-- public.room_sync(p_room_id, p_client_instance_id)
-- Recheck access independently of notice delivery. Only host controls send a
-- tab ID. Heartbeats never increment revisions or generate room notices.
-- ---------------------------------------------------------------------------
create or replace function public.room_sync(
  p_room_id uuid,
  p_client_instance_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := app_private.current_identity_id();
  v_room app_private.rooms;
  v_now timestamptz;
  v_present boolean;
begin
  if v_actor is null then
    return jsonb_build_object('ok', false);
  end if;

  select * into v_room
  from app_private.rooms
  where id = p_room_id and status = 'active'
  for share;

  if not found or not app_private.is_room_owner_or_active_member(p_room_id) then
    return jsonb_build_object('ok', false);
  end if;

  if p_client_instance_id is not null then
    if v_room.owner_identity_id <> v_actor then
      return jsonb_build_object('ok', false);
    end if;

    insert into app_private.host_presence (
      room_id, host_identity_id, client_instance_id, last_seen_at
    ) values (
      p_room_id, v_actor, p_client_instance_id, clock_timestamp()
    )
    on conflict (room_id, client_instance_id) do update
      set last_seen_at = clock_timestamp()
      where host_presence.host_identity_id = v_actor
        and host_presence.revoked_at is null;

    if not found then
      return jsonb_build_object('ok', false);
    end if;
  end if;

  v_now := clock_timestamp();
  select exists (
    select 1
    from app_private.host_presence
    where room_id = p_room_id
      and host_identity_id = v_room.owner_identity_id
      and revoked_at is null
      and last_seen_at > v_now - interval '30 seconds'
  ) into v_present;

  return jsonb_build_object(
    'ok', true,
    'revision', v_room.room_revision::text,
    'host_present', v_present
  );
end;
$$;

revoke all on function public.room_sync(uuid, uuid) from public, anon;
grant execute on function public.room_sync(uuid, uuid) to authenticated;
