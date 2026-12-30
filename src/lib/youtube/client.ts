import "server-only";

import { getYouTubeApiKey } from "@/lib/env/youtube";
import { parseIsoDurationSeconds } from "./url";

export interface YouTubeVideoItem {
  videoId: string;
  title: string;
  channelTitle: string;
  thumbnailUrl: string | null;
  durationSeconds: number | null;
  availability: "available" | "unavailable";
}

export type YouTubeApiResult<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      code:
        | "NOT_CONFIGURED"
        | "QUOTA_EXHAUSTED"
        | "MEDIA_UNAVAILABLE"
        | "PROVIDER_ERROR";
      message: string;
    };

interface SearchListResponse {
  items?: Array<{
    id?: { videoId?: string };
    snippet?: {
      title?: string;
      channelTitle?: string;
      thumbnails?: {
        medium?: { url?: string };
        default?: { url?: string };
        high?: { url?: string };
      };
    };
  }>;
  error?: {
    errors?: Array<{ reason?: string }>;
  };
}

interface VideosListResponse {
  items?: Array<{
    id?: string;
    snippet?: {
      title?: string;
      channelTitle?: string;
      thumbnails?: {
        medium?: { url?: string };
        default?: { url?: string };
        high?: { url?: string };
      };
    };
    contentDetails?: { duration?: string };
    status?: {
      embeddable?: boolean;
      privacyStatus?: string;
      uploadStatus?: string;
    };
  }>;
  error?: {
    errors?: Array<{ reason?: string }>;
  };
}

const YOUTUBE_API_BASE = "https://www.googleapis.com/youtube/v3";

function isQuotaError(status: number, reasons: string[]): boolean {
  if (status === 403 || status === 429) {
    return reasons.some((r) =>
      r === "quotaExceeded" ||
      r === "dailyLimitExceeded" ||
      r === "rateLimitExceeded" ||
      r === "userRateLimitExceeded",
    );
  }
  return false;
}

function pickThumbnail(thumbnails?: {
  medium?: { url?: string };
  default?: { url?: string };
  high?: { url?: string };
}): string | null {
  return (
    thumbnails?.medium?.url ??
    thumbnails?.high?.url ??
    thumbnails?.default?.url ??
    null
  );
}

/**
 * Fetches official metadata for exact video IDs via YouTube Data API v3.
 * Never logs or exposes the API key.
 */
export async function fetchYouTubeVideosByIds(
  videoIds: string[],
): Promise<YouTubeApiResult<YouTubeVideoItem[]>> {
  const env = getYouTubeApiKey();
  if (!env.configured) {
    return {
      ok: false,
      code: "NOT_CONFIGURED",
      message: "YouTube search is not configured on the server.",
    };
  }

  const uniqueIds = Array.from(new Set(videoIds)).slice(0, 25);
  if (uniqueIds.length === 0) {
    return { ok: true, data: [] };
  }

  const url = new URL(`${YOUTUBE_API_BASE}/videos`);
  url.searchParams.set("part", "snippet,contentDetails,status");
  url.searchParams.set("id", uniqueIds.join(","));
  url.searchParams.set("key", env.apiKey);

  try {
    const response = await fetch(url, {
      method: "GET",
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });

    const json = (await response.json().catch(() => null)) as VideosListResponse | null;
    if (!response.ok) {
      const reasons = (json?.error?.errors ?? [])
        .map((e) => e.reason ?? "")
        .filter(Boolean);
      if (isQuotaError(response.status, reasons)) {
        return {
          ok: false,
          code: "QUOTA_EXHAUSTED",
          message:
            "YouTube API quota has been reached. Please try again later.",
        };
      }
      return {
        ok: false,
        code: "PROVIDER_ERROR",
        message: "Unable to reach YouTube right now. Please try again.",
      };
    }

    const items: YouTubeVideoItem[] = [];
    for (const item of json?.items ?? []) {
      const videoId = item.id;
      if (!videoId) continue;
      const embeddable = item.status?.embeddable !== false;
      const isPublic =
        item.status?.privacyStatus === undefined ||
        item.status.privacyStatus === "public" ||
        item.status.privacyStatus === "unlisted";
      items.push({
        videoId,
        title: item.snippet?.title ?? "Untitled video",
        channelTitle: item.snippet?.channelTitle ?? "Unknown channel",
        thumbnailUrl: pickThumbnail(item.snippet?.thumbnails),
        durationSeconds: parseIsoDurationSeconds(item.contentDetails?.duration),
        availability: embeddable && isPublic ? "available" : "unavailable",
      });
    }

    return { ok: true, data: items };
  } catch {
    return {
      ok: false,
      code: "PROVIDER_ERROR",
      message: "Unable to reach YouTube right now. Please try again.",
    };
  }
}

/**
 * Official YouTube Data API v3 explicit search (MEDIA-002).
 * Transparently appends "Tinaoke" when missing and filters type=video,
 * videoEmbeddable=true (embeddability filter does not guarantee playback).
 */
export async function searchYouTubeTinaoke(
  rawQuery: string,
): Promise<YouTubeApiResult<YouTubeVideoItem[]>> {
  const env = getYouTubeApiKey();
  if (!env.configured) {
    return {
      ok: false,
      code: "NOT_CONFIGURED",
      message: "YouTube search is not configured on the server.",
    };
  }

  const lower = rawQuery.toLowerCase();
  const effectiveQuery = lower.includes("Tinaoke")
    ? rawQuery
    : `${rawQuery} Tinaoke`;

  const url = new URL(`${YOUTUBE_API_BASE}/search`);
  url.searchParams.set("part", "snippet");
  url.searchParams.set("type", "video");
  url.searchParams.set("videoEmbeddable", "true");
  url.searchParams.set("maxResults", "12");
  url.searchParams.set("q", effectiveQuery);
  url.searchParams.set("key", env.apiKey);

  try {
    const response = await fetch(url, {
      method: "GET",
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });

    const json = (await response.json().catch(() => null)) as SearchListResponse | null;
    if (!response.ok) {
      const reasons = (json?.error?.errors ?? [])
        .map((e) => e.reason ?? "")
        .filter(Boolean);
      if (isQuotaError(response.status, reasons)) {
        return {
          ok: false,
          code: "QUOTA_EXHAUSTED",
          message:
            "Search quota has been reached. Try again later or paste a YouTube URL.",
        };
      }
      return {
        ok: false,
        code: "PROVIDER_ERROR",
        message: "YouTube search failed. Please try again.",
      };
    }

    const ids = (json?.items ?? [])
      .map((item) => item.id?.videoId)
      .filter((id): id is string => Boolean(id));

    if (ids.length === 0) {
      return { ok: true, data: [] };
    }

    // Fetch exact duration & embeddability metadata in a single batch call.
    const metaResult = await fetchYouTubeVideosByIds(ids);
    if (!metaResult.ok) {
      // Fallback to search snippets if duration metadata fails (unless quota exhausted).
      if (metaResult.code === "QUOTA_EXHAUSTED") {
        return metaResult;
      }
      return {
        ok: true,
        data: (json?.items ?? [])
          .filter((item): item is { id: { videoId: string }; snippet?: NonNullable<typeof item.snippet> } =>
            Boolean(item.id?.videoId),
          )
          .map((item) => ({
            videoId: item.id.videoId,
            title: item.snippet?.title ?? "Untitled video",
            channelTitle: item.snippet?.channelTitle ?? "Unknown channel",
            thumbnailUrl: pickThumbnail(item.snippet?.thumbnails),
            durationSeconds: null,
            availability: "available" as const,
          })),
      };
    }

    const byId = new Map(metaResult.data.map((v) => [v.videoId, v]));
    const ordered: YouTubeVideoItem[] = [];
    for (const id of ids) {
      const item = byId.get(id);
      if (item && item.availability === "available") {
        ordered.push(item);
      }
    }

    return { ok: true, data: ordered };
  } catch {
    return {
      ok: false,
      code: "PROVIDER_ERROR",
      message: "YouTube search failed. Please try again.",
    };
  }
}
