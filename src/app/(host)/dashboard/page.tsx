import { ArrowRight, History, Radio, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import {
  EmptyPanel,
  ErrorPanel,
  LoadingSkeleton,
} from "@/components/shared/state-panels";
import { StatusPill } from "@/components/shared/status-pill";
import { requireHostUser } from "@/features/auth/server";
import { CreateRoomPanel } from "@/features/rooms/components/create-room-panel";
import { getHostDashboard } from "@/features/rooms/server";

export const metadata: Metadata = {
  title: "Host Dashboard",
};

function formatUtcDate(iso: string | null): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

async function DashboardContent() {
  const host = await requireHostUser("/dashboard");
  const result = await getHostDashboard();

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            Host dashboard
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Signed in as {host.email}
          </p>
        </div>
        <StatusPill
          state={host.emailVerified ? "connected" : "reconnecting"}
          label={
            host.emailVerified
              ? "Email verified"
              : "Email verification pending"
          }
        />
      </div>

      {result.status === "error" ? (
        <ErrorPanel title="Unable to load rooms" message={result.message} />
      ) : (
        <>
          {result.data.active_room ? (
            <section className="rounded-2xl border border-primary/40 bg-surface p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <Radio aria-hidden="true" className="size-4 text-success" />
                    <span className="text-xs font-medium tracking-wide text-success uppercase">
                      Active room
                    </span>
                  </div>
                  <h2 className="mt-1.5 font-display text-2xl font-semibold text-foreground">
                    {result.data.active_room.name}
                  </h2>
                  <p className="mt-1 font-mono text-sm tracking-widest text-muted-foreground">
                    Code: {result.data.active_room.code}
                  </p>
                </div>

                <Link
                  href={`/room/${result.data.active_room.code}/manage`}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary-action px-5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary"
                >
                  Resume session
                  <ArrowRight aria-hidden="true" className="size-4" />
                </Link>
              </div>

              <div className="mt-5 flex flex-wrap gap-4 border-t border-border pt-4 text-sm text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <Users aria-hidden="true" className="size-4" />
                  {result.data.active_room.active_member_count} singer
                  {result.data.active_room.active_member_count === 1 ? "" : "s"}
                </span>
                <span>
                  {result.data.active_room.pending_count} pending song
                  {result.data.active_room.pending_count === 1 ? "" : "s"}
                </span>
                <span>
                  Countdown: {result.data.active_room.countdown_seconds}s
                </span>
              </div>

              <p className="mt-3 text-xs text-muted-foreground">
                Only one active room is allowed per host (UX31). End this
                session from room management before creating another.
              </p>
            </section>
          ) : (
            <CreateRoomPanel
              disabled={!host.emailVerified}
              disabledReason={
                !host.emailVerified
                  ? "Verify your email address using the link in your inbox before creating a room (required by policy P13)."
                  : undefined
              }
            />
          )}

          <section className="space-y-4">
            <div className="flex items-center gap-2">
              <History aria-hidden="true" className="size-5 text-primary" />
              <h2 className="font-display text-lg font-semibold text-foreground">
                <Link className="hover:underline" href="/history">Closed sessions · View all</Link>
              </h2>
            </div>

            {result.data.closed_rooms.length === 0 ? (
              <EmptyPanel
                title="No closed sessions yet"
                description="Ended rooms appear here as read-only history."
              />
            ) : (
              <ul className="space-y-3">
                {result.data.closed_rooms.map((room) => (
                  <li
                    key={room.id}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-surface p-4"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-display text-base font-medium text-foreground">
                        <Link className="hover:underline" href={`/history/${room.id}`}>{room.name}</Link>
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        Code {room.code} · Closed {formatUtcDate(room.closed_at)}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                      <span>{room.completed_count} completed</span>
                      <span>{room.cancelled_count} cancelled</span>
                      <StatusPill state="idle" label="Closed" />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<LoadingSkeleton lines={5} label="Loading dashboard" />}>
      <DashboardContent />
    </Suspense>
  );
}
