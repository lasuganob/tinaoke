"use client";

import { Reserve } from "@/features/queue/controls";

import { Link2, Loader2, Music2, Search } from "lucide-react";
import { useActionState, useState } from "react";
import {
  EmptyPanel,
  ErrorPanel,
  LoadingSkeleton,
} from "@/components/shared/state-panels";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatDuration } from "@/lib/youtube/url";
import { resolveYouTubeUrlAction, searchSongsAction } from "../actions";
import { INITIAL_SEARCH_ACTION_STATE } from "../types";

export interface SongSearchClientProps {
  roomCode: string;
}

/**
 * SNG-02: Explicit-submit official YouTube search and direct URL fallback.
 * - No API call per keystroke (MEDIA-001).
 * - No embedded song preview on singer devices (UX10).
 */
export function SongSearchClient({ roomCode }: SongSearchClientProps) {
  const [tab, setTab] = useState<"search" | "url">("search");
  const [searchState, searchAction, searchPending] = useActionState(
    searchSongsAction,
    INITIAL_SEARCH_ACTION_STATE,
  );
  const [urlState, urlAction, urlPending] = useActionState(
    resolveYouTubeUrlAction,
    INITIAL_SEARCH_ACTION_STATE,
  );

  const activeState = tab === "search" ? searchState : urlState;
  const activePending = tab === "search" ? searchPending : urlPending;

  return (
    <div className="space-y-5">
      <div
        role="tablist"
        aria-label="Search mode"
        className="grid grid-cols-2 gap-1 rounded-xl border border-border bg-surface p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === "search"}
          onClick={() => setTab("search")}
          className={cn(
            "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg text-sm font-medium transition-colors",
            tab === "search"
              ? "bg-primary-action text-primary-foreground"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          <Search aria-hidden="true" className="size-4" />
          Search songs
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "url"}
          onClick={() => setTab("url")}
          className={cn(
            "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg text-sm font-medium transition-colors",
            tab === "url"
              ? "bg-primary-action text-primary-foreground"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          <Link2 aria-hidden="true" className="size-4" />
          Paste URL
        </button>
      </div>

      {tab === "search" ? (
        <form
          action={searchAction}
          className="flex flex-col gap-2.5 sm:flex-row"
        >
          <input type="hidden" name="roomCode" value={roomCode} />
          <label htmlFor="song-search-input" className="sr-only">
            Song title or artist
          </label>
          <input
            id="song-search-input"
            name="query"
            type="search"
            required
            maxLength={200}
            defaultValue={searchState.query}
            disabled={searchPending}
            placeholder="Song title or artist (e.g. Bohemian Rhapsody)"
            className="min-h-11 flex-1 rounded-lg border border-input bg-background px-3.5 text-base text-foreground placeholder:text-muted-foreground outline-none focus-visible:border-focus-ring focus-visible:ring-2 focus-visible:ring-focus-ring/40 sm:text-sm"
          />
          <Button
            type="submit"
            disabled={searchPending}
            className="min-h-11 shrink-0 bg-primary-action px-5 text-sm font-medium text-primary-foreground hover:bg-primary"
          >
            {searchPending ? (
              <Loader2 aria-hidden="true" className="size-4 animate-spin" />
            ) : (
              <Search aria-hidden="true" className="size-4" />
            )}
            {searchPending ? "Searching..." : "Search"}
          </Button>
        </form>
      ) : (
        <form action={urlAction} className="flex flex-col gap-2.5 sm:flex-row">
          <input type="hidden" name="roomCode" value={roomCode} />
          <label htmlFor="youtube-url-input" className="sr-only">
            YouTube video URL
          </label>
          <input
            id="youtube-url-input"
            name="url"
            type="text"
            required
            maxLength={500}
            defaultValue={urlState.query}
            disabled={urlPending}
            placeholder="https://www.youtube.com/watch?v=... or youtu.be/..."
            className="min-h-11 flex-1 rounded-lg border border-input bg-background px-3.5 text-base text-foreground placeholder:text-muted-foreground outline-none focus-visible:border-focus-ring focus-visible:ring-2 focus-visible:ring-focus-ring/40 sm:text-sm"
          />
          <Button
            type="submit"
            disabled={urlPending}
            className="min-h-11 shrink-0 bg-primary-action px-5 text-sm font-medium text-primary-foreground hover:bg-primary"
          >
            {urlPending ? (
              <Loader2 aria-hidden="true" className="size-4 animate-spin" />
            ) : (
              <Link2 aria-hidden="true" className="size-4" />
            )}
            {urlPending ? "Looking up..." : "Look up"}
          </Button>
        </form>
      )}

      <p className="text-xs text-muted-foreground">
        Press Search to submit (no automatic lookup while typing). No audio
        previews play on your phone.
      </p>

      {activePending ? (
        <div className="rounded-2xl border border-border bg-surface p-5">
          <LoadingSkeleton lines={5} label="Searching YouTube" />
        </div>
      ) : activeState.status === "error" ? (
        <div className="space-y-3">
          <ErrorPanel
            title={
              activeState.errorCode === "QUOTA_EXHAUSTED"
                ? "Search quota reached"
                : activeState.errorCode === "RATE_LIMITED"
                  ? "Slow down for a moment"
                  : activeState.errorCode === "MEDIA_UNAVAILABLE"
                    ? "Video unavailable"
                    : "Search error"
            }
            message={
              activeState.message ?? "Unable to complete search. Try again."
            }
          />
          {activeState.errorCode === "QUOTA_EXHAUSTED" && tab === "search" ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => setTab("url")}
              className="min-h-11"
            >
              Switch to Paste URL
            </Button>
          ) : null}
        </div>
      ) : activeState.status === "results" ? (
        activeState.results.length === 0 ? (
          <EmptyPanel
            icon={<Music2 className="size-5" />}
            title="No matching Tinaoke videos"
            description="Try a different song title or paste a direct YouTube URL."
          />
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>
                {activeState.results.length} result
                {activeState.results.length === 1 ? "" : "s"}
                {activeState.fromCache ? " (cached)" : ""}
              </span>
            </div>
            <ul className="space-y-3">
              {activeState.results.map((video) => {
                const durationLabel = formatDuration(video.durationSeconds);
                return (
                  <li
                    key={video.videoId}
                    className="flex flex-wrap gap-3.5 rounded-xl border border-border bg-surface p-3"
                  >
                    <div className="relative h-20 w-32 shrink-0 overflow-hidden rounded-lg bg-surface-elevated">
                      {video.thumbnailUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={video.thumbnailUrl}
                          alt={video.title}
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                          <Music2 aria-hidden="true" className="size-6" />
                        </div>
                      )}
                      {durationLabel ? (
                        <span className="absolute right-1 bottom-1 rounded bg-black/80 px-1.5 py-0.5 font-mono text-[11px] font-medium text-white">
                          {durationLabel}
                        </span>
                      ) : null}
                    </div>

                    <div className="flex min-w-0 flex-1 flex-col justify-between gap-1">
                      <div>
                        <p className="line-clamp-2 text-sm font-medium leading-snug text-foreground">
                          {video.title}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-muted-foreground">
                          {video.channelTitle}
                        </p>
                      </div>
                      <p className="font-mono text-[11px] text-muted-foreground">
                        ID: {video.videoId}
                      </p>
                    </div>
                    <div className="w-full"><Reserve code={roomCode} video={video.videoId} /></div>
                  </li>
                );
              })}
            </ul>
          </div>
        )
      ) : (
        <EmptyPanel
          icon={<Search className="size-5" />}
          title="Find a Tinaoke song"
          description="Search by song title or artist using the official YouTube catalog, or paste a YouTube video link."
        />
      )}
    </div>
  );
}
