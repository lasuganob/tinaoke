-- Playback Device Migration 0014: Active TV Browser Label (D06, UX30)
-- Target: LOCAL / AUTHORIZED TEST DATABASE ONLY.
-- Source contract: docs/architecture/display_ownership.md, docs/ui/screen_specifications.md

-- ---------------------------------------------------------------------------
-- public.playback_control: show the current browser hint only to the room owner.
-- A pending request or an expired lease cannot identify the active screen.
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
  v_label text;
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
  select s.display_epoch, d.id is not null, d.label
    into v_epoch, v_live, v_label
  from app_private.playback_state s
  left join app_private.display_sessions d
    on d.id = s.active_display_id and d.room_id = s.room_id
    and d.status = 'active' and d.lease_expires_at > v_now
  where s.room_id = p_room;

  if p_action = 'READ' then
    return v_result || jsonb_build_object('occupied', v_live, 'displayLabel', v_label, 'claims', (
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
