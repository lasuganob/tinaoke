"use client";

import { MonitorPlay } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";

export function LaunchCard({ url }: { url: string }) {
  const [note, setNote] = useState("");
  return <section className="space-y-3 rounded-xl border border-border bg-surface p-4">
    <h2 className="flex items-center gap-2 font-display text-xl font-semibold">
      <MonitorPlay aria-hidden="true" /> TV browser
    </h2>
    <p className="text-sm">Open this link on the TV, then approve its request here.</p>
    <input aria-label="TV link" readOnly value={url} onFocus={e => e.target.select()}
      className="w-full rounded-lg bg-background p-3 font-mono text-sm" />
    <div className="flex flex-wrap gap-2">
      <Button onClick={async () => {
        try {
          await navigator.clipboard.writeText(url);
          setNote("TV link copied.");
        } catch { setNote("Select the link above to copy it."); }
      }}>Copy TV link</Button>
      <Button variant="outline" onClick={() => window.open(url, "_blank", "noopener")}>Open here</Button>
    </div>
    <p role="status" className="text-sm text-muted-foreground">
      {note || (url.startsWith("https://") ? "Only approve requests you recognize." : "Use HTTPS for TV access.")}
    </p>
  </section>;
}
