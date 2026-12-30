import { HistoryLoadError } from "@/features/history/load-error";
import Link from "next/link";
import { Suspense } from "react";
import { SingerBadge } from "@/components/shared/singer-badge";
import { EmptyPanel, LoadingSkeleton } from "@/components/shared/state-panels";
import { requireHostUser } from "@/features/auth/server";
import { getSession, historyDate } from "@/features/history/server";

export const metadata = { title: "Closed session" };
type Props = { params: Promise<{ id: string }> };

async function Session({ params }: Props) {
  const { id } = await params;
  await requireHostUser("/history");
  const room = await getSession(id);
  if (room === undefined) return <HistoryLoadError />;
  if (!room) return <EmptyPanel title="Session unavailable" description="Only the owner can view a closed session." />;
  return (
    <>
      <header>
        <h1 className="font-display text-2xl font-semibold wrap-anywhere">{room.name}</h1>
        <p className="text-sm text-muted-foreground">{room.code} · Closed {historyDate(room.closed_at)}</p>
      </header>
      {!room.songs.length ? (
        <EmptyPanel title="No songs reserved" description="This session ended without any reservations." />
      ) : (
        <ol aria-label="Songs in reservation order" className="space-y-3">
          {room.songs.map(song => (
            <li key={song.id} className="space-y-2 rounded-xl border border-border bg-surface p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <SingerBadge name={song.singer} color={song.color} showInitial />
                <span className="rounded-full bg-muted px-3 py-1 text-sm capitalize">{song.status}</span>
              </div>
              <h2 className="font-display font-semibold wrap-anywhere">{song.title || "Song details unavailable"}</h2>
              {song.channel && <p className="text-sm wrap-anywhere">{song.channel}</p>}
              <p className="text-xs text-muted-foreground">Reserved {historyDate(song.reserved_at)}</p>
              {song.score !== null && <p className="font-medium text-primary">Entertainment score · {song.score}</p>}
            </li>
          ))}
        </ol>
      )}
    </>
  );
}

export default function SessionPage(props: Props) {
  return (
    <div className="space-y-5">
      <Link href="/history" className="text-primary hover:underline">Back to history</Link>
      <Suspense fallback={<LoadingSkeleton lines={5} label="Loading session" />}>
        <Session {...props} />
      </Suspense>
    </div>
  );
}
