import type { YouTubeVideoItem } from "@/lib/youtube/client";

export type SearchErrorCode =
  | "INVALID_INPUT"
  | "AUTH_REQUIRED"
  | "FORBIDDEN"
  | "RATE_LIMITED"
  | "QUOTA_EXHAUSTED"
  | "MEDIA_UNAVAILABLE"
  | "PROVIDER_ERROR";

export interface SearchActionState {
  status: "idle" | "results" | "error";
  mode?: "search" | "url";
  query?: string;
  results: YouTubeVideoItem[];
  fromCache?: boolean;
  errorCode?: SearchErrorCode;
  message?: string;
  retryAfterSeconds?: number;
}

export const INITIAL_SEARCH_ACTION_STATE: SearchActionState = {
  status: "idle",
  results: [],
};
