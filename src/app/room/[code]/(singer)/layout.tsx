import { PlaybackPanel } from "@/features/playback/panel";
import { RoomSync } from "@/features/realtime/room-sync";
import { Shield } from "lucide-react";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { SingerBadge } from "@/components/shared/singer-badge";
import { EmptyPanel, LoadingSkeleton } from "@/components/shared/state-panels";
import { StatusPill } from "@/components/shared/status-pill";
import { SingerNav } from "@/features/singers/components/singer-nav";
import { getRoomShell } from "@/features/singers/server";

interface SingerRoomLayoutProps {
  children: ReactNode;
  params: Promise<{ code: string }>;
}

async function SingerRoomShellContent({
  children,
  params,
}: SingerRoomLayoutProps) {
  const { code } = await params;
  const result = await getRoomShell(code);

  if (result.status === "error") {
    return (
      <main className="mx-auto flex min-h-svh max-w-md items-center px-4 py-12">
        <EmptyPanel title="Unable to load room" description={result.message} />
      </main>
    );
  }

  if (result.status === "denied") {
    const isAuth = result.reason === "AUTH_REQUIRED";
    const isClosed = result.reason === "ROOM_CLOSED";
    const isRemoved = result.reason === "MEMBERSHIP_REVOKED";
    return (
      <main className="mx-auto flex min-h-svh max-w-md items-center px-4 py-12">
        <EmptyPanel
          title={
            isClosed
              ? "Session ended"
              : isRemoved
                ? "Removed from room"
                : "Join required"
          }
          description={
            isClosed
              ? "This room has been permanently closed."
              : isRemoved
                ? "Your access to this room was removed by the host."
                : "Join with the room code and pick your singer name and color to enter."
          }
          action={
            !isClosed && !isRemoved ? (
              <Link
                href={`/join?code=${encodeURIComponent(code.toUpperCase())}`}
                className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary-action px-5 text-sm font-medium text-primary-foreground hover:bg-primary"
              >
                {isAuth ? "Join room" : "Go to join page"}
              </Link>
            ) : (
              <Link
                href="/"
                className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border bg-background px-5 text-sm font-medium text-foreground hover:bg-surface-elevated"
              >
                Back home
              </Link>
            )
          }
        />
      </main>
    );
  }

  const { room, is_owner: isOwner, member } = result.data;

  const content = (
    <div className="min-h-svh bg-background pb-24 text-foreground">
      <header className="sticky top-0 z-40 border-b border-border bg-surface/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0">
            <p className="truncate font-display text-base font-semibold text-foreground">
              {room.name}
            </p>
            <p className="font-mono text-xs tracking-widest text-muted-foreground">
              {room.code}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {member ? (
              <SingerBadge
                name={member.display_name}
                color={member.color_key}
                className="hidden sm:inline-flex"
              />
            ) : null}
            {isOwner ? (
              <Link
                href={`/room/${encodeURIComponent(room.code)}/manage`}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-surface-elevated"
              >
                <Shield aria-hidden="true" className="size-3.5 text-primary" />
                Manage
              </Link>
            ) : (
              <StatusPill
                state="idle"
                label={room.status === "active" ? "Joined" : "Closed"}
              />
            )}
          </div>
        </div>
      </header>

      {room.status === "active" && <PlaybackPanel room={room.id} />}
      <main className="mx-auto w-full max-w-2xl px-4 py-6">{children}</main>

      <SingerNav roomCode={room.code} />
    </div>
  );

  return room.status === "active" ? (
    <RoomSync key={room.id} roomId={room.id} revision={room.room_revision}>
      {content}
    </RoomSync>
  ) : content;
}

export default function SingerRoomLayout({
  children,
  params,
}: SingerRoomLayoutProps) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-2xl px-4 py-12">
          <LoadingSkeleton lines={4} label="Loading room" />
        </div>
      }
    >
      <SingerRoomShellContent params={params}>{children}</SingerRoomShellContent>
    </Suspense>
  );
}
