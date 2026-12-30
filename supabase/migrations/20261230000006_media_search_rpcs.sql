-- Phase 8 Migration 0006: Media Catalog, Search Cache, and Rate-Limit RPCs (P05, P21)
-- Target: LOCAL / AUTHORIZED TEST DATABASE ONLY.
-- Source contract: docs/integrations/youtube.md, docs/database/schema.md §2, §4

-- ---------------------------------------------------------------------------
-- public.check_and_consume_rate_limit(p_operation, p_window_seconds, p_max_count)
-- Shared DB-backed operational throttle (P21, never a reservation count cap).
-- Fixed-window aligned buckets keyed by hashed subject identity (no raw PII/IP).
-- ---------------------------------------------------------------------------
create or replace function public.check_and_consume_rate_limit(
  p_operation text,
  p_window_seconds integer,
  p_max_count integer
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_identity_id uuid := app_private.resolve_any_identity();
  v_now timestamptz := now();
  v_epoch bigint;
  v_window_start timestamptz;
  v_expires_at timestamptz;
  v_scope_hash bytea;
  v_count integer;
  v_retry_after integer;
begin
  if v_identity_id is null then
    return jsonb_build_object('allowed', false, 'error_code', 'AUTH_REQUIRED');
  end if;

  if p_operation is null or char_length(p_operation) < 1 or char_length(p_operation) > 64
    or p_window_seconds is null or p_window_seconds < 1 or p_window_seconds > 86400
    or p_max_count is null or p_max_count < 1
  then
    return jsonb_build_object('allowed', false, 'error_code', 'INVALID_INPUT');
  end if;

  v_epoch := floor(extract(epoch from v_now))::bigint;
  v_window_start := to_timestamp((v_epoch / p_window_seconds) * p_window_seconds);
  v_expires_at := v_window_start + make_interval(secs => p_window_seconds);
  v_scope_hash := sha256(convert_to('subject:' || v_identity_id::text, 'UTF8'));

  insert into app_private.rate_buckets (
    scope_hash,
    operation,
    window_start,
    count,
    expires_at
  ) values (
    v_scope_hash,
    p_operation,
    v_window_start,
    1,
    v_expires_at
  )
  on conflict (scope_hash, operation, window_start) do update
    set count = app_private.rate_buckets.count + 1
  returning count into v_count;

  if v_count > p_max_count then
    v_retry_after := greatest(1, ceil(extract(epoch from (v_expires_at - v_now)))::integer);
    return jsonb_build_object(
      'allowed', false,
      'error_code', 'RATE_LIMITED',
      'retry_after_seconds', v_retry_after
    );
  end if;

  return jsonb_build_object('allowed', true, 'remaining', p_max_count - v_count);
end;
$$;

-- ---------------------------------------------------------------------------
-- public.get_search_cache(p_cache_key)
-- Authenticated read of non-expired permitted search results (P05: 24h TTL).
-- ---------------------------------------------------------------------------
create or replace function public.get_search_cache(p_cache_key text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_identity_id uuid := app_private.resolve_any_identity();
  v_row app_private.search_cache;
begin
  if v_identity_id is null then
    return jsonb_build_object('hit', false, 'error_code', 'AUTH_REQUIRED');
  end if;

  if p_cache_key is null or char_length(p_cache_key) < 1 or char_length(p_cache_key) > 128 then
    return jsonb_build_object('hit', false);
  end if;

  select * into v_row
  from app_private.search_cache
  where cache_key = p_cache_key
    and expires_at > now();

  if not found then
    return jsonb_build_object('hit', false);
  end if;

  return jsonb_build_object(
    'hit', true,
    'fetched_at', v_row.fetched_at,
    'expires_at', v_row.expires_at,
    'results', v_row.results
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- public.save_search_cache_and_catalog(p_cache_key, p_normalized_request, p_results)
-- Stores permitted metadata (P05: 24h search cache, 24d refresh, 30d expiry).
-- ---------------------------------------------------------------------------
create or replace function public.save_search_cache_and_catalog(
  p_cache_key text,
  p_normalized_request jsonb,
  p_results jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_identity_id uuid := app_private.resolve_any_identity();
  v_now timestamptz := now();
  v_item jsonb;
  v_video_id text;
  v_duration integer;
begin
  if v_identity_id is null then
    return jsonb_build_object('ok', false, 'error_code', 'AUTH_REQUIRED');
  end if;

  if p_cache_key is null or char_length(p_cache_key) < 1 or char_length(p_cache_key) > 128
    or jsonb_typeof(coalesce(p_results, 'null'::jsonb)) <> 'array'
  then
    return jsonb_build_object('ok', false, 'error_code', 'INVALID_INPUT');
  end if;

  -- Upsert each permitted video record into deletable media_catalog (P05).
  for v_item in select * from jsonb_array_elements(p_results) loop
    v_video_id := v_item ->> 'videoId';
    if v_video_id is not null and v_video_id ~ '^[A-Za-z0-9_-]{11}$' then
      v_duration := case
        when (v_item ->> 'durationSeconds') ~ '^[0-9]+$'
        then (v_item ->> 'durationSeconds')::integer
        else null
      end;

      insert into app_private.media_catalog (
        provider,
        video_id,
        title,
        channel_title,
        thumbnail_url,
        duration_seconds,
        fetched_at,
        refresh_due_at,
        expires_at,
        availability
      ) values (
        'youtube',
        v_video_id,
        left(v_item ->> 'title', 300),
        left(v_item ->> 'channelTitle', 200),
        left(v_item ->> 'thumbnailUrl', 500),
        v_duration,
        v_now,
        v_now + interval '24 days',
        v_now + interval '30 days',
        coalesce(
          case
            when (v_item ->> 'availability') in ('unknown', 'available', 'unavailable')
            then v_item ->> 'availability'
          end,
          'available'
        )
      )
      on conflict (provider, video_id) do update
        set title = excluded.title,
            channel_title = excluded.channel_title,
            thumbnail_url = excluded.thumbnail_url,
            duration_seconds = excluded.duration_seconds,
            fetched_at = excluded.fetched_at,
            refresh_due_at = excluded.refresh_due_at,
            expires_at = excluded.expires_at,
            availability = excluded.availability;
    end if;
  end loop;

  insert into app_private.search_cache (
    cache_key,
    normalized_request,
    results,
    fetched_at,
    expires_at
  ) values (
    p_cache_key,
    coalesce(p_normalized_request, '{}'::jsonb),
    p_results,
    v_now,
    v_now + interval '24 hours'
  )
  on conflict (cache_key) do update
    set normalized_request = excluded.normalized_request,
        results = excluded.results,
        fetched_at = excluded.fetched_at,
        expires_at = excluded.expires_at;

  return jsonb_build_object('ok', true);
end;
$$;

-- ---------------------------------------------------------------------------
-- public.upsert_media_catalog_entry(...)
-- Used by URL fallback and Phase 9 reservation lookup. Returns canonical media_id.
-- ---------------------------------------------------------------------------
create or replace function public.upsert_media_catalog_entry(
  p_video_id text,
  p_title text,
  p_channel_title text,
  p_thumbnail_url text,
  p_duration_seconds integer,
  p_availability text default 'available'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_identity_id uuid := app_private.resolve_any_identity();
  v_now timestamptz := now();
  v_media_id uuid;
begin
  if v_identity_id is null then
    return jsonb_build_object('ok', false, 'error_code', 'AUTH_REQUIRED');
  end if;

  if p_video_id is null or p_video_id !~ '^[A-Za-z0-9_-]{11}$' then
    return jsonb_build_object('ok', false, 'error_code', 'INVALID_INPUT');
  end if;

  if p_duration_seconds is not null and p_duration_seconds < 0 then
    return jsonb_build_object('ok', false, 'error_code', 'INVALID_INPUT');
  end if;

  insert into app_private.media_catalog (
    provider,
    video_id,
    title,
    channel_title,
    thumbnail_url,
    duration_seconds,
    fetched_at,
    refresh_due_at,
    expires_at,
    availability
  ) values (
    'youtube',
    p_video_id,
    left(p_title, 300),
    left(p_channel_title, 200),
    left(p_thumbnail_url, 500),
    p_duration_seconds,
    v_now,
    v_now + interval '24 days',
    v_now + interval '30 days',
    case
      when p_availability in ('unknown', 'available', 'unavailable') then p_availability
      else 'unknown'
    end
  )
  on conflict (provider, video_id) do update
    set title = excluded.title,
        channel_title = excluded.channel_title,
        thumbnail_url = excluded.thumbnail_url,
        duration_seconds = excluded.duration_seconds,
        fetched_at = excluded.fetched_at,
        refresh_due_at = excluded.refresh_due_at,
        expires_at = excluded.expires_at,
        availability = excluded.availability
  returning id into v_media_id;

  return jsonb_build_object('ok', true, 'media_id', v_media_id);
end;
$$;

revoke all on function public.check_and_consume_rate_limit(text, integer, integer) from public, anon;
grant execute on function public.check_and_consume_rate_limit(text, integer, integer) to authenticated;

revoke all on function public.get_search_cache(text) from public, anon;
grant execute on function public.get_search_cache(text) to authenticated;

revoke all on function public.save_search_cache_and_catalog(text, jsonb, jsonb) from public, anon;
grant execute on function public.save_search_cache_and_catalog(text, jsonb, jsonb) to authenticated;

revoke all on function public.upsert_media_catalog_entry(text, text, text, text, integer, text) from public, anon;
grant execute on function public.upsert_media_catalog_entry(text, text, text, text, integer, text) to authenticated;
