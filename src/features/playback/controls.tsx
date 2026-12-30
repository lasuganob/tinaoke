"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { submitControl } from "./actions";
import type { Command, PlaybackView } from "./contracts";

const prompts: Partial<Record<Command["action"], string>> = {
  STOP_MINE: "Stop your song and advance to the next singer?",
  SKIP: "Skip this song and advance to the next singer?",
  TRANSFER: "Transfer control to this display? The old display will lose access and an unfinished song will require recovery.",
  RESTART: "Restart this song from the beginning?",
};

export function PlaybackControls({ room, view, manage }: {
  room: string;
  view: PlaybackView;
  manage: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [retry, setRetry] = useState<Command>();
  const { context, ready, started } = view;
  const { phase, attempt, command } = context;
  const unfinished = !!attempt && phase !== "SCORING";
  const available = ready && !command;

  async function send(input: Command) {
    setBusy(true);
    setRetry(undefined);
    try {
      const result = await submitControl(input);
      setMessage("error" in result ? result.error : "Request accepted.");
    } catch {
      setMessage("Could not confirm the request. Check your connection.");
      setRetry(input);
    } finally {
      setBusy(false);
      router.refresh();
    }
  }

  function button(action: Command["action"], label: string, enabled = true, claim?: string) {
    return <Button type="button" className="min-h-11" variant={action === "START" ? "default" : "outline"}
      disabled={busy || !enabled}
      onClick={() => {
        const prompt = action === "STOP"
          ? unfinished
            ? "Stop playback? The unfinished song returns to the front. Start it again from the beginning when ready."
            : "Stop playback? Completed songs and scores will be kept."
          : prompts[action];
        if (prompt && !window.confirm(prompt)) return;
        void send({ room, action, context, request: crypto.randomUUID(), claim });
      }}>{label}</Button>;
  }

  return <section aria-label="Playback" className="mx-auto w-full max-w-2xl space-y-3 rounded-xl border border-border bg-surface p-4">
    {manage && <>
      <h2 className="font-display text-xl font-semibold">Playback</h2>
      {view.title && <p className="wrap-anywhere">{view.title}</p>}
      <p className="text-sm text-muted-foreground" role="status">
        {phase} · {ready ? "Display ready" : "Waiting for a ready display"}
        {command && " · Waiting for player confirmation"}
      </p>
      {phase === "ERROR" && <p>Video unavailable. {2 - view.retries} retries left. Skip to move on.</p>}
      {phase === "BLOCKED" && <p>Activate playback on the display.</p>}
      {phase === "RECOVERY" && <p>
        {view.reason === "FAILURE_HOLD" ? "Three songs failed. Check the display. " : ""}
        {unfinished ? "Restart or skip the interrupted song." : "Playback is on hold."}
      </p>}
      <div className="flex flex-wrap gap-2">
        {phase === "IDLE" && button("START", "Start", available && view.hasQueue)}
        {["PLAYING", "BUFFERING"].includes(phase) && button("PAUSE", "Pause", available && started)}
        {phase === "PAUSED" && button("RESUME", "Resume", available)}
        {phase === "ERROR" && button("RETRY", "Retry song", available && view.retries < 2)}
        {unfinished && ["PLAYING", "PAUSED", "BUFFERING", "BLOCKED", "LOADING", "RECOVERY"].includes(phase)
          && button("RESTART", "Restart", available)}
        {phase === "RECOVERY" && !attempt && view.continuation === "advance"
          && button("CONTINUE", "Continue", available)}
        {unfinished && button("SKIP", "Skip")}
        {phase !== "IDLE" && button("STOP", "Stop playback")}
      </div>
      {view.claims.map(claim => <div key={claim.id} className="flex flex-wrap items-center gap-2">
        <p>TV request {claim.id.slice(0, 8)} · {new Date(claim.created).toISOString()}</p>
        {button("TRANSFER", "Approve transfer", true, claim.id)}
        {button("DECLINE", "Decline", true, claim.id)}
      </div>)}
    </>}
    {view.canStop && button("STOP_MINE", "Stop my song")}
    <div role="status" className="text-sm">
      {busy ? "Sending…" : message}
      {retry && <Button variant="outline" onClick={() => send(retry)}>Retry request</Button>}
    </div>
  </section>;
}
