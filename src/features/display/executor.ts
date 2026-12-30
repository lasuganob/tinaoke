import { z } from "zod";
import { IMPLEMENTATION_PARAMETERS } from "@/config/parameters";
import { createSparkle } from "../scoring/sparkle";
import { loadApi, mountPlayer } from "./player";
import { snapshot, type Snapshot, type PlayerEvent } from "./protocol";

export interface View {
  data?: Snapshot;
  message?: string;
  pending?: string;
  offline?: boolean;
  terminal?: boolean;
  remaining?: number;
}

class DisplayUnavailable extends Error {}

const decision = z.object({
  status: z.enum(["prepared", "pending", "approved", "resume", "declined", "expired", "denied", "limited"]),
  created: z.string().optional(),
});
const beat = IMPLEMENTATION_PARAMETERS.displayHeartbeatIntervalSeconds * 1000;
const playingPhases = ["LOADING", "PLAYING", "PAUSED", "BUFFERING", "BLOCKED"];

export function connectDisplay(code: string, slot: HTMLElement, render: (view: View) => void) {
  const sparkle = createSparkle();
  let completed: string | null = null;
  if (location.hash) history.replaceState(history.state, "", location.pathname);
  const storage = "tv:" + code;
  let instance = crypto.randomUUID() as string;
  let access: "REQUEST" | "STATUS" | "ACTIVE" = "REQUEST";
  let prepared = false;
  let startupFailures = 0;
  let stopped = false;
  let running = false;
  let timer = 0;
  let watchdog = 0;
  let nextBeat = 0;
  let lease = 0;
  let lastCommand: string | null = null;
  let active = "";
  let api: Awaited<ReturnType<typeof loadApi>> | undefined;
  let player: ReturnType<typeof mountPlayer> | undefined;
  let request: AbortController | undefined;
  let release: (() => void) | undefined;
  let view: View = { message: "Connecting to the room…" };
  let countdownEnd = 0;
  type Signal = Pick<PlayerEvent, "action" | "reason"> & { source: string };
  const events: Signal[] = [];
  let inflight: PlayerEvent | undefined;

  function paint(next: View) {
    if (stopped) return;
    view = next;
    render(next);
  }
  function clear() {
    active = "";
    events.length = 0;
    inflight = undefined;
    lastCommand = null;
    try { player?.destroy(); } catch { /* Removing the frame also cuts audio. */ }
    player = undefined;
    slot.replaceChildren();
  }
  function stop() {
    stopped = true;
    sparkle.dispose();
    clearTimeout(timer);
    clearTimeout(watchdog);
    clearInterval(clock);
    request?.abort();
    clear();
    release?.();
    window.removeEventListener("pagehide", stop);
    window.removeEventListener("online", wake);
    document.removeEventListener("visibilitychange", wake);
  }
  function finish(message: string) {
    paint({ terminal: true, message });
    stop();
  }
  function wake() {
    if (stopped || running) return;
    clearTimeout(timer);
    timer = window.setTimeout(cycle, 0);
  }
  async function post(payload: object) {
    const controller = new AbortController();
    request = controller;
    const timeout = window.setTimeout(() => controller.abort(), beat);
    try {
      const res = await fetch("/api/display", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, instance, ...payload }),
        cache: "no-store", signal: controller.signal, redirect: "error",
      });
      if (res.status === 403 || res.status === 400) {
        finish("Session ended or access denied. Request access again.");
        throw new Error();
      }
      if (res.status === 409) return null;
      if (res.status === 503) {
        const body = await res.json().catch(() => null);
        if (body?.reason === "SERVER_CONFIG" || body?.reason === "SERVER_AUTH") {
          throw new DisplayUnavailable("The host needs to check the server's Supabase key and TV permissions.");
        }
        if (body?.reason === "RPC_UNAVAILABLE") {
          throw new DisplayUnavailable("Supabase cannot find the TV function. Check migration 0012 and the API schema cache.");
        }
        throw new DisplayUnavailable("The TV service is temporarily unavailable.");
      }
      if (!res.ok) throw new Error();
      return await res.json() as unknown;
    } finally { clearTimeout(timeout); }
  }
  function enforceLease() {
    if (lease && Date.now() >= lease) {
      finish("Display lease expired. Request access again.");
      return false;
    }
    return !stopped;
  }

  function execute(data: Snapshot) {
    const { context, type, video } = data;
    const { phase, command } = context;
    const source = [context.epoch, context.generation, context.attempt].join("/");
    if (active !== source || !playingPhases.includes(phase)) clear();
    function signal(action: PlayerEvent["action"], reason?: PlayerEvent["reason"]) {
      if (stopped || active !== source) return;
      events.push({ source, action, reason });
      wake();
    }
    if (!data.ready) {
      clear();
      events.push({ source, action: "READY" });
    } else if (type === "CLEAR") {
      clear();
      events.push({ source, action: "CLEARED" });
    } else if (playingPhases.includes(phase)) {
      active = source;
      if (type === "LOAD" && command !== lastCommand && video && api) {
        lastCommand = command;
        try { player = mountPlayer(api, slot, video, signal); }
        catch { signal("ERROR", "PLAYER_FAILURE"); }
      } else if (!player) {
        // A reload lost the physical player. Never reconstruct a started song.
        signal("ERROR", "PLAYER_FAILURE");
      } else if (command && command !== lastCommand) {
        lastCommand = command;
        try {
          if (type === "PAUSE") player.pauseVideo();
          if (type === "RESUME") player.playVideo();
        } catch { signal("ERROR", "PLAYER_FAILURE"); }
      }
    }
    while (events.length && !inflight) {
      const next = events.shift()!;
      if (next.source !== source || next.action === phase) continue;
      inflight = { action: next.action, context, reason: next.reason, request: crypto.randomUUID() };
    }
  }

  async function cycle() {
    if (running || !enforceLease()) return;
    running = true;
    let delay = 1000;
    try {
      if (access !== "ACTIVE") {
        const result = decision.parse(await post({ action: access }));
        if (stopped) return;
        switch (result.status) {
          case "prepared":
            if (prepared) return finish("Enable cookies in this browser to request TV access.");
            prepared = true;
            delay = 0;
            return;
          case "pending":
            startupFailures = 0;
            access = "STATUS";
            paint({ pending: result.created || "pending" });
            delay = 2000;
            return;
          case "declined": return finish("The host declined this TV request.");
          case "expired": return finish("This TV request expired. Request access again.");
          case "denied": return finish("Room unavailable. Check the link with the host.");
          case "limited": return finish("Too many TV requests. Wait a minute before trying again.");
          case "resume":
          case "approved":
            access = "ACTIVE";
            paint({ message: "Connecting to the room…" });
        }
      }
      if (inflight) {
        const sentEvent = inflight;
        const reply = await post(sentEvent);
        if (sentEvent.action === "ENDED" && z.object({ ok: z.literal(true) }).safeParse(reply).success) {
          completed = sentEvent.context.attempt;
        }
        inflight = undefined;
      }
      const sent = Date.now();
      const heartbeat = sent >= nextBeat;
      const response = await post({ action: "POLL", heartbeat });
      if (stopped) return;
      const data = snapshot.parse(response);
      const server = Date.parse(data.serverTime);
      lease = sent + Date.parse(data.leaseExpires) - server;
      if (!enforceLease()) return;
      if (heartbeat) nextBeat = sent + beat;
      clearTimeout(watchdog);
      watchdog = window.setTimeout(enforceLease, Math.max(0, lease - Date.now()));
      countdownEnd = data.deadline ? sent + Date.parse(data.deadline) - server : 0;
      if (data.context.phase !== "SCORING") sparkle.silence();
      paint({ data, remaining: remaining() });
      if (!api) {
        try { api = await loadApi(); }
        catch { finish("YouTube could not load. Check this browser and network, then reload."); return; }
        if (!enforceLease()) return;
        delay = 0;
        return;
      }
      execute(data);
      // Only the executor that acknowledged the natural end may play sound.
      // execute() has already removed the iframe. Reloads are visual only.
      if (completed) {
        const match = completed === data.context.attempt;
        completed = null;
        if (match && data.context.phase === "SCORING" && data.current?.score &&
            data.soundEnabled && !player && countdownEnd - Date.now() >= 700) sparkle.play();
      }
      if (data.context.phase === "SCORING") delay = Math.min(delay, Math.max(100, countdownEnd - Date.now()));
      if (inflight) delay = 0;
    } catch (error) {
      if (stopped) return;
      if (!lease) {
        const message = error instanceof DisplayUnavailable
          ? error.message : "Unable to reach the TV service. Check your connection.";
        startupFailures++;
        if (startupFailures >= 3) return finish(message);
        paint({ message: message + " Retrying..." });
        delay = startupFailures * 1500;
      } else {
        // Keep the active player's existing lease watchdog in charge of shutdown.
        paint({ ...view, offline: true });
        delay = 1500;
      }
    } finally {
      running = false;
      if (!stopped) timer = window.setTimeout(cycle, delay);
    }
  }

  function remaining() { return Math.max(0, Math.ceil((countdownEnd - Date.now()) / 1000)); }
  const clock = window.setInterval(() => {
    if (enforceLease() && view.data && ["COUNTDOWN", "SCORING"].includes(view.data.context.phase) && view.remaining !== remaining()) {
      paint({ ...view, remaining: remaining() });
    }
  }, 200);

  async function start() {
    if (location.protocol !== "https:") return finish("Open the secure HTTPS link from the host.");
    if (!navigator.locks) { wake(); return; }
    await navigator.locks.request(storage, { ifAvailable: true }, async lock => {
      if (!lock) return finish("This display is already open in another tab.");
      if (stopped) return;
      const stored = z.uuid().safeParse(sessionStorage.getItem(storage));
      if (stored.success) instance = stored.data;
      sessionStorage.setItem(storage, instance);
      await new Promise<void>(resolve => { release = resolve; wake(); });
    });
  }
  window.addEventListener("pagehide", stop);
  window.addEventListener("online", wake);
  document.addEventListener("visibilitychange", wake);
  void start().catch(() => {
    if (!stopped) finish("Could not authorize this display. Check browser storage and retry.");
  });
  return { stop, activate: () => { if (enforceLease()) player?.playVideo(); } };
}
