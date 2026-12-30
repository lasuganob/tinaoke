-- Phase 4 Migration 0003: Internal Transactional Helpers
-- Target: LOCAL / AUTHORIZED TEST DATABASE ONLY.
-- Source contract: docs/database/schema.md §3-4, docs/domain/*.md
--
-- NOTE: verify `pgcrypto` lives in schema `extensions` (ensured by migration 0001).
-- Public RPC wrappers for auth, room lifecycle, singer membership,
-- queue mutations, playback engine, display ownership, scoring, and history
-- are intentionally introduced in their respective phases (5-15).

-- ---------------------------------------------------------------------------
-- normalize_name_key: NFC + trim + lowercase (approved P14).
-- ---------------------------------------------------------------------------
create or replace function app_private.normalize_name_key(p_raw text)
returns text
language sql
immutable
set search_path = ''
as $$
  select lower(btrim(normalize(p_raw, NFC)));
$$;

-- ---------------------------------------------------------------------------
-- generate_room_code: CSPRNG 6-char code using P06 alphabet.
-- ---------------------------------------------------------------------------
create or replace function app_private.generate_room_code()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_alphabet constant text := '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  v_bytes bytea := extensions.gen_random_bytes(6);
  v_result text := '';
  v_idx integer;
begin
  -- Note: 256 mod 32 = 0, so byte & 31 is perfectly unbiased for 32-char alphabet.
  for v_idx in 0..5 loop
    v_result := v_result || substr(v_alphabet, (get_byte(v_bytes, v_idx) & 31) + 1, 1);
  end loop;
  return v_result;
end;
$$;

-- ---------------------------------------------------------------------------
-- draw_entertainment_score: approved UX48 weighted band distribution (70..100).
-- Accepts injectable draws for deterministic unit tests (T33).
--   0..2   -> 70..79 (3%)
--   3..9   -> 80..84 (7%)
--   10..29 -> 85..89 (20%)
--   30..64 -> 90..94 (35%)
--   65..97 -> 95..99 (33%)
--   98..99 -> 100    (2%)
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
  v_bucket integer;
  v_unit double precision;
  v_low integer;
  v_high integer;
  v_raw bytea;
begin
  if p_bucket is null then
    -- Rejection sampling to avoid modulo bias on 0..99.
    loop
      v_raw := extensions.gen_random_bytes(1);
      v_bucket := get_byte(v_raw, 0);
      exit when v_bucket < 200;
    end loop;
    v_bucket := v_bucket % 100;
  else
    if p_bucket < 0 or p_bucket > 99 then
      raise exception 'p_bucket must be in 0..99' using errcode = '22023';
    end if;
    v_bucket := p_bucket;
  end if;

  if p_unit is null then
    v_raw := extensions.gen_random_bytes(4);
    v_unit := (
      ((get_byte(v_raw, 0)::bigint << 24)
        | (get_byte(v_raw, 1)::bigint << 16)
        | (get_byte(v_raw, 2)::bigint << 8)
        | get_byte(v_raw, 3)::bigint)::double precision
    ) / 4294967296.0;
  else
    if p_unit < 0.0 or p_unit >= 1.0 then
      raise exception 'p_unit must be in [0, 1)' using errcode = '22023';
    end if;
    v_unit := p_unit;
  end if;

  if v_bucket between 0 and 2 then
    v_low := 70; v_high := 79;
  elsif v_bucket between 3 and 9 then
    v_low := 80; v_high := 84;
  elsif v_bucket between 10 and 29 then
    v_low := 85; v_high := 89;
  elsif v_bucket between 30 and 64 then
    v_low := 90; v_high := 94;
  elsif v_bucket between 65 and 97 then
    v_low := 95; v_high := 99;
  else
    return 100::smallint;
  end if;

  return (v_low + floor(v_unit * (v_high - v_low + 1))::integer)::smallint;
end;
$$;

-- ---------------------------------------------------------------------------
-- touch_room_notice: publishes minimal monotonic revision notice inside txn.
-- ---------------------------------------------------------------------------
create or replace function app_private.touch_room_notice(
  p_room_id uuid,
  p_revision bigint
)
returns void
language sql
set search_path = ''
as $$
  insert into public.room_notices (room_id, revision, updated_at)
  values (p_room_id, p_revision, now())
  on conflict (room_id) do update
    set revision = greatest(public.room_notices.revision, excluded.revision),
        updated_at = now();
$$;

-- ---------------------------------------------------------------------------
-- normalize_pending_positions: renumbers pending rows to contiguous 1..N.
-- Requires caller to hold room row lock and deferred unique constraint.
-- ---------------------------------------------------------------------------
create or replace function app_private.normalize_pending_positions(p_room_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
begin
  with ordered as (
    select id, row_number() over (order by position asc, created_at asc, id asc) as next_pos
    from app_private.reservations
    where room_id = p_room_id
      and status = 'pending'
  )
  update app_private.reservations r
  set position = ordered.next_pos,
      updated_at = now()
  from ordered
  where r.id = ordered.id
    and r.position is distinct from ordered.next_pos;
end;
$$;

-- Lock down all internal helpers from public/anon/authenticated execution.
revoke all on function app_private.normalize_name_key(text) from public, anon, authenticated;
revoke all on function app_private.generate_room_code() from public, anon, authenticated;
revoke all on function app_private.draw_entertainment_score(integer, double precision) from public, anon, authenticated;
revoke all on function app_private.touch_room_notice(uuid, bigint) from public, anon, authenticated;
revoke all on function app_private.normalize_pending_positions(uuid) from public, anon, authenticated;
