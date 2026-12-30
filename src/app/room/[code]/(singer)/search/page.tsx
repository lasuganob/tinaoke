import type { Metadata } from "next";
import { Suspense } from "react";
import { LoadingSkeleton } from "@/components/shared/state-panels";
import { SongSearchClient } from "@/features/search/components/song-search-client";

export const metadata: Metadata = {
  title: "Search Songs",
};

async function SearchContent({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  return <SongSearchClient roomCode={code.toUpperCase()} />;
}

export default function SingerSearchPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-2xl font-semibold text-foreground">
          Search
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Official YouTube catalog search with URL fallback.
        </p>
      </div>
      <Suspense fallback={<LoadingSkeleton lines={4} label="Loading search" />}>
        <SearchContent params={params} />
      </Suspense>
    </div>
  );
}
