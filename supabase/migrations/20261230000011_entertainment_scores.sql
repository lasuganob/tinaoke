-- Phase 13 Migration 0011: Entertainment Scores and Sound (P10, P20)
-- Target: LOCAL / AUTHORIZED TEST DATABASE ONLY.
-- Source contract: docs/domain/scoring_rules.md, docs/architecture/security.md

-- ---------------------------------------------------------------------------
-- Preserve the existing distribution and deterministic test inputs. Rejection
-- sampling makes both the band and the integer within it exactly uniform.
-- ---------------------------------------------------------------------------
create or replace function app_private.draw_entertainment_score(
  p_bucket integer default null,
  p_unit double precision default null
)
returns smallint
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_bucket integer := p_bucket;
  v_low integer;
  v_width integer;
  v_draw integer;
begin
  if v_bucket is null then
    loop
      v_bucket := get_byte(extensions.gen_random_bytes(1), 0);
      exit when v_bucket < 200;
    end loop;
    v_bucket := v_bucket % 100;
  end if;

  if v_bucket not between 0 and 99 or p_unit < 0 or p_unit >= 1 then
    raise exception 'Invalid score draw' using errcode = '22023';
  end if;

  case
    when v_bucket < 3 then v_low := 70; v_width := 10;
    when v_bucket < 10 then v_low := 80; v_width := 5;
    when v_bucket < 30 then v_low := 85; v_width := 5;
    when v_bucket < 65 then v_low := 90; v_width := 5;
    when v_bucket < 98 then v_low := 95; v_width := 5;
    else return 100;
  end case;

  if p_unit is not null then
    return (v_low + floor(p_unit * v_width)::integer)::smallint;
  end if;
  loop
    v_draw := get_byte(extensions.gen_random_bytes(1), 0);
    exit when v_draw < 250;
  end loop;
  return (v_low + v_draw % v_width)::smallint;
end;
$$;

revoke all on function app_private.draw_entertainment_score(integer, double precision) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Keep the existing TV RPC signature and lease checks. Only a scoring snapshot
-- for this exact completed attempt may carry the captured sound preference.
-- ---------------------------------------------------------------------------
alter function public.tv_display(text, text, jsonb, text) set schema app_private;
revoke all on function app_private.tv_display(text, text, jsonb, text) from public, anon, authenticated, service_role;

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
  v_result jsonb;
begin
  v_result := app_private.tv_display(p_code, p_action, p_input, p_secret);
  if p_action = 'POLL' and v_result #>> '{context,phase}' = 'SCORING' then
    return v_result || jsonb_build_object('soundEnabled', exists (
      select 1 from app_private.performance_attempts a
      join app_private.scores sc on sc.attempt_id = a.id
      where a.id = (v_result #>> '{context,attempt}')::uuid
        and a.status = 'completed' and a.scoring_enabled and a.sound_enabled
    ));
  end if;
  return v_result;
end;
$$;

revoke all on function public.tv_display(text, text, jsonb, text) from public, anon, authenticated;
grant execute on function public.tv_display(text, text, jsonb, text) to service_role;

-- ---------------------------------------------------------------------------
-- public.my_room_scores: only the active singer's own completed scores, newest
-- first. Membership and owner history are separate permissions.
-- ---------------------------------------------------------------------------
create or replace function public.my_room_scores(p_room uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', sc.reservation_id, 'score', sc.score,
    'title', coalesce(v.title, 'Unavailable video')
  ) order by sc.created_at desc, sc.reservation_id), '[]'::jsonb)
  from app_private.scores sc
  join app_private.rooms r on r.id = sc.room_id and r.status = 'active'
  join app_private.reservations q on q.id = sc.reservation_id and q.room_id = r.id
  join app_private.room_members m on m.id = q.singer_member_id and m.room_id = r.id
  left join app_private.media_catalog v on v.id = q.media_id and v.expires_at > now()
  where r.id = p_room and m.identity_id = app_private.current_identity_id()
    and m.status = 'active' and q.status = 'completed';
$$;

revoke all on function public.my_room_scores(uuid) from public, anon;
grant execute on function public.my_room_scores(uuid) to authenticated;
