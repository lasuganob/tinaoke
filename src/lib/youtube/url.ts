const YOUTUBE_VIDEO_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;

const ALLOWED_YOUTUBE_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "music.youtube.com",
  "www.youtube-nocookie.com",
]);

const ALLOWED_SHORT_HOSTS = new Set(["youtu.be"]);

/**
 * Strict, SSRF-safe YouTube video ID parser (docs/integrations/youtube.md, MEDIA-004).
 * Accepts HTTPS known YouTube URLs only (no userinfo, no unexpected ports).
 * Never fetches the supplied URL.
 */
export function parseYouTubeVideoId(rawInput: string): string | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  // Also allow pasting an exact 11-character video ID directly.
  if (YOUTUBE_VIDEO_ID_REGEX.test(trimmed)) {
    return trimmed;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== "https:") return null;
  if (parsed.username || parsed.password) return null;
  if (parsed.port && parsed.port !== "443") return null;

  const host = parsed.hostname.toLowerCase();

  if (ALLOWED_SHORT_HOSTS.has(host)) {
    const seg = parsed.pathname.split("/").filter(Boolean)[0] ?? "";
    return YOUTUBE_VIDEO_ID_REGEX.test(seg) ? seg : null;
  }

  if (ALLOWED_YOUTUBE_HOSTS.has(host)) {
    if (parsed.pathname === "/watch") {
      const id = parsed.searchParams.get("v") ?? "";
      return YOUTUBE_VIDEO_ID_REGEX.test(id) ? id : null;
    }

    const parts = parsed.pathname.split("/").filter(Boolean);
    if (
      parts.length >= 2 &&
      (parts[0] === "embed" || parts[0] === "shorts" || parts[0] === "live")
    ) {
      const id = parts[1] ?? "";
      return YOUTUBE_VIDEO_ID_REGEX.test(id) ? id : null;
    }
  }

  return null;
}

/**
 * Parses an ISO-8601 duration string from YouTube Data API (e.g. "PT4M13S")
 * into whole seconds, or null if missing/unparseable.
 */
export function parseIsoDurationSeconds(iso: string | undefined): number | null {
  if (!iso) return null;
  const match = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(iso);
  if (!match) return null;
  const hours = Number(match[1] ?? 0);
  const minutes = Number(match[2] ?? 0);
  const seconds = Number(match[3] ?? 0);
  const total = hours * 3600 + minutes * 60 + seconds;
  return Number.isFinite(total) && total >= 0 ? total : null;
}

export function formatDuration(seconds: number | null): string | null {
  if (seconds === null || !Number.isFinite(seconds) || seconds < 0) {
    return null;
  }
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (h > 0) {
    return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  return `${m}:${String(s).padStart(2, "0")}`;
}
