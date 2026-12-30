-- Session History Migration 0013: Owner-Only Closed Sessions (P19, P05)
-- Target: LOCAL / AUTHORIZED TEST DATABASE ONLY.
-- Source contract: docs/database/schema.md, docs/ui/screen_specifications.md

-- ---------------------------------------------------------------------------
-- public.get_session_history(uuid)
-- Active, missing and inaccessible rooms all return null.
-- ---------------------------------------------------------------------------
create or replace function public.get_session_history(p_room_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'name', r.name, 'code', r.code, 'closed_at', r.closed_at,
    'songs', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', q.id, 'reserved_at', q.created_at, 'status', q.status,
        'singer', m.display_name, 'color', m.color_key,
        'title', v.title, 'channel', v.channel_title, 'score', s.score
      ) order by q.created_at, q.id)
      from app_private.reservations q
      join app_private.room_members m
        on m.room_id = q.room_id and m.id = q.singer_member_id
      left join app_private.media_catalog v
        on v.id = q.media_id and v.expires_at > statement_timestamp()
        and v.availability = 'available'
      left join app_private.scores s
        on s.room_id = q.room_id and s.reservation_id = q.id and q.status = 'completed'
      where q.room_id = r.id
    ), '[]'::jsonb)
  )
  from app_private.rooms r
  where r.id = p_room_id and r.status = 'closed'
    and r.owner_identity_id = app_private.current_identity_id();
$$;

revoke all on function public.get_session_history(uuid) from public, anon;
grant execute on function public.get_session_history(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- public.list_session_history()
-- Include older sessions beyond the dashboard's recent 50.
-- ---------------------------------------------------------------------------
create or replace function public.list_session_history()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', r.id, 'name', r.name, 'code', r.code, 'closed_at', r.closed_at
  ) order by r.closed_at desc, r.id), '[]'::jsonb)
  from app_private.rooms r
  where r.status = 'closed' and r.owner_identity_id = app_private.current_identity_id();
$$;

revoke all on function public.list_session_history() from public, anon;
grant execute on function public.list_session_history() to authenticated;
