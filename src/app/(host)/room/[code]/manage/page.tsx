import { LaunchCard } from "@/features/display/launch-card";
import { PlaybackPanel } from "@/features/playback/panel";
import { RoomSync } from "@/features/realtime/room-sync";
import { QueuePanel } from "@/features/queue/queue-panel";
import { ArrowLeft, MonitorOff, Music2, Smartphone, Users } from "lucide-react";
import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import {
  ErrorPanel,
  LoadingSkeleton,
} from "@/components/shared/state-panels";
import { StatusPill } from "@/components/shared/status-pill";
import { requireHostUser } from "@/features/auth/server";
import { CloseRoomButton } from "@/features/rooms/components/close-room-button";
import { RoomInviteCard } from "@/features/rooms/components/room-invite-card";
import { RoomSettingsForm } from "@/features/rooms/components/room-settings-form";
import { getHostRoomByCode } from "@/features/rooms/server";
import { HostMembersCard } from "@/features/singers/components/host-members-card";
import { HostSingerPanel } from "@/features/singers/components/host-singer-panel";
import { getHostRoomMembers, getRoomShell } from "@/features/singers/server";

export const metadata: Metadata = {
  title: "Manage Room",
};

interface ManageRoomPageProps {
  params: Promise<{ code: string }>;
}

async function getOrigin(): Promise<string> {
  const headerList = await headers();
  const host = headerList.get("x-forwarded-host") ?? headerList.get("host");
  const proto = headerList.get("x-forwarded-proto") ?? "http";
  return host ? `${proto}://${host}` : "http://localhost:3000";
}

async function ManageRoomContent({ params }: ManageRoomPageProps) {
  const { code } = await params;
  await requireHostUser(`/room/${code}/manage`);

  const result = await getHostRoomByCode(code);
  if (result.status === "not_found") {
    notFound();
  }
  if (result.status === "error") {
    return <ErrorPanel title="Unable to load room" message={result.message} />;
  }

  const { room } = result;
  const isClosed = room.status === "closed";
  const origin = await getOrigin();
  const joinUrl = `${origin}/join?code=${encodeURIComponent(room.code)}`;
  const [members, shell] = await Promise.all([
    getHostRoomMembers(room.id),
    getRoomShell(room.code),
  ]);
  const ownerSinger = shell.status === "ok" ? shell.data.member : null;

  const content = (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <Link
            href="/dashboard"
            className="inline-flex min-h-9 items-center gap-1.5 text-sm text-focus-ring hover:underline"
          >
            <ArrowLeft aria-hidden="true" className="size-4" />
            Back to dashboard
          </Link>
          <h1 className="mt-1 truncate font-display text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            {room.name}
          </h1>
          <p className="mt-1 font-mono text-sm tracking-widest text-muted-foreground">
            Room code: {room.code}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isClosed ? (
            <Link
              href={`/room/${encodeURIComponent(room.code)}/home`}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-surface px-3.5 text-sm font-medium text-foreground hover:bg-surface-elevated"
            >
              <Smartphone aria-hidden="true" className="size-4" />
              Singer view
            </Link>
          ) : null}
          <StatusPill
            state="idle"
            label={isClosed ? "Closed (read-only)" : `Active · ${room.playback_phase}`}
          />
        </div>
      </div>

      {!isClosed && <div className="grid items-start gap-6 lg:grid-cols-2">
        <LaunchCard url={origin + "/room/" + room.code + "/display"} />
        <PlaybackPanel room={room.id} manage />
      </div>}

      {isClosed ? (
        <div
          role="status"
          className="rounded-xl border border-border bg-surface p-4 text-sm text-muted-foreground"
        >
          This session has been permanently closed. Settings and room records
          are read-only and cannot be reopened.
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        {!isClosed ? (
          <RoomInviteCard code={room.code} joinUrl={joinUrl} />
        ) : null}

        <RoomSettingsForm
          roomId={room.id}
          roomCode={room.code}
          initialCountdownSeconds={room.countdown_seconds}
          initialScoringEnabled={room.scoring_enabled}
          initialCelebrationSoundEnabled={room.celebration_sound_enabled}
          readOnly={isClosed}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-border bg-surface p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground uppercase">
            <Users aria-hidden="true" className="size-4" />
            Active singers
          </div>
          <p className="mt-2 font-display text-2xl font-semibold text-foreground">
            {room.active_member_count}
          </p>
        </div>

        <div className="rounded-xl border border-border bg-surface p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground uppercase">
            <Music2 aria-hidden="true" className="size-4" />
            Pending queue
          </div>
          <p className="mt-2 font-display text-2xl font-semibold text-foreground">
            {room.pending_count}
          </p>
        </div>

        <div className="rounded-xl border border-border bg-surface p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground uppercase">
            <MonitorOff aria-hidden="true" className="size-4" />
            Display
          </div>
          <p className="mt-2 font-display text-lg font-medium text-foreground">
            {room.has_active_display ? "Authorized" : "Not connected"}
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <HostMembersCard
          roomId={room.id}
          roomCode={room.code}
          members={members}
          readOnly={isClosed}
        />

        <HostSingerPanel
          roomCode={room.code}
          existingMember={ownerSinger}
          readOnly={isClosed}
        />
      </div>

      {!isClosed && <QueuePanel code={room.code} />}

      {!isClosed ? (
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-destructive/30 bg-destructive/5 p-6">
          <div>
            <h2 className="font-display text-base font-semibold text-foreground">
              End session
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Rooms stay active until you close them manually (UX32). Closing
              cancels pending songs and preserves session history.
            </p>
          </div>
          <CloseRoomButton
            roomId={room.id}
            roomCode={room.code}
            roomName={room.name}
          />
        </section>
      ) : null}
    </div>
  );

  return room.status === "active" ? (
    <RoomSync key={room.id} roomId={room.id} revision={room.room_revision} controls>
      {content}
    </RoomSync>
  ) : content;
}

export default function ManageRoomPage({ params }: ManageRoomPageProps) {
  return (
    <Suspense fallback={<LoadingSkeleton lines={6} label="Loading room" />}>
      <ManageRoomContent params={params} />
    </Suspense>
  );
}
