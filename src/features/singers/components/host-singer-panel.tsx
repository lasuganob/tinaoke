"use client";

import { CheckCircle2, Loader2, UserPlus } from "lucide-react";
import { useActionState, useState } from "react";
import { SingerBadge } from "@/components/shared/singer-badge";
import { Button } from "@/components/ui/button";
import { ROOM_DEFAULTS, type SingerColorKey } from "@/config/theme";
import { setupHostSingerAction } from "../actions";
import { INITIAL_SINGER_ACTION_STATE, type SingerMemberSummary } from "../types";
import { ColorPicker } from "./color-picker";

export interface HostSingerPanelProps {
  roomCode: string;
  existingMember: SingerMemberSummary | null;
  readOnly?: boolean;
}

/**
 * SNG-05 / BR09: Allows the room owner to select a locked room-scoped singer
 * name and color before their first reservation, while keeping host authority.
 */
export function HostSingerPanel({
  roomCode,
  existingMember,
  readOnly = false,
}: HostSingerPanelProps) {
  const [state, formAction, pending] = useActionState(
    setupHostSingerAction,
    INITIAL_SINGER_ACTION_STATE,
  );
  const [requestId] = useState(() => crypto.randomUUID());
  const [namePreview, setNamePreview] = useState(state.displayName ?? "");
  const [colorKey, setColorKey] = useState<SingerColorKey>(
    state.colorKey ?? "pink",
  );

  if (existingMember) {
    return (
      <section className="rounded-2xl border border-border bg-surface p-6">
        <h2 className="font-display text-lg font-semibold text-foreground">
          Your singer identity
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Your name and color are locked for this room (UX19, BR09).
        </p>
        <div className="mt-4">
          <SingerBadge
            name={existingMember.display_name}
            color={existingMember.color_key}
            showInitial
          />
        </div>
      </section>
    );
  }

  if (readOnly) {
    return null;
  }

  return (
    <section className="rounded-2xl border border-border bg-surface p-6">
      <div className="flex items-center gap-2">
        <UserPlus aria-hidden="true" className="size-5 text-primary" />
        <h2 className="font-display text-lg font-semibold text-foreground">
          Set up your singer identity
        </h2>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        Hosts can sing too (UX03, BR09). Pick your locked room name and color
        before reserving your first song.
      </p>

      {state.status === "error" && state.message ? (
        <div
          role="alert"
          className="mt-4 rounded-lg border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive"
        >
          {state.message}
        </div>
      ) : null}

      {state.status === "success" && state.message ? (
        <div
          role="status"
          className="mt-4 flex items-center gap-2 rounded-lg border border-success/40 bg-success/10 px-3.5 py-2.5 text-sm text-foreground"
        >
          <CheckCircle2 aria-hidden="true" className="size-4 text-success" />
          <span>{state.message}</span>
        </div>
      ) : null}

      <form action={formAction} className="mt-5 space-y-4">
        <input type="hidden" name="code" value={roomCode} />
        <input type="hidden" name="requestId" value={requestId} />

        <div className="space-y-1.5">
          <label
            htmlFor="host-singer-name"
            className="block text-sm font-medium text-foreground"
          >
            Singer name
          </label>
          <input
            id="host-singer-name"
            name="displayName"
            type="text"
            required
            minLength={ROOM_DEFAULTS.singerNameMinLength}
            maxLength={ROOM_DEFAULTS.singerNameMaxLength}
            value={namePreview}
            onChange={(event) => setNamePreview(event.target.value)}
            disabled={pending}
            placeholder="Host name"
            className="min-h-11 w-full rounded-lg border border-input bg-background px-3.5 text-base text-foreground placeholder:text-muted-foreground outline-none focus-visible:border-focus-ring focus-visible:ring-2 focus-visible:ring-focus-ring/40 sm:text-sm"
          />
        </div>

        <ColorPicker value={colorKey} onChange={setColorKey} disabled={pending} />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <SingerBadge
            name={namePreview.trim() || "Preview"}
            color={colorKey}
            showInitial
          />
          <Button
            type="submit"
            disabled={pending}
            className="min-h-11 bg-primary-action px-5 text-sm font-medium text-primary-foreground hover:bg-primary"
          >
            {pending ? (
              <Loader2 aria-hidden="true" className="size-4 animate-spin" />
            ) : null}
            {pending ? "Saving..." : "Lock singer identity"}
          </Button>
        </div>
      </form>
    </section>
  );
}
