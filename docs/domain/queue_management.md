# Queue Management

Version: 0.3.0 | Status: Proposed deterministic contract

Approved: FIFO, unlimited reservations, exact video-ID duplicate warning/confirmation, everyone may priority reserve and reprioritize own pending, immediate feedback, host may reorder/prioritize/remove any pending, announced singer protected. See [parameters](../product/implementation_parameters.md) P15/16/17 and [playback lifecycle](playback_lifecycle.md).

The owner approved P15 and P16 for Phase 9 local implementation on 2026-12-30, including two-minute one-use duplicate confirmations. Migration 0007 groups the operations below under `room_queue`. The unique YouTube catalog row determines exact video identity. Host arrows submit the full pending order and snapshot version. Refresh and acknowledged actions reload the snapshot. Playback transitions remain outside Phase 9.

## Reservation state machine

| State | Pending position | Mutability |
|---|---|---|
| pending | 1..N contiguous | Own priority/remove; owner reorder/priority/remove |
| committed | null | Selected for countdown/loading before first playing event; not reorderable |
| playing | null | Started performance (including pause/buffer/error/recovery until resolved); not reorderable |
| completed | null | Terminal natural end |
| stopped | null | Terminal singer stop/leave/removal or close P09 |
| skipped | null | Terminal host skip or absent-host auto-skip; reason retained |
| failed | null | Terminal confirmed failed outcome when host confirms skip after failure or auto-skip due failure (proposed P12: use failed for video failure, not ordinary skip); no score |
| cancelled | null | Terminal pending/committed cancellation |

To avoid ambiguous terminal classification: proposed baseline uses **failed** for host-confirmed or automatic skip specifically from song ERROR, **skipped** for ordinary host skip or recovery skip. Earlier UX language "skip" describes advancing; outcome distinguishes reason. Owner must approve P12/17 before coding this distinction. Host Stop session while unfinished returns committed/playing → pending first position; closes attempt, no new reservation, not terminal. Terminal rows never re-enter queue. Re-reserve creates new ID.

## Canonical pending sequence
P16 proposed dense 1-based positions. All operations lock room row, validate active, membership and expected state; renumber in same transaction using deferred unique constraint on (room_id,position) with nullable nonpending positions; no transient duplicates visible. queue_version increments once if pending membership/order changes. room_revision increments once per accepted state mutation. Queue snapshots sorted ascending position. Latest accepted priority wins, not client clock. No fairness/cap. Informational priority flag not a separate sorting key.

## Transactions

### reserve_video(video_id, insertion_mode, duplicate_challenge, request_id)
Caller active singer including owner with own membership. Validate official YouTube ID and permitted media reference from server lookup; don't trust client title or fetch arbitrary URL. Check exact ID against pending/committed/playing only (P15); if conflict and no valid confirmation return DUPLICATE_CONFIRM_REQUIRED with current matching IDs and queue_version, no write. Challenge opaque server-signed or stored, bound actor/room/video/mode/conflict set/queue version; if same intended conflict still matches after unrelated queue change, conservative P15 rewarn when queue version changed. Confirmation not global bypass. Successful normal append N+1; priority insert 1 and move all others +1. Do not change committed/current. Return actual position and revision. Retry same request ID and payload returns original accepted result. Challenge response can use new request ID; no partial reserve.

### prioritize_pending(id)
Own active pending or owner any pending. Move selected ID to first pending, preserve relative order of others; repeat unlimited. If already first, acknowledge no-op without revision mutation (unless first time setting priority flag, proposed P16). Badge informational, can persist despite reorder until committed/cancelled. No duplicate warning for moving same row.

### reorder_pending(ordered_ids, expected_queue_version)
Owner only. Exact permutation of every current pending ID, no duplicates/missing/committed IDs. Reject STALE_QUEUE if mismatch/version changed, no partial reorder. Assign positions by array order. No automatic replay based on stale list.

### cancel_pending(id)
Own pending or owner any. Mark cancelled, reason, set position null; renumber. If already terminal via a different request, INVALID_STATE; do not delete. Confirmation/undo UI unspecified, no restore endpoint.

### commit_next()
Internal only, called from playback transition. If advancement finds no pending song, enter IDLE with sequence_running false and resume_on_reservation true. A later playback check commits the pending head once the display is ready. Otherwise take position 1, mark committed, clear position/priority badge, renumber pending, create attempt with next attempt number and captured settings; phase COUNTDOWN. No other operation can commit concurrently.

### return_current_to_front()
Host Stop session, only unfinished current, atomic logical transition: close attempt as returned; current reservation pending position 1, pending shift +1; clear current pointer; sequence_running false; physical player clear gate before new Start. A subsequent legitimate priority can move another song before it; requeue does not create permanent first-song reservation lock.

## Illustrations

| Before | Action | After |
|---|---|---|
| current X, pending A B C | normal D | X / A B C D |
| X, A B C | priority D | X / D A B C |
| X, D A B C | B owner prioritizes B | X / B D A C |
| X, B D A C | host reorders C A B D | X / C A B D |
| X, A B | host Stop session | none / X A B; idle after clear |
| X, A B | singer stops own X | X terminal; commit A after clear, B pending |

## Acceptance invariants
Concurrent reserve/priority serialized; unconditional count unlimited; duplicate same ID warns, different ID same title not; deliberate confirmed duplicate new row; repeated request never creates two; no stale full list overwrite; protected countdown; own-only controls enforced; cancellation retains row; host Stop returns same reservation and next Start uses approved queue order. See [tests](../testing/acceptance_tests.md).
