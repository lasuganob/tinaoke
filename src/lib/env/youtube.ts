import "server-only";

export type YouTubeEnvResult =
  | { configured: true; apiKey: string }
  | { configured: false; reason: string };

/**
 * Server-only getter for YOUTUBE_API_KEY.
 * Never expose this value to client components, logs, or NEXT_PUBLIC_ vars.
 */
export function getYouTubeApiKey(): YouTubeEnvResult {
  const apiKey = process.env.YOUTUBE_API_KEY?.trim();
  if (!apiKey) {
    return {
      configured: false,
      reason: "YOUTUBE_API_KEY is not configured on the server.",
    };
  }
  return { configured: true, apiKey };
}
