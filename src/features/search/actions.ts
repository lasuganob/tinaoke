"use server";

import { createHash } from "node:crypto";
import { IMPLEMENTATION_PARAMETERS } from "@/config/parameters";
import { getRoomShell } from "@/features/singers/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  fetchYouTubeVideosByIds,
  searchYouTubeVideos,
  type YouTubeApiResult,
  type YouTubeVideoItem,
} from "@/lib/youtube/client";
import { buildSongQuery } from "@/lib/youtube/query";
import { parseYouTubeVideoId } from "@/lib/youtube/url";
import { resolveUrlSchema, searchQuerySchema } from "./schemas";
import type { SearchActionState } from "./types";

interface RateLimitResponse {
  allowed: boolean;
  error_code?: string;
  retry_after_seconds?: number;
}

interface CacheHitResponse {
  hit: boolean;
  results?: YouTubeVideoItem[];
}

// Coalesces identical concurrent YouTube searches inside one server process.
const inFlightSearches = new Map<
  string,
  Promise<YouTubeApiResult<YouTubeVideoItem[]>>
>();

function buildCacheKey(normalizedQuery: string): string {
  const hash = createHash("sha256")
    .update(`v2|video|embeddable|12|${normalizedQuery.toLowerCase()}`, "utf8")
    .digest("hex");
  return `yt_search:${hash}`;
}

async function consumeSearchRateLimits(): Promise<
  | { allowed: true }
  | { allowed: false; message: string; retryAfterSeconds?: number }
> {
  const supabase = await createSupabaseServerClient();

  const perMin = await supabase.rpc("check_and_consume_rate_limit", {
    p_operation: "search_per_min",
    p_window_seconds: 60,
    p_max_count: IMPLEMENTATION_PARAMETERS.rateLimits.searchPerMinute,
  });

  if (!perMin.error) {
    const res = perMin.data as RateLimitResponse | null;
    if (res && !res.allowed) {
      return {
        allowed: false,
        retryAfterSeconds: res.retry_after_seconds,
        message: `Too many searches right now. Please wait ${res.retry_after_seconds ?? 10}s and try again.`,
      };
    }
  }

  const perDay = await supabase.rpc("check_and_consume_rate_limit", {
    p_operation: "search_per_day",
    p_window_seconds: 86400,
    p_max_count: IMPLEMENTATION_PARAMETERS.rateLimits.searchPerDay,
  });

  if (!perDay.error) {
    const res = perDay.data as RateLimitResponse | null;
    if (res && !res.allowed) {
      return {
        allowed: false,
        retryAfterSeconds: res.retry_after_seconds,
        message:
          "You have reached today's search limit. Try again later or paste a YouTube URL.",
      };
    }
  }

  return { allowed: true };
}

/**
 * Explicit-submit official YouTube search (MEDIA-001..003, MEDIA-005..006).
 * Never invoked per keystroke. Enforces P21 rate limits, 24h compliant cache
 * (P05), and in-flight coalescing.
 */
export async function searchSongsAction(
  _prevState: SearchActionState,
  formData: FormData,
): Promise<SearchActionState> {
  const rawCode = String(formData.get("roomCode") ?? "");
  const rawQuery = String(formData.get("query") ?? "");

  const parsed = searchQuerySchema.safeParse({
    roomCode: rawCode,
    query: rawQuery,
  });

  if (!parsed.success) {
    return {
      status: "error",
      mode: "search",
      query: rawQuery,
      results: [],
      errorCode: "INVALID_INPUT",
      message: parsed.error.issues[0]?.message ?? "Enter a valid search term.",
    };
  }

  const access = await getRoomShell(parsed.data.roomCode);
  if (access.status !== "ok") {
    return {
      status: "error",
      mode: "search",
      query: parsed.data.query,
      results: [],
      errorCode:
        access.status === "denied" && access.reason === "AUTH_REQUIRED"
          ? "AUTH_REQUIRED"
          : "FORBIDDEN",
      message: "Join this active room before searching for songs.",
    };
  }

  const supabase = await createSupabaseServerClient();
  const effectiveQuery = buildSongQuery(parsed.data.query);
  const cacheKey = buildCacheKey(effectiveQuery);

  // 1) Check compliant 24h search cache first (avoids burning API quota).
  const cacheLookup = await supabase.rpc("get_search_cache", {
    p_cache_key: cacheKey,
  });
  if (!cacheLookup.error) {
    const cached = cacheLookup.data as CacheHitResponse | null;
    if (cached?.hit && Array.isArray(cached.results)) {
      return {
        status: "results",
        mode: "search",
        query: parsed.data.query,
        results: cached.results,
        fromCache: true,
      };
    }
  }

  // 2) Enforce P21 per-actor operational rate limits before calling YouTube.
  const limit = await consumeSearchRateLimits();
  if (!limit.allowed) {
    return {
      status: "error",
      mode: "search",
      query: parsed.data.query,
      results: [],
      errorCode: "RATE_LIMITED",
      retryAfterSeconds: limit.retryAfterSeconds,
      message: limit.message,
    };
  }

  // 3) Coalesce identical concurrent live searches.
  let promise = inFlightSearches.get(cacheKey);
  if (!promise) {
    promise = searchYouTubeVideos(effectiveQuery).finally(() => {
      inFlightSearches.delete(cacheKey);
    });
    inFlightSearches.set(cacheKey, promise);
  }

  const apiResult = await promise;
  if (!apiResult.ok) {
    return {
      status: "error",
      mode: "search",
      query: parsed.data.query,
      results: [],
      errorCode:
        apiResult.code === "QUOTA_EXHAUSTED"
          ? "QUOTA_EXHAUSTED"
          : "PROVIDER_ERROR",
      message: apiResult.message,
    };
  }

  // 4) Persist compliant 24h search cache + deletable media_catalog rows (P05).
  await supabase.rpc("save_search_cache_and_catalog", {
    p_cache_key: cacheKey,
    p_normalized_request: {
      query: effectiveQuery.toLowerCase(),
      videoEmbeddable: true,
    },
    p_results: apiResult.data,
  });

  return {
    status: "results",
    mode: "search",
    query: parsed.data.query,
    results: apiResult.data,
    fromCache: false,
  };
}

/**
 * Validated direct YouTube URL fallback (MEDIA-004).
 * Parses HTTPS known YouTube URLs strictly and queries the fixed Google API
 * endpoint — never fetches user-supplied URLs.
 */
export async function resolveYouTubeUrlAction(
  _prevState: SearchActionState,
  formData: FormData,
): Promise<SearchActionState> {
  const rawCode = String(formData.get("roomCode") ?? "");
  const rawUrl = String(formData.get("url") ?? "");

  const parsed = resolveUrlSchema.safeParse({
    roomCode: rawCode,
    url: rawUrl,
  });

  if (!parsed.success) {
    return {
      status: "error",
      mode: "url",
      query: rawUrl,
      results: [],
      errorCode: "INVALID_INPUT",
      message: parsed.error.issues[0]?.message ?? "Enter a valid YouTube URL.",
    };
  }

  const videoId = parseYouTubeVideoId(parsed.data.url);
  if (!videoId) {
    return {
      status: "error",
      mode: "url",
      query: rawUrl,
      results: [],
      errorCode: "INVALID_INPUT",
      message:
        "Enter a valid HTTPS YouTube link (e.g. https://www.youtube.com/watch?v=... or https://youtu.be/...) or an 11-character video ID.",
    };
  }

  const access = await getRoomShell(parsed.data.roomCode);
  if (access.status !== "ok") {
    return {
      status: "error",
      mode: "url",
      query: rawUrl,
      results: [],
      errorCode: "FORBIDDEN",
      message: "Join this active room before looking up videos.",
    };
  }

  const limit = await consumeSearchRateLimits();
  if (!limit.allowed) {
    return {
      status: "error",
      mode: "url",
      query: rawUrl,
      results: [],
      errorCode: "RATE_LIMITED",
      retryAfterSeconds: limit.retryAfterSeconds,
      message: limit.message,
    };
  }

  const metaResult = await fetchYouTubeVideosByIds([videoId]);
  if (!metaResult.ok) {
    return {
      status: "error",
      mode: "url",
      query: rawUrl,
      results: [],
      errorCode:
        metaResult.code === "QUOTA_EXHAUSTED"
          ? "QUOTA_EXHAUSTED"
          : "PROVIDER_ERROR",
      message: metaResult.message,
    };
  }

  const video = metaResult.data[0];
  if (!video || video.availability !== "available") {
    return {
      status: "error",
      mode: "url",
      query: rawUrl,
      results: [],
      errorCode: "MEDIA_UNAVAILABLE",
      message:
        "That YouTube video is unavailable, private, or cannot be embedded.",
    };
  }

  const supabase = await createSupabaseServerClient();
  await supabase.rpc("upsert_media_catalog_entry", {
    p_video_id: video.videoId,
    p_title: video.title,
    p_channel_title: video.channelTitle,
    p_thumbnail_url: video.thumbnailUrl,
    p_duration_seconds: video.durationSeconds,
    p_availability: video.availability,
  });

  return {
    status: "results",
    mode: "url",
    query: rawUrl,
    results: [video],
    fromCache: false,
  };
}
