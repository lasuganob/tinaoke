import { Suspense } from "react";
import { LoadingSkeleton } from "@/components/shared/state-panels";
import { QueuePanel } from "@/features/queue/queue-panel";

export const metadata = { title: "Queue" };

export default async function SingerQueuePage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <Suspense fallback={<LoadingSkeleton lines={3} label="Loading queue" />}>
    <QueuePanel code={code} />
  </Suspense>;
}
