"use client";

import {
  ArrowRightLeft, Check, Monitor, MonitorOff, Pause, Play, RefreshCw,
  RotateCcw, SkipForward, Square, X, type LucideIcon,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { submitControl } from "./actions";
import type { Command, PlaybackView } from "./contracts";

const actionIcons = {
  START: Play, PAUSE: Pause, RESUME: Play, RESTART: RotateCcw,
  SKIP: SkipForward, STOP: Square, STOP_MINE: Square, RETRY: RefreshCw,
  CONTINUE: Play, APPROVE: Check, TRANSFER: ArrowRightLeft, DECLINE: X,
} satisfies Record<Command["action"], LucideIcon>;

const prompts: Partial<Record<Command["action"], string>> = {
  STOP_MINE: "Stop your song and advance to the next singer?",
  SKIP: "Skip this song and advance to the next singer?",
  TRANSFER: "Transfer control to this display? The old display will lose access and an unfinished song will require recovery.",
  RESTART: "Restart this song from the beginning?",
};

// This measures what the host has observed, never a playback deadline.
function BufferingDuration() {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const start = performance.now();
    const timer = window.setInterval(() => {
      setSeconds(Math.floor((performance.now() - start) / 1000));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <p className="text-sm text-muted-foreground">
      Waiting for YouTube to resume. Observed here for{" "}
      <span className="tabular-nums">{seconds}s</span>.
    </p>
  );
}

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

  // An abandoned TV cannot notify us at expiry. Refetch rather than deciding locally.
  const oldest = view.claims[0];
  useEffect(() => {
    if (!oldest) return;
    const timer = window.setTimeout(() => router.refresh(), oldest.expiresIn * 1000);
    return () => window.clearTimeout(timer);
  }, [oldest, router]);

  async function send(input: Command) {
    setBusy(true);
    setRetry(undefined);
    try {
      const result = await submitControl(input);
      setMessage("error" in result ? result.error
        : input.action === "DECLINE" ? "TV request declined."
        : input.claim ? "TV approved. Waiting for the display to connect."
        : "Request accepted.");
    } catch {
      setMessage("Could not confirm the request. Check your connection.");
      setRetry(input);
    } finally {
      setBusy(false);
      router.refresh();
    }
  }

  function button(action: Command["action"], label: string, enabled = true, claim?: string) {
    const Icon = actionIcons[action];
    const iconOnly = manage && !claim;
    return <Button
      type="button"
      size={iconOnly ? "icon" : "default"}
      className={iconOnly ? "size-11" : "min-h-11"}
      aria-label={iconOnly ? label : undefined}
      title={iconOnly ? label : undefined}
      variant={action === "START" ? "default" : "outline"}
      disabled={busy || !enabled}
      onClick={() => {
        const prompt = action === "STOP"
          ? unfinished
            ? "Stop playback? The unfinished song returns to the front. Start it again from the beginning when ready."
            : "Stop playback? Completed songs and scores will be kept."
          : prompts[action];
        if (prompt && !window.confirm(prompt)) return;
        void send({ room, action, context, request: crypto.randomUUID(), claim });
      }}>
      <Icon aria-hidden="true" className={iconOnly ? "size-5" : "size-4"} />
      {!iconOnly && label}
    </Button>;
  }

  return <section aria-label="Playback" className="mx-auto w-full max-w-2xl space-y-3 rounded-xl border border-border bg-surface p-4">
    {manage && <>
      <h2 className="font-display text-xl font-semibold">Playback</h2>
      <div className="flex items-center gap-2 rounded-lg bg-background px-3 py-2 text-sm">
        {view.occupied
          ? <Monitor aria-hidden="true" className="size-5 shrink-0 text-primary" />
          : <MonitorOff aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />}
        <span className="wrap-anywhere">
          {view.occupied ? view.displayLabel || "TV browser" : "No device connected"}
        </span>
      </div>
      {view.title && <p className="wrap-anywhere">{view.title}</p>}
      <p className="text-sm text-muted-foreground" role="status">
        {phase === "BUFFERING" ? "Buffering" : phase} · {ready
          ? "TV connected"
          : view.occupied ? "Waiting for TV readiness" : "TV disconnected"}
        {command && " · Waiting for player confirmation"}
      </p>
      {phase === "BUFFERING" && ready && (
        <BufferingDuration key={attempt ?? context.generation} />
      )}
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
      {view.claims.length > 0 && <section aria-live="polite" className="space-y-3 border-t border-border pt-4">
        <h3 className="font-semibold">TV connection requests</h3>
        <p className="text-sm text-muted-foreground">Device details are estimates. Only approve the TV you just opened.</p>
        {view.claims.map(claim => <div key={claim.id} className="space-y-2 rounded-lg bg-surface-elevated p-3">
          <p>{claim.label} · <time dateTime={claim.created} suppressHydrationWarning>{new Date(claim.created).toLocaleTimeString()}</time></p>
          <div className="flex flex-wrap gap-2">
            {view.occupied ? button("TRANSFER", "Approve transfer", true, claim.id)
              : button("APPROVE", "Approve", true, claim.id)}
            {button("DECLINE", "Decline", true, claim.id)}
          </div>
        </div>)}
      </section>}
    </>}
    {!manage && view.canStop && button("STOP_MINE", "Stop my song")}
    <div role="status" className="text-sm">
      {busy ? "Sending…" : message}
      {retry && <Button variant="outline" onClick={() => send(retry)}><RefreshCw aria-hidden="true" /> Retry request</Button>}
    </div>
  </section>;
}
