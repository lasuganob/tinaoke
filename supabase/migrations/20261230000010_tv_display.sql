-- Phase 12 Migration 0010: Authorized TV Browser Snapshot (P03, P04, P18)
-- Target: LOCAL / AUTHORIZED TEST DATABASE ONLY.
-- Source contract: docs/integrations/tv_browser.md, docs/architecture/display_ownership.md

-- ---------------------------------------------------------------------------
-- public.tv_display: server-only adapter for the Phase 11 executor protocol.
-- Resolve the code for routing only. A valid launch or lease secret is required
-- before returning any private presentation data. Hold the room lock throughout.
-- ---------------------------------------------------------------------------
create or replace function public.tv_display(
  p_code text,
  p_action text,
  p_input jsonb,
  p_secret text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_room app_private.rooms;
  v_state app_private.playback_state;
  v_result jsonb;
  v_current jsonb;
  v_next jsonb;
  v_display uuid;
  v_request uuid;
  v_body bytea;
  v_receipt app_private.mutation_receipts;
begin
  select * into v_room from app_private.rooms
  where code = p_code and status = 'active'
  for update;

  if not found then
    return '{"error":"Access denied"}';
  end if;

  -- A viewer can use native player controls without a host command. Accept
  -- those two transitions only for the started attempt and exact live lease.
  if p_action in ('PLAYING', 'PAUSED')
     and p_input->'context'->>'command' is null
     and ((p_action = 'PAUSED' and p_input->'context'->>'phase' = 'PLAYING')
       or (p_action = 'PLAYING' and p_input->'context'->>'phase' = 'PAUSED')) then
    select * into v_state from app_private.playback_state where room_id = v_room.id for update;
    select id into v_display from app_private.display_sessions
    where id = v_state.active_display_id and room_id = v_room.id and ready
      and status = 'active' and epoch = v_state.display_epoch and lease_expires_at > clock_timestamp()
      and credential_hash = sha256(convert_to(p_secret, 'UTF8'));

    if not found then return '{"error":"Access denied"}'; end if;
    v_request := (p_input->>'request')::uuid;
    v_body := sha256(convert_to(jsonb_build_array(v_room.id, p_action, p_input)::text, 'UTF8'));
    select * into v_receipt from app_private.mutation_receipts
    where actor_scope = 'display:' || v_display and operation = 'playback' and request_id = v_request;
    if found then
      if v_receipt.body_hash <> v_body then return '{"error":"Request mismatch"}'; end if;
      return v_receipt.result_ref;
    end if;

    if v_request is null or v_state.pending_command_id is not null
       or p_input->'context' is distinct from jsonb_build_object(
         'epoch', v_state.display_epoch::text, 'generation', v_state.generation::text,
         'attempt', v_state.current_attempt_id, 'phase', v_state.phase, 'command', null)
       or not exists (select 1 from app_private.performance_attempts
                      where id = v_state.current_attempt_id and status = 'started') then
      return '{"error":"Stale player event"}';
    end if;

    update app_private.playback_state set phase = p_action, updated_at = clock_timestamp()
    where room_id = v_room.id;
    update app_private.rooms set room_revision = room_revision + 1
    where id = v_room.id returning * into v_room;
    perform app_private.touch_room_notice(v_room.id, v_room.room_revision);
    insert into app_private.playback_events(id, room_id, display_id, epoch, generation, attempt_id, kind, outcome_code)
    values (v_request, v_room.id, v_display, v_state.display_epoch, v_state.generation,
            v_state.current_attempt_id, p_action, 'ACCEPTED');
    v_result := jsonb_build_object('ok', true, 'revision', v_room.room_revision::text);
    insert into app_private.mutation_receipts(room_id, actor_scope, operation, request_id, body_hash, result_code, result_ref)
    values (v_room.id, 'display:' || v_display, 'playback', v_request, v_body, 'OK', v_result);
    return v_result;
  end if;

  v_result := public.display_playback(v_room.id, p_action, p_input, p_secret);
  if p_action <> 'POLL' or not (v_result ? 'context') then
    return v_result;
  end if;

  select * into v_state from app_private.playback_state where room_id = v_room.id;

  select jsonb_build_object(
    'name', m.display_name, 'color', m.color_key,
    'title', coalesce(v.title, 'Unavailable video'),
    'score', case when v_state.phase = 'SCORING' then sc.score end
  ) into v_current
  from app_private.reservations r
  join app_private.room_members m on m.id = r.singer_member_id
  left join app_private.media_catalog v on v.id = r.media_id and v.expires_at > clock_timestamp()
  left join app_private.scores sc on sc.reservation_id = r.id and sc.attempt_id = v_state.current_attempt_id
  where r.room_id = v_room.id and r.id = v_state.current_reservation_id;

  select jsonb_build_object(
    'name', m.display_name, 'color', m.color_key,
    'title', coalesce(v.title, 'Unavailable video')
  ) into v_next
  from app_private.reservations r
  join app_private.room_members m on m.id = r.singer_member_id
  left join app_private.media_catalog v on v.id = r.media_id and v.expires_at > clock_timestamp()
  where r.room_id = v_room.id and r.status = 'pending' and r.position = 1;

  return v_result || jsonb_build_object(
    'room', v_room.name, 'current', v_current, 'next', v_next,
    'reason', v_state.reason_code
  );
end;
$$;

revoke all on function public.tv_display(text, text, jsonb, text) from public, anon, authenticated;
grant execute on function public.tv_display(text, text, jsonb, text) to service_role;
