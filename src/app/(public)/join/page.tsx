import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyPanel, LoadingSkeleton } from "@/components/shared/state-panels";
import { AuthCard } from "@/features/auth/components/auth-card";
import { JoinRoomForm } from "@/features/singers/components/join-room-form";
import { getJoinContext } from "@/features/singers/server";

export const metadata: Metadata = {
  title: "Join Room",
};

interface JoinPageProps {
  searchParams: Promise<{ code?: string; left?: string }>;
}

async function JoinContent({ searchParams }: JoinPageProps) {
  const params = await searchParams;
  const rawCode = (params.code ?? "").trim().toUpperCase();
  const leftNotice = params.left === "1";

  let roomName: string | undefined;

  if (rawCode.length === 6) {
    const context = await getJoinContext(rawCode);
    if (context.status === "ok") {
      if (context.data.room.status === "closed") {
        return (
          <EmptyPanel
            title="Room is closed"
            description={`"${context.data.room.name}" has ended and is no longer accepting singers.`}
          />
        );
      }

      if (context.data.is_removed) {
        return (
          <EmptyPanel
            title="Access revoked"
            description="You were removed from this room and cannot rejoin using this browser session."
          />
        );
      }

      if (context.data.existing_member) {
        return (
          <div className="space-y-4">
            <div className="rounded-xl border border-success/40 bg-success/10 p-4 text-sm text-foreground">
              Welcome back to{" "}
              <span className="font-semibold">{context.data.room.name}</span>.
              Your identity as{" "}
              <span className="font-semibold">
                {context.data.existing_member.display_name}
              </span>{" "}
              was restored.
            </div>
            <Link
              href={`/room/${encodeURIComponent(context.data.room.code)}/home`}
              className="inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-primary-action px-4 text-sm font-medium text-primary-foreground hover:bg-primary"
            >
              Return to room
            </Link>
          </div>
        );
      }

      roomName = context.data.room.name;
    }
  }

  return (
    <div className="space-y-4">
      {leftNotice ? (
        <div
          role="status"
          className="rounded-lg border border-border bg-background px-3.5 py-2.5 text-sm text-muted-foreground"
        >
          You left the room. Your pending reservations were cancelled. You may
          rejoin with a new session if the room is still active.
        </div>
      ) : null}
      <JoinRoomForm initialCode={rawCode} roomName={roomName} />
    </div>
  );
}

export default function JoinPage({ searchParams }: JoinPageProps) {
  return (
    <AuthCard
      title="Join a karaoke room"
      description="Enter the 6-character room code (or scan the QR), pick a unique name, and choose your color. No account needed."
      footer={
        <>
          Hosting a gathering?{" "}
          <Link href="/login" className="text-focus-ring hover:underline">
            Host sign in
          </Link>
        </>
      }
    >
      <Suspense
        fallback={<LoadingSkeleton lines={5} label="Loading join form" />}
      >
        <JoinContent searchParams={searchParams} />
      </Suspense>
    </AuthCard>
  );
}
