import { Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { SingerBadge } from "@/components/shared/singer-badge";
import { EmptyPanel, LoadingSkeleton } from "@/components/shared/state-panels";
import { StatusPill } from "@/components/shared/status-pill";
import { HostSingerPanel } from "@/features/singers/components/host-singer-panel";
import { LeaveRoomButton } from "@/features/singers/components/leave-room-button";
import { getRoomShell } from "@/features/singers/server";

export const metadata: Metadata = {
  title: "Room Home",
};

async function SingerHomeContent({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const result = await getRoomShell(code);
  if (result.status !== "ok") {
    return null;
  }

  const { room, is_owner: isOwner, member } = result.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold text-foreground">
            Welcome{member ? `, ${member.display_name}` : ""}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Room code <span className="font-mono">{room.code}</span>
          </p>
        </div>
        <StatusPill state="idle" label={room.playback_phase} />
      </div>

      {member ? (
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-surface p-5">
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-muted-foreground uppercase">
              Your locked identity
            </p>
            <SingerBadge
              name={member.display_name}
              color={member.color_key}
              showInitial
            />
          </div>
          {room.status === "active" ? (
            <LeaveRoomButton
              roomId={room.id}
              roomCode={room.code}
              isOwner={isOwner}
            />
          ) : null}
        </section>
      ) : isOwner ? (
        <HostSingerPanel
          roomCode={room.code}
          existingMember={null}
          readOnly={room.status !== "active"}
        />
      ) : null}

      <EmptyPanel
        title="Ready to sing?"
        description="Search for a song or paste a YouTube link to reserve your turn."
        action={
          <Link
            href={`/room/${encodeURIComponent(room.code)}/search`}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary-action px-5 text-sm font-medium text-primary-foreground hover:bg-primary"
          >
            <Search aria-hidden="true" className="size-4" />
            Find a song
          </Link>
        }
      />
    </div>
  );
}

export default function SingerHomePage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  return (
    <Suspense fallback={<LoadingSkeleton lines={4} label="Loading home" />}>
      <SingerHomeContent params={params} />
    </Suspense>
  );
}
