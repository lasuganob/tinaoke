"use client";

import { useRouter } from "next/navigation";
import { ErrorPanel } from "@/components/shared/state-panels";

export function HistoryLoadError() {
  const router = useRouter();
  return (
    <ErrorPanel
      title="Could not load history"
      message="Check your connection and try again."
      onRetry={() => router.refresh()}
    />
  );
}
