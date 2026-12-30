"use client";

import { CheckCircle2, Loader2, SlidersHorizontal } from "lucide-react";
import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { ROOM_DEFAULTS } from "@/config/theme";
import { updateRoomSettingsAction } from "../actions";
import { INITIAL_ROOM_ACTION_STATE, type RoomActionState } from "../types";

export interface RoomSettingsFormProps {
  roomId: string;
  roomCode: string;
  initialCountdownSeconds: number;
  initialScoringEnabled: boolean;
  initialCelebrationSoundEnabled: boolean;
  readOnly?: boolean;
}

interface InnerFieldsProps {
  roomId: string;
  roomCode: string;
  countdownSeconds: number;
  scoringEnabled: boolean;
  celebrationSoundEnabled: boolean;
  readOnly: boolean;
  pending: boolean;
  state: RoomActionState;
  onSubmit: (formData: FormData) => void;
}

function RoomSettingsInnerFields({
  roomId,
  roomCode,
  countdownSeconds,
  scoringEnabled,
  celebrationSoundEnabled,
  readOnly,
  pending,
  state,
  onSubmit,
}: InnerFieldsProps) {
  const [countdown, setCountdown] = useState(countdownSeconds);
  const [scoring, setScoring] = useState(scoringEnabled);
  const [sound, setSound] = useState(celebrationSoundEnabled);

  return (
    <form
      action={(formData) => {
        formData.set("requestId", crypto.randomUUID());
        onSubmit(formData);
      }}
      className="mt-5 space-y-5"
    >
      <input type="hidden" name="roomId" value={roomId} />
      <input type="hidden" name="roomCode" value={roomCode} />

      <div className="space-y-2">
        <label
          htmlFor="room-countdown"
          className="flex items-center justify-between text-sm font-medium text-foreground"
        >
          <span>Announcement countdown</span>
          <span className="font-display text-base text-focus-ring">
            {countdown}s
          </span>
        </label>
        <input
          id="room-countdown"
          name="countdownSeconds"
          type="range"
          min={ROOM_DEFAULTS.countdownMinSeconds}
          max={ROOM_DEFAULTS.countdownMaxSeconds}
          step={1}
          value={countdown}
          onChange={(event) => setCountdown(Number(event.target.value))}
          disabled={readOnly || pending}
          className="h-11 w-full cursor-pointer accent-primary disabled:cursor-not-allowed disabled:opacity-60"
        />
        <div className="flex justify-between text-xs text-muted-foreground">
          <span>{ROOM_DEFAULTS.countdownMinSeconds}s</span>
          <span>Default: {ROOM_DEFAULTS.countdownSeconds}s</span>
          <span>{ROOM_DEFAULTS.countdownMaxSeconds}s</span>
        </div>
        {state.fieldErrors?.countdownSeconds ? (
          <p role="alert" className="text-xs text-destructive">
            {state.fieldErrors.countdownSeconds}
          </p>
        ) : null}
      </div>

      <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4 rounded-xl border border-border bg-background px-4 py-3">
        <div>
          <span className="block text-sm font-medium text-foreground">
            Entertainment scoring
          </span>
          <span className="block text-xs text-muted-foreground">
            Just-for-fun weighted random score (70–100). No microphone used.
          </span>
        </div>
        <input
          type="checkbox"
          name="scoringEnabled"
          checked={scoring}
          onChange={(event) => setScoring(event.target.checked)}
          disabled={readOnly || pending}
          className="size-5 shrink-0 accent-primary"
        />
      </label>

      <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4 rounded-xl border border-border bg-background px-4 py-3">
        <div>
          <span className="block text-sm font-medium text-foreground">
            Celebration sound
          </span>
          <span className="block text-xs text-muted-foreground">
            Plays briefly between songs when scoring is enabled.
          </span>
        </div>
        <input
          type="checkbox"
          name="celebrationSoundEnabled"
          checked={sound}
          onChange={(event) => setSound(event.target.checked)}
          disabled={readOnly || pending}
          className="size-5 shrink-0 accent-primary"
        />
      </label>

      {!readOnly ? (
        <Button
          type="submit"
          disabled={pending}
          className="min-h-11 bg-primary-action px-5 text-sm font-medium text-primary-foreground hover:bg-primary"
        >
          {pending ? (
            <Loader2 aria-hidden="true" className="size-4 animate-spin" />
          ) : null}
          {pending ? "Saving..." : "Save settings"}
        </Button>
      ) : null}
    </form>
  );
}

/**
 * HST-05: Per-room settings form (UX24-26, UX36-38, P10).
 * Score reveal (5s), unlimited queue, priority access, and duplicate
 * confirmation are fixed product rules and intentionally not editable here.
 */
export function RoomSettingsForm({
  roomId,
  roomCode,
  initialCountdownSeconds,
  initialScoringEnabled,
  initialCelebrationSoundEnabled,
  readOnly = false,
}: RoomSettingsFormProps) {
  const [state, formAction, pending] = useActionState(
    updateRoomSettingsAction,
    INITIAL_ROOM_ACTION_STATE,
  );

  const countdownSeconds =
    state.settings?.countdownSeconds ?? initialCountdownSeconds;
  const scoringEnabled = state.settings?.scoringEnabled ?? initialScoringEnabled;
  const celebrationSoundEnabled =
    state.settings?.celebrationSoundEnabled ?? initialCelebrationSoundEnabled;
  const innerKey = `${countdownSeconds}-${scoringEnabled}-${celebrationSoundEnabled}`;

  return (
    <section className="rounded-2xl border border-border bg-surface p-6">
      <div className="flex items-center gap-2">
        <SlidersHorizontal aria-hidden="true" className="size-5 text-primary" />
        <h2 className="font-display text-lg font-semibold text-foreground">
          Room settings
        </h2>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        Changes apply to the next committed song (P10). Score reveal is fixed at{" "}
        {ROOM_DEFAULTS.scoreRevealSeconds} seconds.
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
          <CheckCircle2
            aria-hidden="true"
            className="size-4 shrink-0 text-success"
          />
          <span>{state.message}</span>
        </div>
      ) : null}

      <RoomSettingsInnerFields
        key={innerKey}
        roomId={roomId}
        roomCode={roomCode}
        countdownSeconds={countdownSeconds}
        scoringEnabled={scoringEnabled}
        celebrationSoundEnabled={celebrationSoundEnabled}
        readOnly={readOnly}
        pending={pending}
        state={state}
        onSubmit={formAction}
      />
    </section>
  );
}
