"use client";

import { QRCodeSVG } from "qrcode.react";
import { useEffect, useRef, useState } from "react";
import { Mic2, Maximize, Sparkles, WifiOff } from "lucide-react";
import { SINGER_COLORS } from "@/config/theme";
import { connectDisplay, type View } from "./executor";
import type { Snapshot } from "./protocol";

const labels = {
  IDLE: "Waiting for the host", COUNTDOWN: "Get ready", LOADING: "Loading",
  PLAYING: "Now singing", PAUSED: "Paused", BUFFERING: "Buffering",
  BLOCKED: "Press play on this TV", ERROR: "Video unavailable",
  RECOVERY: "Playback interrupted", CLEARING: "Stopping playback", SCORING: "Entertainment score",
};

function Singer({ song }: { song: NonNullable<Snapshot["next"]> }) {
  return <span className="font-semibold" style={{ color: SINGER_COLORS[song.color].ring }}>{song.name}</span>;
}

export function TvScreen({ code }: { code: string }) {
  const [view, setView] = useState<View>({ message: "Authorizing display…" });
  const [hint, setHint] = useState("");
  const slot = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const engine = useRef<ReturnType<typeof connectDisplay> | undefined>(undefined);
  const data = view.data;
  const phase = data?.context.phase;
  const playing = phase && ["LOADING", "PLAYING", "BUFFERING", "PAUSED", "BLOCKED"].includes(phase);

  useEffect(() => {
    // Wait for the mounted tab before opening a display request.
    const id = window.setTimeout(() => {
      if (!slot.current) return;
      if (!window.isSecureContext || !window.crypto?.randomUUID) {
        history.replaceState(history.state, "", location.pathname);
        setView({ terminal: true, message: "Use HTTPS and a browser supporting secure random IDs." });
        return;
      }
      engine.current = connectDisplay(code, slot.current, setView);
    }, 0);
    return () => { clearTimeout(id); engine.current?.stop(); };
  }, [code]);

  useEffect(() => {
    if (phase === "BLOCKED" || phase === "IDLE" || view.terminal) button.current?.focus();
  }, [phase, view.terminal]);

  const action = "rounded-xl bg-primary-action px-6 py-3 text-xl font-semibold text-white focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-white";
  return <main className={playing
    ? "fixed inset-0 flex flex-col bg-black text-white"
    : "flex min-h-screen flex-col gap-[2vh] bg-background px-[4vw] py-[3vh] text-[clamp(1rem,1.6vw,2rem)] text-foreground"}>
    {!playing && <header className="flex flex-wrap items-center justify-between gap-3">
      <span className="flex items-center gap-3 font-display font-bold"><Mic2 className="text-primary" />{data?.room || "Tinaoke TV"}</span>
      {view.offline && <span role="alert" className="flex items-center gap-2"><WifiOff /> Reconnecting…</span>}
      {data && <span className="font-mono tracking-widest">{code}</span>}
    </header>}

    {playing && <p role="status" className="sr-only">
      {labels[phase]} {data?.current?.name} {data?.current?.title}
      {view.offline && " Reconnecting"}
    </p>}
    {/* Keep the same player node through loading, pause, buffering and resume. */}
    <div ref={slot} className={playing
      ? "min-h-[200px] w-full min-w-[200px] flex-1 [&>iframe]:block [&>iframe]:size-full"
      : "empty:hidden"} />

    {phase === "BLOCKED" && <div className="shrink-0 p-4 text-center">
      <button ref={button} className={action} onClick={() => engine.current?.activate()}>Play on TV</button>
    </div>}
    {!data && <section className="my-auto space-y-6 text-center">
      <h1 role="status" className="text-4xl font-semibold">{view.pending ? "Waiting for host approval" : view.message}</h1>
      {view.pending && <>
        <p className="font-mono tracking-widest">{code}</p>
        <p>Approve this TV in host management. Requests expire after five minutes.</p>
      </>}
      {view.terminal && <button className={action} ref={button} onClick={() => location.reload()}>Request access again</button>}
    </section>}

    {phase === "IDLE" && data && <section className="my-auto flex flex-wrap items-center justify-evenly gap-8">
      <div className="max-w-3xl space-y-6">
        <p className="uppercase tracking-widest text-muted-foreground">Join the room</p>
        <h1 className="font-display text-[clamp(3rem,9vw,12rem)] leading-none font-bold tracking-wide">{code}</h1>
        <p>{data.next ? "Waiting for the host to start." : "Scan to join and reserve a song."}</p>
        <button ref={button} className={action} onClick={async () => {
          try {
            if (document.fullscreenElement) await document.exitFullscreen();
            else await document.documentElement.requestFullscreen();
          } catch { setHint("Full screen unavailable. You can keep using this view."); }
        }}><Maximize className="mr-2 inline" />Toggle full screen</button>
        {hint && <p>{hint}</p>}
      </div>
      <div className="rounded-3xl bg-white p-[2vw]">
        <QRCodeSVG value={location.origin + "/join?code=" + code} size={320} className="h-auto w-[min(36vw,44vh)]" title="Scan to join" />
      </div>
    </section>}

    {data && phase && phase !== "IDLE" && !playing && <section className="my-auto space-y-[3vh] text-center">
      <p className="uppercase tracking-widest text-muted-foreground">{phase === "SCORING" && !view.remaining ? "Waiting for the room" : labels[phase]}</p>
      {data.current && <>
        <h1 className="font-display text-[clamp(2rem,6vw,7rem)] leading-tight wrap-anywhere"><Singer song={data.current} /></h1>
        <p className="line-clamp-2 text-[clamp(1.5rem,3vw,4rem)]">{data.current.title}</p>
      </>}
      {phase === "COUNTDOWN" && <p className="font-display text-[22vh] leading-none font-bold tabular-nums">{view.remaining || "…"}</p>}
      {phase === "SCORING" && !!view.remaining && data.current?.score != null && <div className="space-y-4">
        <div role="status" className="flex items-center justify-center gap-[3vw]">
          <Sparkles aria-hidden="true" className="size-[7vh] text-pink-300 motion-safe:animate-pulse" />
          <strong className="font-display text-[clamp(5rem,21vh,15rem)] leading-none tabular-nums text-white">
            <span className="sr-only">Entertainment score </span>{data.current.score}
          </strong>
          <Sparkles aria-hidden="true" className="size-[7vh] text-violet-300 motion-safe:animate-pulse" />
        </div>
        <p className="text-muted-foreground">Random score for fun only</p>
        <div aria-hidden="true" className="mx-auto h-2 w-64 overflow-hidden rounded-full bg-surface-elevated">
          <div className="h-full bg-gradient-to-r from-violet-400 to-pink-400 motion-safe:transition-[width]"
            style={{ width: Math.min(100, view.remaining * 20) + "%" }} />
        </div>
      </div>}
      {phase === "ERROR" && <p>Waiting for the host to retry or skip.</p>}
      {phase === "RECOVERY" && <p>The queue is saved. Waiting for the host.</p>}
    </section>}
    {!playing && data?.next && <footer className="mt-auto truncate border-t border-border pt-3">
      Up next · <Singer song={data.next} /> · {data.next.title}
    </footer>}
  </main>;
}
