"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { SINGER_COLORS } from "@/config/theme";
import { changeQueue, type readQueue } from "./actions";

type Command = Parameters<typeof changeQueue>[0];
type Snapshot = Awaited<ReturnType<typeof readQueue>>;

function useQueueCommand() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [retry, setRetry] = useState<Command>();
  const [warning, setWarning] = useState<{ command: Command; match: string }>();

  async function send(command: Command) {
    setBusy(true);
    setMessage("");
    setWarning(undefined);
    setRetry(undefined);
    try {
      const result = await changeQueue(command);
      if ("challenge" in result) {
        setWarning({ match: result.match, command: {
          ...command, request: crypto.randomUUID(), challenge: result.challenge,
        } });
        return;
      }
      setMessage("error" in result ? result.error : result.position
        ? "Saved at position " + result.position
        : command.action === "cancel" ? "Reservation cancelled" : "Order saved");
      router.refresh();
    } catch {
      setRetry(command);
      setMessage("Could not confirm the change. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  const feedback = <div role="status" className="space-y-2 text-sm">
    {busy ? "Saving…" : message}
    {retry && <Button variant="outline" onClick={() => send(retry)}>Retry</Button>}
    {warning && <div className="rounded-lg border border-border p-3">
      <p>{warning.match} already has this video in the queue. Add another
        {warning.command.action === "priority" ? " at the front" : ""}?</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => setWarning(undefined)}>Cancel</Button>
        <Button onClick={() => send(warning.command)}>Reserve anyway</Button>
      </div>
    </div>}
  </div>;
  return { send, feedback, disabled: busy || !!warning };
}

export function Reserve({ code, video }: { code: string; video: string }) {
  const { send, disabled, feedback } = useQueueCommand();
  return <div>
    <div className="flex flex-wrap gap-2">
      {(["normal", "priority"] as const).map(action =>
        <Button key={action} className="min-h-11" disabled={disabled}
          variant={action === "normal" ? "default" : "outline"}
          onClick={() => send({ code, video, action, request: crypto.randomUUID() })}>
          {action === "normal" ? "Reserve" : "Priority"}
        </Button>)}
    </div>
    {feedback}
  </div>;
}

export function QueueList({ code, data, mine = false }: {
  code: string; data: Snapshot; mine?: boolean;
}) {
  const router = useRouter();
  const { send, disabled, feedback } = useQueueCommand();
  const pending = data?.songs.filter(s => s.position !== null).map(s => s.id) ?? [];
  const songs = data?.songs.filter(s => !mine || s.mine) ?? [];
  function reorder(index: number, delta: number) {
    const order = [...pending];
    [order[index], order[index + delta]] = [order[index + delta], order[index]];
    void send({ code, action: "reorder", request: crypto.randomUUID(), order, version: data?.version });
  }

  return <section className="space-y-3">
    <div className="flex items-center justify-between">
      <h2 className="font-display text-xl font-semibold">{mine ? "My Songs" : "Queue"}</h2>
      <Button variant="outline" onClick={() => router.refresh()}>Refresh</Button>
    </div>
    {feedback}
    {!data ? <p role="alert">Queue unavailable. Check your connection or room access.</p>
      : !songs.length ? <p>{mine ? "You have no upcoming songs." : "No songs in the queue yet."}</p>
      : songs.map(song => {
        const index = pending.indexOf(song.id);
        return <article key={song.id} className="space-y-2 rounded-xl border border-border bg-surface p-4">
          <p className="text-sm text-muted-foreground">
            {song.position ? "#" + song.position : song.status === "playing" ? "Now singing" : "Up next · locked"}
            {song.priority && " · Priority"}
          </p>
          <h3 className="font-semibold wrap-anywhere">{song.title}</h3>
          <p className="flex items-center gap-2 text-sm">
            <span className="size-3 rounded-full" style={{ backgroundColor: SINGER_COLORS[song.color].swatch }} />
            {song.name}{song.mine && " (you)"}
          </p>
          {song.position && (data.host || song.mine) && <fieldset disabled={disabled} className="flex flex-wrap gap-2">
            <Button className="min-h-11" onClick={() => send({ code, action: "move", target: song.id, request: crypto.randomUUID() })}>Priority</Button>
            {data.host && !mine && <>
              <Button className="min-h-11" variant="outline" disabled={index === 0} onClick={() => reorder(index, -1)}>Up</Button>
              <Button className="min-h-11" variant="outline" disabled={index === pending.length - 1} onClick={() => reorder(index, 1)}>Down</Button>
            </>}
            <Button className="min-h-11" variant="outline" onClick={() => {
              if (window.confirm("Cancel " + song.title + " for " + song.name + "?")) {
                void send({ code, action: "cancel", target: song.id, request: crypto.randomUUID() });
              }
            }}>Cancel song</Button>
          </fieldset>}
        </article>;
      })}
  </section>;
}
