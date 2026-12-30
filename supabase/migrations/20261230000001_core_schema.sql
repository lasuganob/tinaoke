-- Phase 4 Migration 0001: Core Schema (text CHECK constraints)
-- Approved baseline: P01-P21 + extra schema timings (2026-12-30)
-- Target: LOCAL / AUTHORIZED TEST DATABASE ONLY. Do NOT push to production without approval.
-- Source contract: docs/database/schema.md

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

create schema if not exists app_private;
revoke all on schema app_private from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- identities: maps Supabase auth.users(id) -> stable app subject UUID.
-- No custom password/email table (security.md, schema.md §1).
-- ---------------------------------------------------------------------------
create table app_private.identities (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- rooms: one active room per owner, manual closure only (no expiry_at).
-- Room code: P06 (6 chars from 23456789ABCDEFGHJKLMNPQRSTUVWXYZ).
-- Room name: P14 (1..60 code points, NFC trimmed, no control chars).
-- ---------------------------------------------------------------------------
create table app_private.rooms (
  id uuid primary key default gen_random_uuid(),
  owner_identity_id uuid not null references app_private.identities(id) on delete restrict,
  code text not null unique
    constraint rooms_code_format_chk check (code ~ '^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{6}$'),
  name text not null
    constraint rooms_name_len_chk check (char_length(name) between 1 and 60)
    constraint rooms_name_no_ctrl_chk check (name !~ '[\x01-\x1F\x7F-\x9F]')
    constraint rooms_name_trimmed_chk check (name = btrim(name)),
  status text not null default 'active'
    constraint rooms_status_chk check (status in ('active', 'closed')),
  countdown_seconds smallint not null default 5
    constraint rooms_countdown_chk check (countdown_seconds between 3 and 10),
  scoring_enabled boolean not null default true,
  celebration_sound_enabled boolean not null default true,
  room_revision bigint not null default 0
    constraint rooms_revision_nonneg_chk check (room_revision >= 0),
  queue_version bigint not null default 0
    constraint rooms_queue_version_nonneg_chk check (queue_version >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  closed_at timestamptz,
  constraint rooms_closed_at_iff_closed_chk check (
    (status = 'closed' and closed_at is not null) or
    (status = 'active' and closed_at is null)
  )
);

create unique index rooms_one_active_per_owner_idx
  on app_private.rooms (owner_identity_id)
  where status = 'active';

create index rooms_owner_created_at_idx
  on app_private.rooms (owner_identity_id, created_at desc);

-- ---------------------------------------------------------------------------
-- room_name_claims: reserves normalized singer names per room to original
-- identity (prevents takeover after voluntary leave under P11).
-- ---------------------------------------------------------------------------
create table app_private.room_name_claims (
  room_id uuid not null references app_private.rooms(id) on delete restrict,
  name_key text not null
    constraint room_name_claims_key_nonempty_chk check (char_length(name_key) between 2 and 24),
  identity_id uuid not null references app_private.identities(id) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (room_id, name_key),
  unique (room_id, name_key, identity_id)
);

-- ---------------------------------------------------------------------------
-- room_members: room-scoped singer identities (shared colors allowed, UX34).
-- Palette keys match approved P08 12-color palette in src/config/theme.ts.
-- ---------------------------------------------------------------------------
create table app_private.room_members (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references app_private.rooms(id) on delete restrict,
  identity_id uuid not null references app_private.identities(id) on delete restrict,
  display_name text not null
    constraint room_members_display_name_len_chk check (char_length(display_name) between 2 and 24)
    constraint room_members_display_name_no_ctrl_chk check (display_name !~ '[\x01-\x1F\x7F-\x9F]')
    constraint room_members_display_name_trimmed_chk check (display_name = btrim(display_name)),
  name_key text not null
    constraint room_members_name_key_len_chk check (char_length(name_key) between 2 and 24),
  color_key text not null
    constraint room_members_color_key_chk check (
      color_key in (
        'violet', 'pink', 'blue', 'green', 'amber', 'cyan',
        'red', 'indigo', 'orange', 'teal', 'lime', 'rose'
      )
    ),
  status text not null default 'active'
    constraint room_members_status_chk check (status in ('active', 'left', 'removed')),
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  end_reason text,
  unique (room_id, id),
  foreign key (room_id, name_key, identity_id)
    references app_private.room_name_claims(room_id, name_key, identity_id)
    on delete restrict,
  constraint room_members_left_at_iff_inactive_chk check (
    (status = 'active' and left_at is null) or
    (status in ('left', 'removed') and left_at is not null)
  )
);

create unique index room_members_one_active_identity_idx
  on app_private.room_members (room_id, identity_id)
  where status = 'active';

create unique index room_members_one_active_name_idx
  on app_private.room_members (room_id, name_key)
  where status = 'active';

create index room_members_room_status_idx
  on app_private.room_members (room_id, status);

create index room_members_room_identity_status_idx
  on app_private.room_members (room_id, identity_id, status);

-- ---------------------------------------------------------------------------
-- media_catalog: deletable official YouTube provider metadata (P05 / G06).
-- Independent room history survives metadata purge via nullable FK.
-- ---------------------------------------------------------------------------
create table app_private.media_catalog (
  id uuid primary key default gen_random_uuid(),
  provider text not null default 'youtube'
    constraint media_catalog_provider_chk check (provider = 'youtube'),
  video_id text not null
    constraint media_catalog_video_id_chk check (video_id ~ '^[A-Za-z0-9_-]{11}$'),
  title text,
  channel_title text,
  thumbnail_url text,
  duration_seconds integer
    constraint media_catalog_duration_nonneg_chk check (duration_seconds is null or duration_seconds >= 0),
  fetched_at timestamptz not null default now(),
  refresh_due_at timestamptz not null,
  expires_at timestamptz not null,
  availability text not null default 'unknown'
    constraint media_catalog_availability_chk check (availability in ('unknown', 'available', 'unavailable')),
  unique (provider, video_id),
  constraint media_catalog_refresh_window_chk check (
    fetched_at < refresh_due_at and refresh_due_at <= expires_at
  )
);

create index media_catalog_expires_at_idx on app_private.media_catalog (expires_at);
create index media_catalog_refresh_due_at_idx on app_private.media_catalog (refresh_due_at);

-- ---------------------------------------------------------------------------
-- search_cache: private compliant search cache (P05 / G06, default 24h TTL).
-- ---------------------------------------------------------------------------
create table app_private.search_cache (
  cache_key text primary key,
  normalized_request jsonb not null,
  results jsonb not null,
  fetched_at timestamptz not null default now(),
  expires_at timestamptz not null,
  constraint search_cache_expiry_chk check (fetched_at < expires_at)
);

create index search_cache_expires_at_idx on app_private.search_cache (expires_at);

-- ---------------------------------------------------------------------------
-- reservations: queue entries; unlimited count (D10), contiguous 1-based
-- pending positions via deferrable unique constraint (P16).
-- Note: P12 approves 'failed' for error skips (vs 'skipped' for ordinary skip).
-- ---------------------------------------------------------------------------
create table app_private.reservations (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references app_private.rooms(id) on delete restrict,
  singer_member_id uuid not null,
  media_id uuid references app_private.media_catalog(id) on delete set null,
  status text not null default 'pending'
    constraint reservations_status_chk check (
      status in (
        'pending', 'committed', 'playing',
        'completed', 'stopped', 'skipped', 'failed', 'cancelled'
      )
    ),
  position integer
    constraint reservations_position_pos_chk check (position is null or position >= 1),
  priority_flag boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  terminal_at timestamptz,
  end_reason text,
  unique (room_id, id),
  foreign key (room_id, singer_member_id)
    references app_private.room_members(room_id, id)
    on delete restrict,
  constraint reservations_room_position_key unique (room_id, position)
    deferrable initially deferred,
  constraint reservations_position_iff_pending_chk check (
    (status = 'pending' and position is not null) or
    (status <> 'pending' and position is null)
  ),
  constraint reservations_terminal_at_iff_terminal_chk check (
    (status in ('completed', 'stopped', 'skipped', 'failed', 'cancelled') and terminal_at is not null) or
    (status in ('pending', 'committed', 'playing') and terminal_at is null)
  )
);

create unique index reservations_one_active_per_room_idx
  on app_private.reservations (room_id)
  where status in ('committed', 'playing');

create index reservations_room_status_pos_idx
  on app_private.reservations (room_id, status, position);

create index reservations_room_member_status_idx
  on app_private.reservations (room_id, singer_member_id, status);

create index reservations_media_id_idx
  on app_private.reservations (media_id);

-- ---------------------------------------------------------------------------
-- performance_attempts: per-execution attempt with settings snapshot (P10).
-- ---------------------------------------------------------------------------
create table app_private.performance_attempts (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null,
  reservation_id uuid not null,
  attempt_number integer not null
    constraint performance_attempts_num_pos_chk check (attempt_number >= 1),
  status text not null default 'created'
    constraint performance_attempts_status_chk check (
      status in (
        'created', 'started', 'completed', 'stopped', 'skipped',
        'failed', 'cancelled', 'returned', 'interrupted', 'restarted', 'retried'
      )
    ),
  countdown_seconds smallint not null
    constraint performance_attempts_countdown_chk check (countdown_seconds between 3 and 10),
  scoring_enabled boolean not null,
  sound_enabled boolean not null,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  ended_at timestamptz,
  end_reason text,
  unique (room_id, id),
  unique (room_id, reservation_id, id),
  unique (reservation_id, attempt_number),
  foreign key (room_id, reservation_id)
    references app_private.reservations(room_id, id)
    on delete restrict
);

create unique index performance_attempts_one_active_per_room_idx
  on app_private.performance_attempts (room_id)
  where status in ('created', 'started');

-- ---------------------------------------------------------------------------
-- scores: immutable entertainment score (UX48, P10). One row per completed
-- reservation when scoring is enabled. No ranking/leaderboard index.
-- ---------------------------------------------------------------------------
create table app_private.scores (
  reservation_id uuid primary key references app_private.reservations(id) on delete restrict,
  room_id uuid not null references app_private.rooms(id) on delete restrict,
  attempt_id uuid not null unique,
  score smallint not null
    constraint scores_range_chk check (score between 70 and 100),
  distribution_version text not null default 'v1'
    constraint scores_dist_version_chk check (distribution_version = 'v1'),
  created_at timestamptz not null default now(),
  foreign key (room_id, reservation_id, attempt_id)
    references app_private.performance_attempts(room_id, reservation_id, id)
    on delete restrict
);

create index scores_room_reservation_idx on app_private.scores (room_id, reservation_id);

-- ---------------------------------------------------------------------------
-- display_sessions: single authorized display executor per room (P03, P04).
-- ---------------------------------------------------------------------------
create table app_private.display_sessions (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references app_private.rooms(id) on delete restrict,
  method text not null
    constraint display_sessions_method_chk check (method in ('tv_browser', 'cast')),
  credential_hash bytea not null unique,
  status text not null default 'pending'
    constraint display_sessions_status_chk check (status in ('pending', 'active', 'revoked', 'expired')),
  epoch bigint
    constraint display_sessions_epoch_pos_chk check (epoch is null or epoch > 0),
  lease_expires_at timestamptz,
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  label text,
  unique (room_id, id),
  unique (room_id, epoch),
  constraint display_sessions_active_fields_chk check (
    status <> 'active' or (epoch is not null and lease_expires_at is not null)
  ),
  constraint display_sessions_revoked_at_chk check (
    (status in ('revoked', 'expired') and revoked_at is not null) or
    (status in ('pending', 'active') and revoked_at is null)
  )
);

create unique index display_sessions_one_active_per_room_idx
  on app_private.display_sessions (room_id)
  where status = 'active';

create index display_sessions_status_lease_idx
  on app_private.display_sessions (status, lease_expires_at);

-- ---------------------------------------------------------------------------
-- playback_state: canonical single-row room playback state machine.
-- ---------------------------------------------------------------------------
create table app_private.playback_state (
  room_id uuid primary key references app_private.rooms(id) on delete restrict,
  phase text not null default 'IDLE'
    constraint playback_state_phase_chk check (
      phase in (
        'IDLE', 'COUNTDOWN', 'LOADING', 'PLAYING', 'PAUSED', 'BUFFERING',
        'BLOCKED', 'ERROR', 'RECOVERY', 'SCORING', 'CLEARING', 'CLOSED'
      )
    ),
  sequence_running boolean not null default false,
  current_reservation_id uuid,
  current_attempt_id uuid,
  active_display_id uuid,
  display_epoch bigint not null default 0
    constraint playback_state_epoch_nonneg_chk check (display_epoch >= 0),
  generation bigint not null default 0
    constraint playback_state_generation_nonneg_chk check (generation >= 0),
  command_seq bigint not null default 0
    constraint playback_state_cmd_seq_nonneg_chk check (command_seq >= 0),
  phase_deadline timestamptz,
  error_deadline timestamptz,
  continuation text
    constraint playback_state_continuation_chk check (
      continuation is null or continuation in ('idle', 'advance')
    ),
  consecutive_failures integer not null default 0
    constraint playback_state_failures_nonneg_chk check (consecutive_failures >= 0),
  pending_command_id uuid,
  reason_code text,
  updated_at timestamptz not null default now(),
  foreign key (room_id, current_reservation_id, current_attempt_id)
    references app_private.performance_attempts(room_id, reservation_id, id)
    on delete restrict,
  foreign key (room_id, active_display_id)
    references app_private.display_sessions(room_id, id)
    on delete restrict,
  constraint playback_state_current_pair_chk check (
    (current_reservation_id is null and current_attempt_id is null) or
    (current_reservation_id is not null and current_attempt_id is not null)
  ),
  constraint playback_state_idle_closed_seq_chk check (
    phase not in ('IDLE', 'CLOSED') or sequence_running = false
  ),
  constraint playback_state_phase_pointer_chk check (
    (phase in ('COUNTDOWN', 'LOADING', 'PLAYING', 'PAUSED', 'BUFFERING', 'BLOCKED', 'ERROR', 'SCORING')
      and current_reservation_id is not null) or
    (phase in ('IDLE', 'CLEARING', 'CLOSED')
      and current_reservation_id is null) or
    phase = 'RECOVERY'
  ),
  constraint playback_state_phase_deadline_chk check (
    phase_deadline is null or phase in ('COUNTDOWN', 'SCORING')
  ),
  constraint playback_state_error_deadline_chk check (
    error_deadline is null or phase = 'ERROR'
  )
);

create index playback_state_phase_deadline_idx
  on app_private.playback_state (phase_deadline)
  where phase_deadline is not null;

create index playback_state_error_deadline_idx
  on app_private.playback_state (error_deadline)
  where error_deadline is not null;

-- ---------------------------------------------------------------------------
-- display_launch_tokens: single-use opaque launch credentials (hash only, P04).
-- Default TTL 5 minutes (300s).
-- ---------------------------------------------------------------------------
create table app_private.display_launch_tokens (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references app_private.rooms(id) on delete restrict,
  issued_by_identity_id uuid not null references app_private.identities(id) on delete restrict,
  token_hash bytea not null unique,
  method text not null
    constraint display_launch_tokens_method_chk check (method in ('tv_browser', 'cast')),
  expires_at timestamptz not null default (now() + interval '5 minutes'),
  consumed_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  pending_display_id uuid,
  foreign key (room_id, pending_display_id)
    references app_private.display_sessions(room_id, id)
    on delete restrict
);

create index display_launch_tokens_expires_at_idx
  on app_private.display_launch_tokens (expires_at);

-- ---------------------------------------------------------------------------
-- host_presence: authenticated host control tab heartbeats (P02).
-- ---------------------------------------------------------------------------
create table app_private.host_presence (
  room_id uuid not null references app_private.rooms(id) on delete restrict,
  host_identity_id uuid not null references app_private.identities(id) on delete restrict,
  client_instance_id uuid not null,
  last_seen_at timestamptz not null default now(),
  revoked_at timestamptz,
  primary key (room_id, client_instance_id)
);

create index host_presence_room_last_seen_idx
  on app_private.host_presence (room_id, last_seen_at);

-- ---------------------------------------------------------------------------
-- playback_commands: durable fenced executor commands.
-- Approved extra timing: default deadline 30s (not failure auto-skip timeout).
-- ---------------------------------------------------------------------------
create table app_private.playback_commands (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references app_private.rooms(id) on delete restrict,
  display_id uuid not null,
  epoch bigint not null,
  generation bigint not null,
  seq bigint not null,
  attempt_id uuid,
  actor_identity_id uuid references app_private.identities(id) on delete set null,
  type text not null
    constraint playback_commands_type_chk check (type in ('LOAD', 'PAUSE', 'RESUME', 'CLEAR', 'PRESENT')),
  status text not null default 'pending'
    constraint playback_commands_status_chk check (
      status in ('pending', 'acknowledged', 'failed', 'superseded', 'expired')
    ),
  payload jsonb not null default '{}'::jsonb,
  issued_at timestamptz not null default now(),
  deadline_at timestamptz not null default (now() + interval '30 seconds'),
  ack_at timestamptz,
  result_code text,
  unique (room_id, id),
  unique (room_id, seq),
  foreign key (room_id, display_id)
    references app_private.display_sessions(room_id, id)
    on delete restrict,
  foreign key (room_id, attempt_id)
    references app_private.performance_attempts(room_id, id)
    on delete restrict
);

create index playback_commands_display_status_seq_idx
  on app_private.playback_commands (display_id, status, seq);

-- Cyclic pointer added after playback_commands table exists.
alter table app_private.playback_state
  add constraint playback_state_pending_command_fk
  foreign key (room_id, pending_command_id)
  references app_private.playback_commands(room_id, id)
  on delete restrict;

-- ---------------------------------------------------------------------------
-- playback_events: deduplicated display execution reports.
-- ---------------------------------------------------------------------------
create table app_private.playback_events (
  id uuid primary key,
  room_id uuid not null references app_private.rooms(id) on delete restrict,
  display_id uuid not null,
  epoch bigint not null,
  generation bigint not null,
  attempt_id uuid,
  command_id uuid,
  kind text not null
    constraint playback_events_kind_chk check (
      kind in (
        'READY', 'PLAYING', 'PAUSED', 'BUFFERING',
        'ENDED', 'ERROR', 'AUTOPLAY_BLOCKED', 'CLEARED', 'ACK'
      )
    ),
  received_at timestamptz not null default now(),
  outcome_code text not null,
  unique (room_id, display_id, id),
  foreign key (room_id, display_id)
    references app_private.display_sessions(room_id, id)
    on delete restrict,
  foreign key (room_id, attempt_id)
    references app_private.performance_attempts(room_id, id)
    on delete restrict,
  foreign key (room_id, command_id)
    references app_private.playback_commands(room_id, id)
    on delete restrict
);

-- ---------------------------------------------------------------------------
-- mutation_receipts: idempotency ledger scoped to actor + operation + request_id.
-- ---------------------------------------------------------------------------
create table app_private.mutation_receipts (
  room_id uuid references app_private.rooms(id) on delete restrict,
  actor_scope text not null,
  operation text not null,
  request_id uuid not null,
  body_hash bytea not null,
  result_code text not null,
  result_ref jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  primary key (actor_scope, operation, request_id)
);

create index mutation_receipts_room_created_idx
  on app_private.mutation_receipts (room_id, created_at);

-- ---------------------------------------------------------------------------
-- duplicate_challenges: one-time exact-ID duplicate confirmation (P15).
-- Approved extra timing: 2-minute default expiry.
-- ---------------------------------------------------------------------------
create table app_private.duplicate_challenges (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null,
  singer_member_id uuid not null,
  media_id uuid not null references app_private.media_catalog(id) on delete cascade,
  insertion_mode text not null
    constraint duplicate_challenges_mode_chk check (insertion_mode in ('normal', 'priority')),
  conflict_reservation_ids uuid[] not null,
  queue_version bigint not null
    constraint duplicate_challenges_qver_nonneg_chk check (queue_version >= 0),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '2 minutes'),
  consumed_at timestamptz,
  foreign key (room_id, singer_member_id)
    references app_private.room_members(room_id, id)
    on delete restrict
);

create index duplicate_challenges_expires_at_idx
  on app_private.duplicate_challenges (expires_at);

-- ---------------------------------------------------------------------------
-- rate_buckets: operational sliding-window counters (P21, never song caps).
-- ---------------------------------------------------------------------------
create table app_private.rate_buckets (
  scope_hash bytea not null,
  operation text not null,
  window_start timestamptz not null,
  count integer not null default 0
    constraint rate_buckets_count_nonneg_chk check (count >= 0),
  expires_at timestamptz not null,
  primary key (scope_hash, operation, window_start)
);

create index rate_buckets_expires_at_idx
  on app_private.rate_buckets (expires_at);

-- ---------------------------------------------------------------------------
-- public.room_notices: minimal exposed Realtime invalidation signal ONLY.
-- No singer names, songs, secrets, or provider metadata.
-- ---------------------------------------------------------------------------
create table public.room_notices (
  room_id uuid primary key references app_private.rooms(id) on delete cascade,
  revision bigint not null default 0
    constraint room_notices_revision_nonneg_chk check (revision >= 0),
  updated_at timestamptz not null default now()
);
