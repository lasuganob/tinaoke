"use client";

import { DoorOpen } from "lucide-react";
import { useState, useTransition } from "react";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { leaveRoomAction } from "../actions";

export interface LeaveRoomButtonProps {
  roomId: string;
  roomCode: string;
  isOwner: boolean;
}

/**
 * Explicit Leave Room confirmation (UX46, BR02, P11).
 * Distinct from tab closing, refresh, or temporary disconnection.
 */
export function LeaveRoomButton({
  roomId,
  roomCode,
  isOwner,
}: LeaveRoomButtonProps) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function handleConfirm() {
    setError(null);
    startTransition(async () => {
      const result = await leaveRoomAction(roomId, roomCode, isOwner);
      if (result?.status === "error") {
        setError(result.message ?? "Unable to leave room.");
        setOpen(false);
      }
    });
  }

  return (
    <>
      {error ? (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : null}
      <Button
        type="button"
        variant="outline"
        onClick={() => setOpen(true)}
        className="min-h-11 px-3.5 text-sm"
      >
        <DoorOpen aria-hidden="true" className="size-4" />
        {isOwner ? "Leave singer role" : "Leave room"}
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={isOwner ? "Leave your singer identity?" : "Leave this room?"}
        description={
          isOwner
            ? "All of your pending song reservations will be cancelled. If you are currently performing, your song will stop and advance. You will keep host control of the room."
            : "All of your pending song reservations will be cancelled. If you are currently performing, your song will stop and advance. Closing your browser does not leave the room."
        }
        confirmLabel={isOwner ? "Leave singer role" : "Leave room"}
        destructive
        pending={pending}
        onConfirm={handleConfirm}
      />
    </>
  );
}
