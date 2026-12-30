"use client";

import { useState } from "react";
import { MonitorPlay } from "lucide-react";
import { Button } from "@/components/ui/button";
import { issueDisplay } from "./launch";

export function LaunchCard({ room, code }: { room: string; code: string }) {
  const [busy, setBusy] = useState(false);
  const [link, setLink] = useState("");
  const [note, setNote] = useState("");
  async function generate() {
    if (location.protocol !== "https:") {
      setNote("Open host management over HTTPS using an address the TV can reach.");
      return;
    }
    setBusy(true);
    setLink("");
    try {
      const token = await issueDisplay(room);
      if (!token) throw new Error();
      setLink(location.origin + "/room/" + code + "/display#" + token);
      setNote("Open once on the TV within five minutes. Keep this link private.");
    } catch {
      setNote("Cannot issue a link. Check host access and server configuration.");
    } finally {
      setBusy(false);
    }
  }
  return <section className="space-y-3 rounded-xl border border-border bg-surface p-4">
    <h2 className="flex items-center gap-2 font-display text-xl font-semibold">
      <MonitorPlay aria-hidden="true" /> TV browser
    </h2>
    <Button disabled={busy} onClick={generate}>{busy ? "Creating…" : "Create private TV link"}</Button>
    {link && <div className="flex flex-wrap gap-2">
      <Button variant="outline" onClick={async () => {
        try {
          await navigator.clipboard.writeText(link);
          setNote("Copied. Send privately to the TV within five minutes.");
        } catch { setNote("Clipboard unavailable. Select the link below to copy."); }
      }}>Copy TV link</Button>
      <Button variant="outline" onClick={() => window.open(link, "_blank", "noopener")}>Open here</Button>
      <Button variant="outline" onClick={() => { setLink(""); setNote("Hidden. The link remains valid until used or expired."); }}>Hide</Button>
      <input aria-label="Private TV link" readOnly value={link} onFocus={e => e.target.select()}
        className="w-full rounded-lg bg-background p-3 font-mono text-sm" />
    </div>}
    <p role="status" className="text-sm text-muted-foreground">{note || "Use a private link for the display. Guests join with the room QR."}</p>
  </section>;
}
