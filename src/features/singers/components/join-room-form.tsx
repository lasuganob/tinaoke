"use client";

import { Loader2, LogIn } from "lucide-react";
import { useActionState, useState } from "react";
import { SingerBadge } from "@/components/shared/singer-badge";
import { Button } from "@/components/ui/button";
import {
  ROOM_DEFAULTS,
  type SingerColorKey,
} from "@/config/theme";
import { joinRoomAction } from "../actions";
import { INITIAL_SINGER_ACTION_STATE } from "../types";
import { ColorPicker } from "./color-picker";

export interface JoinRoomFormProps {
  initialCode?: string;
  roomName?: string;
}

export function JoinRoomForm({
  initialCode = "",
  roomName,
}: JoinRoomFormProps) {
  const [state, formAction, pending] = useActionState(
    joinRoomAction,
    INITIAL_SINGER_ACTION_STATE,
  );
  const [requestId] = useState(() => crypto.randomUUID());
  const [namePreview, setNamePreview] = useState(state.displayName ?? "");
  const [colorKey, setColorKey] = useState<SingerColorKey>(
    state.colorKey ?? "violet",
  );

  const previewLabel = namePreview.trim() || "Your name";

  return (
    <form
      action={formAction}
      className="space-y-5"
      noValidate
    >
      <input type="hidden" name="requestId" value={requestId} />

      {roomName ? (
        <div className="rounded-xl border border-primary/40 bg-primary/10 px-4 py-3 text-sm text-foreground">
          Joining <span className="font-semibold">{roomName}</span>
        </div>
      ) : null}

      {state.status === "error" && state.message ? (
        <div
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive"
        >
          {state.message}
        </div>
      ) : null}

      <div className="space-y-1.5">
        <label
          htmlFor="join-room-code"
          className="block text-sm font-medium text-foreground"
        >
          Room code
        </label>
        <input
          id="join-room-code"
          name="code"
          type="text"
          required
          maxLength={6}
          autoCapitalize="characters"
          autoComplete="off"
          defaultValue={state.code ?? initialCode}
          disabled={pending}
          placeholder="ABCDEF"
          aria-invalid={Boolean(state.fieldErrors?.code)}
          className="min-h-11 w-full rounded-lg border border-input bg-background px-3.5 font-mono text-base tracking-[0.2em] text-foreground uppercase placeholder:text-muted-foreground outline-none focus-visible:border-focus-ring focus-visible:ring-2 focus-visible:ring-focus-ring/40 disabled:opacity-60"
        />
        {state.fieldErrors?.code ? (
          <p role="alert" className="text-xs text-destructive">
            {state.fieldErrors.code}
          </p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="join-singer-name"
          className="block text-sm font-medium text-foreground"
        >
          Singer name
        </label>
        <input
          id="join-singer-name"
          name="displayName"
          type="text"
          required
          minLength={ROOM_DEFAULTS.singerNameMinLength}
          maxLength={ROOM_DEFAULTS.singerNameMaxLength}
          value={namePreview}
          onChange={(event) => setNamePreview(event.target.value)}
          disabled={pending}
          placeholder="e.g. Alex"
          aria-invalid={Boolean(state.fieldErrors?.displayName)}
          className="min-h-11 w-full rounded-lg border border-input bg-background px-3.5 text-base text-foreground placeholder:text-muted-foreground outline-none focus-visible:border-focus-ring focus-visible:ring-2 focus-visible:ring-focus-ring/40 disabled:opacity-60 sm:text-sm"
        />
        <p className="text-xs text-muted-foreground">
          {ROOM_DEFAULTS.singerNameMinLength}–{ROOM_DEFAULTS.singerNameMaxLength}{" "}
          characters, unique in this room, and{" "}
          <span className="font-medium text-foreground">
            locked after joining
          </span>
          .
        </p>
        {state.fieldErrors?.displayName ? (
          <p role="alert" className="text-xs text-destructive">
            {state.fieldErrors.displayName}
          </p>
        ) : null}
      </div>

      <ColorPicker
        value={colorKey}
        onChange={setColorKey}
        disabled={pending}
      />

      <div className="flex items-center justify-between rounded-xl border border-border bg-background px-4 py-3">
        <span className="text-xs font-medium text-muted-foreground uppercase">
          Preview
        </span>
        <SingerBadge name={previewLabel} color={colorKey} showInitial />
      </div>

      <Button
        type="submit"
        disabled={pending}
        className="min-h-11 w-full bg-primary-action text-sm font-medium text-primary-foreground hover:bg-primary"
      >
        {pending ? (
          <Loader2 aria-hidden="true" className="size-4 animate-spin" />
        ) : (
          <LogIn aria-hidden="true" className="size-4" />
        )}
        {pending ? "Joining room..." : "Join room"}
      </Button>
    </form>
  );
}
