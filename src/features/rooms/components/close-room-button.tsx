"use client";

import { Power } from "lucide-react";
import { useState, useTransition } from "react";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { closeRoomAction } from "../actions";

export interface CloseRoomButtonProps {
  roomId: string;
  roomCode: string;
  roomName: string;
}

/**
 * SH-05: Permanently closes the active room after explicit host confirmation
 * (UX32, UX50, BR11, P09).
 */
export function CloseRoomButton({
  roomId,
  roomCode,
  roomName,
}: CloseRoomButtonProps) {
  const [open, setOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function handleConfirm() {
    setErrorMessage(null);
    startTransition(async () => {
      const result = await closeRoomAction(roomId, roomCode);
      if (result?.status === "error") {
        setErrorMessage(result.message ?? "Unable to close the room.");
        setOpen(false);
      }
    });
  }

  return (
    <div className="space-y-3">
      {errorMessage ? (
        <div
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive"
        >
          {errorMessage}
        </div>
      ) : null}

      <Button
        type="button"
        variant="destructive"
        onClick={() => setOpen(true)}
        className="min-h-11 px-4"
      >
        <Power aria-hidden="true" className="size-4" />
        End session
      </Button>

      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={`End "${roomName}" permanently?`}
        description="Playback will stop immediately, pending and unstarted reservations will be cancelled, and any active display will be revoked. Session history and completed scores are retained read-only. Closed rooms cannot be reopened."
        confirmLabel="End session permanently"
        destructive
        pending={pending}
        onConfirm={handleConfirm}
      />
    </div>
  );
}
