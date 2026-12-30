import { HistoryLoadError } from "@/features/history/load-error";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyPanel, LoadingSkeleton } from "@/components/shared/state-panels";
import { requireHostUser } from "@/features/auth/server";
import { historyDate, listSessions } from "@/features/history/server";

export const metadata = { title: "Session history" };

async function Sessions() {
  await requireHostUser("/history");
  const rooms = await listSessions();
  if (!rooms) return <HistoryLoadError />;
  if (!rooms.length) return <EmptyPanel title="No closed sessions yet" description="Your rooms will appear here after you end them." />;
  return (
    <ul className="space-y-3">
      {rooms.map(room => (
        <li key={room.id}>
          <Link href={`/history/${room.id}`} prefetch={false}
            className="block rounded-xl border border-border bg-surface p-4 hover:border-primary">
            <span className="font-display text-lg font-semibold wrap-anywhere">{room.name}</span>
            <span className="block text-sm text-muted-foreground">
              {room.code} · Closed {historyDate(room.closed_at)}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default function HistoryPage() {
  return (
    <div className="space-y-5">
      <Link href="/dashboard" className="text-primary hover:underline">Back to dashboard</Link>
      <h1 className="font-display text-2xl font-semibold">Session history</h1>
      <Suspense fallback={<LoadingSkeleton lines={5} label="Loading sessions" />}>
        <Sessions />
      </Suspense>
    </div>
  );
}
