"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { z } from "zod";
import { StatusPill, type StatusPillState } from "@/components/shared/status-pill";
import { IMPLEMENTATION_PARAMETERS } from "@/config/parameters";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

const snapshot = z.discriminatedUnion("ok", [
  z.object({ ok: z.literal(false) }),
  z.object({
    ok: z.literal(true),
    revision: z.string().regex(/^\d+$/).transform(BigInt),
    host_present: z.boolean(),
  }),
]);

const interval = IMPLEMENTATION_PARAMETERS.hostHeartbeatIntervalSeconds * 1000;

export function RoomSync({ roomId, revision, controls = false, children }: {
  roomId: string;
  revision: number;
  controls?: boolean;
  children: ReactNode;
}) {
  const router = useRouter();
  const rendered = useRef(BigInt(revision));
  const [state, setState] = useState<StatusPillState>("pending");
  const [present, setPresent] = useState<boolean>();
  const [denied, setDenied] = useState(false);

  useEffect(() => {
    rendered.current = BigInt(revision);
  }, [revision]);

  useEffect(() => {
    const client = createSupabaseBrowserClient();
    const instance = controls ? crypto.randomUUID() : null;
    let stopped = false;
    let subscribed = false;
    let running = false;
    let force = true;
    let heartbeat = false;
    let latest = rendered.current;
    let notified = latest;
    let channel: ReturnType<typeof client.channel> | undefined;
    let request: AbortController | undefined;

    function terminate() {
      stopped = true;
      setDenied(true);
      if (channel) void client.removeChannel(channel);
      router.refresh();
    }

    // One check at a time. Notices arriving during the request advance the
    // high-water mark. Only a verified database revision can trigger refresh.
    async function check(full = false, pulse = false) {
      force ||= full;
      heartbeat ||= pulse && controls;
      if (running || stopped || !navigator.onLine) return;
      running = true;
      const refresh = force;
      const tab = heartbeat ? instance : null;
      force = heartbeat = false;
      const controller = new AbortController();
      request = controller;
      const timeout = window.setTimeout(() => controller.abort(), interval);
      try {
        const { data, error } = await client.rpc("room_sync", {
          p_room_id: roomId,
          p_client_instance_id: tab,
        }).abortSignal(controller.signal);
        if (stopped || !navigator.onLine) return;
        if (error) {
          if (error.code === "42501" || error.code === "PGRST301") return terminate();
          throw error;
        }
        const result = snapshot.parse(data);
        if (!result.ok) return terminate();
        setPresent(result.host_present);
        setState(subscribed ? "connected" : "reconnecting");
        if (result.revision >= latest) {
          latest = result.revision;
          if (refresh || latest > rendered.current) router.refresh();
        }
      } catch {
        if (!stopped) {
          force = true;
          setState("disconnected");
        }
        return;
      } finally {
        window.clearTimeout(timeout);
        running = false;
      }
      if (force || heartbeat || notified > latest) {
        // Bound immediate catch-up even for an invalid or future notice.
        notified = latest;
        void check();
      }
    }

    function subscribe() {
      if (stopped || channel || !navigator.onLine) return;
      const current = client.channel("room:" + roomId + ":" + crypto.randomUUID());
      channel = current;
      current.on("postgres_changes", {
        event: "*", schema: "public", table: "room_notices", filter: "room_id=eq." + roomId,
      }, event => {
        if (stopped || current !== channel || !("revision" in event.new)) return;
        const value = z.coerce.bigint().safeParse(event.new.revision);
        if (value.success && value.data > notified && value.data > latest) {
          notified = value.data;
          void check();
        }
      }).subscribe(status => {
        if (stopped || current !== channel) return;
        subscribed = status === "SUBSCRIBED";
        if (subscribed) {
          void check(true);
        } else {
          setState(navigator.onLine ? "reconnecting" : "disconnected");
          channel = undefined;
          void client.removeChannel(current);
        }
      });
    }

    function offline() {
      request?.abort();
      subscribed = false;
      const previous = channel;
      channel = undefined;
      if (previous) void client.removeChannel(previous);
      setState("disconnected");
    }
    function resume() {
      if (document.hidden || stopped) return;
      subscribe();
      void check(true, true);
    }
    function tick() {
      subscribe();
      void check(false, true);
    }

    const { data: { subscription } } = client.auth.onAuthStateChange(event => {
      if (event === "SIGNED_OUT" && !stopped) terminate();
    });
    if (navigator.onLine) tick();
    else offline();
    const timer = window.setInterval(tick, interval);
    window.addEventListener("online", resume);
    window.addEventListener("offline", offline);
    window.addEventListener("pageshow", resume);
    document.addEventListener("visibilitychange", resume);
    return () => {
      stopped = true;
      window.clearInterval(timer);
      subscription.unsubscribe();
      request?.abort();
      if (channel) void client.removeChannel(channel);
      window.removeEventListener("online", resume);
      window.removeEventListener("offline", offline);
      window.removeEventListener("pageshow", resume);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [roomId, controls, router]);

  if (denied) return <p role="alert" className="p-6">Room closed or access ended.</p>;
  return <>
    <div role="status" className="mx-auto flex max-w-2xl items-center justify-center gap-3 px-4 py-2 text-xs text-muted-foreground">
      <StatusPill state={state} />
      {state === "connected" && present !== undefined &&
        <span>{present ? "Host present" : "Host away"}</span>}
      {state === "disconnected" && <span>Updates paused. Retrying…</span>}
    </div>
    {children}
  </>;
}
