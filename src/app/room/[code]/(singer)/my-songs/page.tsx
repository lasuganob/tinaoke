import { MyScores } from "@/features/scoring/my-scores";
import { QueuePanel } from "@/features/queue/queue-panel";
import type { Metadata } from "next";
import { Suspense } from "react";
import { LoadingSkeleton } from "@/components/shared/state-panels";
import { HostSingerPanel } from "@/features/singers/components/host-singer-panel";
import { getRoomShell } from "@/features/singers/server";

export const metadata: Metadata = {
  title: "My Songs",
};

async function MySongsContent({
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

  if (!member && isOwner) {
    return <HostSingerPanel roomCode={room.code} existingMember={null} readOnly={room.status !== "active"} />;
  }

  return <div className="space-y-6">
    <QueuePanel code={room.code} mine />
    {room.status === "active" && member && <MyScores room={room.id} />}
  </div>;
}

export default function MySongsPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  return (
    <Suspense fallback={<LoadingSkeleton lines={3} label="Loading my songs" />}>
      <MySongsContent params={params} />
    </Suspense>
  );
}
