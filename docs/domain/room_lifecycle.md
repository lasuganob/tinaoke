# Room and Singer Lifecycle

Version: 0.3.0 | Status: Proposed deterministic contract

Read [business logic](business_logic.md), [implementation parameters](../product/implementation_parameters.md) P04/06/07/09/11/13/14/19. Approved UX31/32/49/50 and BR01/02/08/09/11 remain binding.

## Room state

| State | Meaning | Allowed actions |
|---|---|---|
| active | Created, remains until owner closes even if disconnected or idle | Valid joins, reservations, host settings/controls, authorized display |
| closed | Permanent terminal state, closed_at set | Owner read-only history, separately governed provider metadata maintenance |

Room "temporary" means non-reusable session, not expiry. Do not store an automatic close deadline; leases/credentials may expire without closing room.

### create_room(name)
Permanent authenticated verified host (verification P13), sanitized room name 1–60 code points proposed (P14). Lock owner or rely on partial unique index; on active conflict return ACTIVE_ROOM_EXISTS with owner's room ref. Generate cryptographic room code P06, retry collisions at most 10. Insert room + settings + idle playback in one transaction; room revision and queue revision initialize 0. Defaults: countdown 5, scoring true, sound true. No display, no singer membership automatically. Code/QR points to public join only. Duplicate request id returns same room.

### close_room(confirm=true)
Owner, active, explicit confirmation. Lock room. Proposed P09:
1. Mark pending and committed-not-started reservation cancelled (reason ROOM_CLOSED), clear pending positions.
2. Mark active unfinished playing reservation stopped (ROOM_CLOSED), close active attempt; if already completed/revealing preserve existing terminal score.
3. Mark room closed with timestamp; playback CLOSED; revoke active display/session and pending launch credentials; invalidate epoch, all commands and deadlines.
4. Retain memberships, queue/attempt history, individual existing scores. Revoke live access by room state, not deletion.
5. Publish closed notification; display stops best-effort immediately on receipt or lease timeout; unreachable hardware cannot be assumed physically stopped. No newer song can execute from stale authorization.

Manual close is terminal and never undone; no score for interrupted unfinished song per P10. Closure and ENDED use same room lock; first accepted event governs whether already completed. New room can be created subsequently with defaults.

## Singer membership

Proposed states `active | left | removed`; closing room does not rewrite historical member status, but active access requires room active too. Owner auth and host singer membership remain distinct.

### join_room(code,name,color)
1. Resolve active code with rate control (P21); obtain authenticated permanent or anonymous subject (P07).
2. If same active membership subject exists, return existing identity without mutating name/color; use explicit recovery lookup before onboarding. Reject active subject trying to rename.
3. Validate proposed NFC/trim/casefold/name length semantics P14; user selects allowed palette value (TBD P08). Names unique within room, shared colors allowed. Reserve historical names to original subject under P11; if previous voluntary leave with same subject, new membership may reuse own prior name. Removed subject cannot rejoin same room (P11, not a strong identity ban).
4. Atomic insert membership; no auto reservation; no guest conventional account required. Host first reservation requires own membership with name/color (BR09).
5. Same-browser refresh/reconnect retains identity only if valid credential; name not authentication.

### leave/remove
Explicit action only; disconnect, tab close, lock, refresh never invoke leave. Owner removal applies to non-owner membership; owner may leave own singer identity but remains host (P11). Lock room and validate actor+target status.
- Set member left (self) or removed (owner), timestamp; cancel all that member's pending reservations, renumber others once.
- If committed during countdown and not started, cancel committed and proceed next (P17).
- If currently performing, mark stopped, initiate clearing then advance via playback contract (BR02). Do not disturb other singers' performances.
- If past completed including score reveal, preserve records; no score regeneration.
- Revoke membership access immediately; valid Auth identity may still exist. No name takeover. If already inactive, same idempotent action returns original result; otherwise reject stale target.

## Host settings
Owner active only, explicit values 3–10 integer seconds, scoring bool, sound bool; validate atomically. P10 snapshot on next reservation commitment; no timer reset in current countdown/reveal. Settings not inherited by new rooms. Fixed business rules not settings. Host sign-out does not close room or leave singer by implication (P13).

## History
Owner-only proposed P19; records kept after closure, no reopen/edit. Distinguish completed/cancelled/stopped/skipped/failed, scores nullable. Preserve independent room facts; provider fields may expire and become unavailable (P05/G06). Account erasure/privacy exceptions need separate approved policy, never auto-delete room by inactivity.

## Acceptance
Concurrent create one active; QR join valid color shared; duplicate name under normalization rejected; refresh same identity; explicit leave cancels pending and stops current if performing; owner singer departure retains administration; manual close prevents all live writes, cancels pending and retains history; new room defaults reset. See [tests](../testing/acceptance_tests.md).
