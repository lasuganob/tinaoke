"use client";

import { Loader2, Plus } from "lucide-react";
import Link from "next/link";
import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { ROOM_DEFAULTS } from "@/config/theme";
import { createRoomAction } from "../actions";
import { INITIAL_ROOM_ACTION_STATE } from "../types";

export interface CreateRoomPanelProps {
  disabled?: boolean;
  disabledReason?: string;
}

/**
 * HST-02: Create room with name only; approved application defaults apply
 * automatically (UX29, UX49).
 */
export function CreateRoomPanel({
  disabled = false,
  disabledReason,
}: CreateRoomPanelProps) {
  const [requestId] = useState(() => crypto.randomUUID());
  const [state, formAction, pending] = useActionState(
    createRoomAction,
    INITIAL_ROOM_ACTION_STATE,
  );

  return (
    <section className="rounded-2xl border border-border bg-surface p-6">
      <h2 className="font-display text-lg font-semibold text-foreground">
        Create a karaoke room
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Enter a room name. Every new room starts with default settings (
        {ROOM_DEFAULTS.countdownSeconds}s countdown, entertainment scoring on,
        celebration sound on) and stays active until you manually close it.
      </p>

      {disabled && disabledReason ? (
        <div
          role="alert"
          className="mt-4 rounded-lg border border-warning/40 bg-warning/10 px-3.5 py-2.5 text-sm text-warning"
        >
          {disabledReason}
        </div>
      ) : null}

      {state.status === "error" && state.message ? (
        <div
          role="alert"
          className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive"
        >
          <span>{state.message}</span>
          {state.existingRoomCode ? (
            <Link
              href={`/room/${state.existingRoomCode}/manage`}
              className="font-medium text-focus-ring underline"
            >
              Resume room
            </Link>
          ) : null}
        </div>
      ) : null}

      <form action={formAction} className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end">
        <input type="hidden" name="requestId" value={requestId} />
        <div className="min-w-0 flex-1 space-y-1.5">
          <label
            htmlFor="create-room-name"
            className="block text-sm font-medium text-foreground"
          >
            Room name
          </label>
          <input
            id="create-room-name"
            name="name"
            type="text"
            required
            maxLength={ROOM_DEFAULTS.roomNameMaxLength}
            defaultValue={state.name}
            disabled={disabled || pending}
            placeholder="Friday Night Karaoke"
            aria-invalid={Boolean(state.fieldErrors?.name)}
            aria-describedby={
              state.fieldErrors?.name ? "create-room-name-error" : undefined
            }
            className="min-h-11 w-full rounded-lg border border-input bg-background px-3.5 text-base text-foreground placeholder:text-muted-foreground outline-none focus-visible:border-focus-ring focus-visible:ring-2 focus-visible:ring-focus-ring/40 disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm"
          />
          {state.fieldErrors?.name ? (
            <p
              id="create-room-name-error"
              role="alert"
              className="text-xs text-destructive"
            >
              {state.fieldErrors.name}
            </p>
          ) : null}
        </div>

        <Button
          type="submit"
          disabled={disabled || pending}
          className="min-h-11 shrink-0 bg-primary-action px-5 text-sm font-medium text-primary-foreground hover:bg-primary"
        >
          {pending ? (
            <Loader2 aria-hidden="true" className="size-4 animate-spin" />
          ) : (
            <Plus aria-hidden="true" className="size-4" />
          )}
          {pending ? "Creating..." : "Create room"}
        </Button>
      </form>
    </section>
  );
}
