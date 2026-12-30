"use client";

import { UserMinus, Users } from "lucide-react";
import { useState, useTransition } from "react";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { SingerBadge } from "@/components/shared/singer-badge";
import { EmptyPanel } from "@/components/shared/state-panels";
import { Button } from "@/components/ui/button";
import { removeSingerAction } from "../actions";
import type { HostMemberRow } from "../types";

export interface HostMembersCardProps {
  roomId: string;
  roomCode: string;
  members: HostMemberRow[];
  readOnly?: boolean;
}

/**
 * HST-05: Active singers list with host removal confirmation (UX47, BR02, P11).
 * The room owner cannot be kicked.
 */
export function HostMembersCard({
  roomId,
  roomCode,
  members,
  readOnly = false,
}: HostMembersCardProps) {
  const [target, setTarget] = useState<HostMemberRow | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function handleRemove() {
    if (!target) return;
    setError(null);
    startTransition(async () => {
      const result = await removeSingerAction(roomId, target.id, roomCode);
      if (result.status === "error") {
        setError(result.message ?? "Unable to remove singer.");
      }
      setTarget(null);
    });
  }

  return (
    <section className="rounded-2xl border border-border bg-surface p-6">
      <div className="flex items-center gap-2">
        <Users aria-hidden="true" className="size-5 text-primary" />
        <h2 className="font-display text-lg font-semibold text-foreground">
          Singers ({members.length})
        </h2>
      </div>

      {error ? (
        <div
          role="alert"
          className="mt-4 rounded-lg border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive"
        >
          {error}
        </div>
      ) : null}

      {members.length === 0 ? (
        <EmptyPanel
          className="mt-4"
          title="No active singers yet"
          description="Share the room code or QR so guests can join without creating an account."
        />
      ) : (
        <ul className="mt-4 space-y-2.5">
          {members.map((member) => (
            <li
              key={member.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background px-4 py-3"
            >
              <div className="flex min-w-0 flex-wrap items-center gap-2.5">
                <SingerBadge
                  name={member.display_name}
                  color={member.color_key}
                  showInitial
                />
                {member.is_owner ? (
                  <span className="rounded-full border border-primary/40 bg-primary/15 px-2 py-0.5 text-xs font-medium text-focus-ring">
                    Host
                  </span>
                ) : null}
                <span className="text-xs text-muted-foreground">
                  {member.pending_count} pending
                </span>
              </div>

              {!readOnly && !member.is_owner ? (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setTarget(member)}
                  aria-label={`Remove ${member.display_name}`}
                  className="min-h-11 px-3 text-destructive hover:bg-destructive/15 hover:text-destructive"
                >
                  <UserMinus aria-hidden="true" className="size-4" />
                  Remove
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={Boolean(target)}
        onOpenChange={(open) => {
          if (!open) setTarget(null);
        }}
        title={target ? `Remove "${target.display_name}"?` : "Remove singer?"}
        description="Removing this singer revokes their room access, cancels all of their pending reservations, and stops their active song if they are currently performing. They cannot rejoin this room with the same browser session."
        confirmLabel="Remove singer"
        destructive
        pending={pending}
        onConfirm={handleRemove}
      />
    </section>
  );
}
