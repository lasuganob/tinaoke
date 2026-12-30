-- Phase 9 Migration 0007: Room Queue RPC (P15, P16)
-- Target: LOCAL / AUTHORIZED TEST DATABASE ONLY.
-- Source contract: docs/domain/queue_management.md, docs/database/schema.md

-- ---------------------------------------------------------------------------
-- public.room_queue: authenticated snapshots and serialized queue mutations.
-- Lock the room before checking membership, version, and request receipts.
-- ---------------------------------------------------------------------------
create function public.room_queue(
  p_code text,
  p_action text,
  p_request uuid default null,
  p_video text default null,
  p_challenge uuid default null,
  p_target uuid default null,
  p_order uuid[] default null,
  p_version bigint default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := app_private.resolve_any_identity();
  room app_private.rooms;
  member_id uuid;
  host boolean;
  media uuid;
  mode_name text;
  conflicts uuid[];
  challenge uuid;
  target app_private.reservations;
  pos integer;
  changed boolean := true;
  receipt app_private.mutation_receipts;
  fingerprint bytea;
  result jsonb;
begin
  if actor is null then
    return '{"error":"Denied"}';
  end if;
  if p_action = 'read' then
    select * into room from app_private.rooms where code = upper(p_code) for share;
  else
    select * into room from app_private.rooms where code = upper(p_code) for update;
  end if;
  if room.id is null or room.status <> 'active' then
    return '{"error":"Room unavailable"}';
  end if;
  host := room.owner_identity_id = actor;
  select id into member_id from app_private.room_members
    where room_id = room.id and identity_id = actor and status = 'active';
  if member_id is null and not host then
    return '{"error":"Denied"}';
  end if;

  if p_action = 'read' then
    return jsonb_build_object('host', host, 'version', room.queue_version::text, 'songs', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', r.id, 'name', m.display_name, 'color', m.color_key, 'mine', coalesce(m.id = member_id, false),
        'title', coalesce(v.title, 'Unavailable video'), 'position', r.position,
        'priority', r.priority_flag, 'status', r.status
      ) order by r.position nulls first), '[]'::jsonb)
      from app_private.reservations r
      join app_private.room_members m on m.id = r.singer_member_id
      left join app_private.media_catalog v on v.id = r.media_id and v.expires_at > clock_timestamp()
      where r.room_id = room.id and r.status in ('pending', 'committed', 'playing')
    ));
  end if;

  if p_request is null or p_action is null or p_action not in ('normal', 'priority', 'move', 'cancel', 'reorder')
    then
      return '{"error":"Invalid request"}';
  end if;

  -- Replay accepted mutations only when the request body matches.
  fingerprint := sha256(convert_to(jsonb_build_array(room.id, p_action, p_video, p_challenge, p_target, p_order, p_version)::text, 'UTF8'));
  select * into receipt from app_private.mutation_receipts
    where actor_scope = actor::text and operation = 'queue' and request_id = p_request;
  if found then
    if receipt.body_hash <> fingerprint then
      return '{"error":"Request mismatch"}';
    end if;
    return receipt.result_ref;
  end if;

  if p_action in ('normal', 'priority') then
    if member_id is null then
      return '{"error":"Choose a singer name and color first"}';
    end if;
    select id into media from app_private.media_catalog
      where provider = 'youtube' and video_id = p_video and availability = 'available'
        and expires_at > clock_timestamp() for share;
    if media is null then
      return '{"error":"Video unavailable. Search again."}';
    end if;
    mode_name := p_action;
    select array_agg(id order by position nulls first) into conflicts
      from app_private.reservations where room_id = room.id and media_id = media
        and status in ('pending', 'committed', 'playing');

    -- Bind confirmation to this singer, mode, conflict set, and revision.
    if conflicts is not null then
      update app_private.duplicate_challenges set consumed_at = clock_timestamp()
        where id = p_challenge and room_id = room.id and singer_member_id = member_id
          and media_id = media and insertion_mode = mode_name and queue_version = room.queue_version
          and conflict_reservation_ids = conflicts and consumed_at is null and expires_at > clock_timestamp();
      if not found then
        insert into app_private.duplicate_challenges
          (room_id, singer_member_id, media_id, insertion_mode, conflict_reservation_ids, queue_version, expires_at)
          values (room.id, member_id, media, mode_name, conflicts, room.queue_version, clock_timestamp()+interval '2 minutes')
          returning id into challenge;
        return jsonb_build_object('challenge', challenge, 'match', (
          select m.display_name from app_private.reservations r
          join app_private.room_members m on m.id = r.singer_member_id where r.id = conflicts[1]));
      end if;
    end if;
    if mode_name = 'priority' then
      pos := 1;
      update app_private.reservations set position = position + 1
        where room_id = room.id and status = 'pending';
    else
      select count(*) + 1 into pos from app_private.reservations where room_id = room.id and status = 'pending';
    end if;
    insert into app_private.reservations(room_id, singer_member_id, media_id, position, priority_flag)
      values(room.id, member_id, media, pos, mode_name = 'priority') returning * into target;

  elsif p_action = 'reorder' then
    if not host then
      return '{"error":"Denied"}';
    end if;

    -- Only a full permutation of the current pending IDs is valid.
    if p_version is distinct from room.queue_version or p_order is null
      or coalesce(array_ndims(p_order), 1) <> 1
      or cardinality(p_order) <> (select count(*) from app_private.reservations where room_id = room.id and status = 'pending')
      or cardinality(p_order) <> (select count(*) from app_private.reservations
          where room_id = room.id and status = 'pending' and id = any(p_order))
      then
        return '{"error":"Queue changed. Review the refreshed order."}';
    end if;
    update app_private.reservations r set position = x.n, updated_at = clock_timestamp()
      from unnest(p_order) with ordinality x(id, n)
      where r.room_id = room.id and r.status = 'pending' and r.id = x.id and r.position <> x.n;
    changed := found;
  else
    select * into target from app_private.reservations where room_id = room.id and id = p_target
      and status = 'pending' and (host or singer_member_id = member_id) for update;
    if not found then
      return '{"error":"Song no longer editable"}';
    end if;
    if p_action = 'cancel' then
      update app_private.reservations set status = 'cancelled', position = null, priority_flag = false,
        terminal_at = clock_timestamp(), updated_at = clock_timestamp(), end_reason = 'cancelled'
        where id = target.id;
      perform app_private.normalize_pending_positions(room.id);
    else
      pos := 1;
      changed := target.position <> 1 or not target.priority_flag;
      if changed then
        update app_private.reservations set position = position + 1
          where room_id = room.id and status = 'pending' and position < target.position;
        update app_private.reservations set position = 1, priority_flag = true, updated_at = clock_timestamp()
          where id = target.id;
      end if;
    end if;
  end if;

  -- Preserve the revision on no-op priority and reorder requests.
  if changed then
    update app_private.rooms set queue_version = queue_version + 1, room_revision = room_revision + 1
      where id = room.id returning * into room;
    perform app_private.touch_room_notice(room.id, room.room_revision);
  end if;
  result := jsonb_build_object('ok', true, 'id', target.id, 'position', pos,
    'version', room.queue_version::text, 'revision', room.room_revision::text);
  insert into app_private.mutation_receipts(room_id, actor_scope, operation, request_id, body_hash, result_code, result_ref)
    values(room.id, actor::text, 'queue', p_request, fingerprint, 'OK', result);
  return result;
end;
$$;

revoke all on function public.room_queue(text, text, uuid, text, uuid, uuid, uuid[], bigint) from public, anon;
grant execute on function public.room_queue(text, text, uuid, text, uuid, uuid, uuid[], bigint) to authenticated;
