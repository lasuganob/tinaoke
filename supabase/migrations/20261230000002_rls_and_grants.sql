-- Phase 4 Migration 0002: RLS, Least-Privilege Grants, and Immutability Guards
-- Target: LOCAL / AUTHORIZED TEST DATABASE ONLY.
-- Source contract: docs/database/schema.md §5, docs/architecture/security.md

-- ---------------------------------------------------------------------------
-- Enable RLS on every table (defense in depth; private schema not exposed).
-- ---------------------------------------------------------------------------
alter table app_private.identities enable row level security;
alter table app_private.rooms enable row level security;
alter table app_private.room_name_claims enable row level security;
alter table app_private.room_members enable row level security;
alter table app_private.media_catalog enable row level security;
alter table app_private.search_cache enable row level security;
alter table app_private.reservations enable row level security;
alter table app_private.performance_attempts enable row level security;
alter table app_private.scores enable row level security;
alter table app_private.display_sessions enable row level security;
alter table app_private.playback_state enable row level security;
alter table app_private.display_launch_tokens enable row level security;
alter table app_private.host_presence enable row level security;
alter table app_private.playback_commands enable row level security;
alter table app_private.playback_events enable row level security;
alter table app_private.mutation_receipts enable row level security;
alter table app_private.duplicate_challenges enable row level security;
alter table app_private.rate_buckets enable row level security;
alter table public.room_notices enable row level security;

-- Revoke all default table access from PUBLIC, anon, and authenticated.
revoke all on all tables in schema app_private from public, anon, authenticated;
revoke all on public.room_notices from public, anon, authenticated;
grant select on public.room_notices to authenticated;

-- ---------------------------------------------------------------------------
-- Narrow authorization helpers (fixed empty search_path, non-recursive).
-- ---------------------------------------------------------------------------
create or replace function app_private.current_identity_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select i.id
  from app_private.identities i
  where i.auth_user_id = auth.uid()
  limit 1;
$$;

create or replace function app_private.is_room_owner_or_active_member(p_room_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from app_private.rooms r
    where r.id = p_room_id
      and (
        r.owner_identity_id = app_private.current_identity_id()
        or (
          r.status = 'active'
          and exists (
            select 1
            from app_private.room_members m
            where m.room_id = r.id
              and m.identity_id = app_private.current_identity_id()
              and m.status = 'active'
          )
        )
      )
  );
$$;

revoke all on function app_private.current_identity_id() from public, anon, authenticated;
revoke all on function app_private.is_room_owner_or_active_member(uuid) from public, anon, authenticated;
-- Needed by authenticated RLS evaluation on public.room_notices.
grant execute on function app_private.is_room_owner_or_active_member(uuid) to authenticated;

-- Policy: only owner or active member of the room can observe revision notices.
drop policy if exists room_notices_select_authorized on public.room_notices;
create policy room_notices_select_authorized
  on public.room_notices
  for select
  to authenticated
  using (app_private.is_room_owner_or_active_member(room_id));

-- Add public.room_notices to supabase_realtime publication when available.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'room_notices'
    ) then
      alter publication supabase_realtime add table public.room_notices;
    end if;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Immutability guards (defense in depth for UX19, P10, P11).
-- ---------------------------------------------------------------------------
create or replace function app_private.prevent_score_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'Entertainment scores are immutable once recorded.'
    using errcode = '23514';
end;
$$;

drop trigger if exists trg_scores_immutable on app_private.scores;
create trigger trg_scores_immutable
  before update or delete on app_private.scores
  for each row
  execute function app_private.prevent_score_mutation();

create or replace function app_private.prevent_member_identity_edit()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.room_id <> old.room_id
    or new.identity_id <> old.identity_id
    or new.display_name <> old.display_name
    or new.name_key <> old.name_key
    or new.color_key <> old.color_key
  then
    raise exception 'Singer identity fields are locked after joining.'
      using errcode = '23514';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_room_members_identity_locked on app_private.room_members;
create trigger trg_room_members_identity_locked
  before update on app_private.room_members
  for each row
  execute function app_private.prevent_member_identity_edit();

revoke all on function app_private.prevent_score_mutation() from public, anon, authenticated;
revoke all on function app_private.prevent_member_identity_edit() from public, anon, authenticated;
