# Deterministic Business Logic

Version: 0.3.0 | Status: Proposed implementation contract, pending parameter approval

Sources: [requirements](../product/requirements.md), [decision register](../product/decision_register.md), [implementation parameters](../product/implementation_parameters.md). Approved rules are binding; references to Pxx are deterministic proposed choices held behind approval gates. No implementation begins simply because a rule is documented.

## 1. Core concepts and invariants

| Concept | Definition |
|---|---|
| Host | Permanent authenticated owner of a room. May optionally hold a singer membership in that room. |
| Singer | Room-scoped identity with immutable display name and chosen color; authenticated subject binds membership. |
| Display | One authorized executor, not human role. Ownership epoch and lease guard player events. |
| Room | Temporary gathering, active until manual close; records retained, closed never reopened. |
| Reservation | A single singer request for a specific official YouTube video; intentional duplicate is a separate reservation. |
| Attempt | One execution of a committed reservation, incremented on restart/retry/recovery, used to fence callbacks. |
| Sequence | Automatic playback cycle started explicitly by host and continued after accepted endings/skips/stops until explicit session Stop or closure, waiting for new reservations and a ready display when empty. |

INV-01: At most one active room per owner.
INV-02: At most one active membership per subject and one unique normalized name per room (P07/11/14).
INV-03: Queue has contiguous pending positions; committed/current is not pending; at most one committed/playing reservation per room.
INV-04: At most one unexpired authorized display and epoch per room; only active display can report execution.
INV-05: Every accepted mutation is authorized and atomic; all room-scoped writes serialize on same room lock. Idempotency key scopes action/actor/room; retry cannot create extra reservation, advance, score or side effect.
INV-06: Closed room has no pending/committed/playing reservation, no active display, no live mutation. Retained independent history remains read-only.
INV-07: Confirmed natural completion alone eligible for score under P10; scores immutable and unique per reservation; approved distribution.
INV-08: Connection state never implies song completion, explicit leave or room closure.

## 2. Access matrix

| Operation | Public | Active singer | Owner | Active display | Trusted reconciler |
|---|---|---|---|---|---|
| Register/login host, lookup join entry | yes | yes | yes | no | no |
| Create room | no | no | verified permanent host | no | no |
| Join active room | authenticated anonymous or permanent with valid join | recover own only | optional singer identity | no | no |
| Read room snapshot | no live data | own room | own room | required presentation only | required internal |
| Search/validate media | no | yes | yes | no | no |
| Reserve, prioritize/remove own pending | no | yes | only with singer identity for own | no | no |
| Prioritize/reorder/remove any pending | no | no | yes | no | no |
| Leave/remove singer | no | own leave | remove non-owner or leave own singer identity | no | no |
| Stop own playing song | no | own, confirm | own singer, confirm | execute only | no |
| Start/pause/resume/restart/skip/stop session | no | no | yes, confirm skip/stop | execute only | no |
| Retry or recover | no | no | yes | execute | due timeout only per P01/12 |
| Configure/close room, issue/approve transfer | no | no | yes | no | no |
| Report playback event/heartbeat | no | no | host presence only | epoch-fenced own events | evaluate deadlines/leases |
| Read closed history | no | TBD P19 (proposed no) | owner only | no | maintenance only |

Do not trust role, member ID, room ID, current queue ID or display epoch from browser without server verification. Revoked/left/removed identity is not active.

## 3. Atomic request protocol

Proposed architecture: server validates shape and caller, enters PostgreSQL transaction, locks canonical room row, reevaluates permission/room/version/phase, verifies idempotency, applies all changes, increments room revision once and relevant queue revision if pending membership/order changed, stores result and notification revision, commits. No network/provider call inside locked transaction. External display acknowledgement is separate fenced event. Lock order: room → playback → membership/reservation rows sorted by ID; create uses owner-level uniqueness constraint. Initial read and subscription not authority.

A mutation carries request_id (UUID), target room, relevant expected revision/current reservation+attempt+epoch, confirmation flag or challenge where required. Repeat same key+body returns original authorized result; different body with same key rejected. Deny stale authority even for cached response; dedup applies after caller and safe scope validation. Invalid requests produce no mutation except rate-limit/audit metadata. SQL transaction is the linearization point; no client timestamp order.

## 4. Error contract (proposed stable codes)

| Code | Client treatment |
|---|---|
| AUTH_REQUIRED, FORBIDDEN | Sign in or safe access denied; no private details |
| ROOM_NOT_FOUND, ROOM_CLOSED, ACTIVE_ROOM_EXISTS | Join error / closed state / resume existing owner room |
| INVALID_INPUT, NAME_TAKEN, MEMBERSHIP_REVOKED | Inline correction / ended |
| IDENTITY_REQUIRED | Host choose singer name/color |
| DUPLICATE_CONFIRM_REQUIRED | Prompt context and return challenge; resubmit explicit confirmation |
| STALE_QUEUE, STALE_PERFORMANCE, STALE_DISPLAY, INVALID_STATE | Refetch, explain conflict; no automatic destructive replay |
| DISPLAY_REQUIRED, DISPLAY_TRANSFER_REQUIRED | Connect/confirm host ownership |
| QUOTA_EXHAUSTED, MEDIA_UNAVAILABLE, RATE_LIMITED | Retry-after where known; URL fallback if applicable |
| COMMAND_PENDING, PLAYBACK_BLOCKED, RECOVERY_REQUIRED | Actual execution pending or recovery controls |
| INTERNAL_ERROR | Generic recoverable error with correlation ID; no secret |

Exact HTTP statuses and response envelopes in [schema](../database/schema.md) and [system design](../architecture/system_design.md).

## 5. Ownership of rules

- [Room lifecycle](room_lifecycle.md): creation, membership, close, history.
- [Queue management](queue_management.md): ordering, duplicates, transitions and atomic cancellation.
- [Playback lifecycle](playback_lifecycle.md): playback phases, command/event races, failures, recovery.
- [Scoring rules](scoring_rules.md): approved distribution, eligibility, timers.
- [System/security/realtime](../architecture/system_design.md): authority, delivery, authorization.
- [Database](../database/schema.md): proposed persistence and RPC contract.
- [Tests](../testing/acceptance_tests.md): verification before release.

## 6. Prohibited behavior

No auto-expiry, reopen, second active room, reservation count cap, priority cap, public room listing, unapproved entry restrictions, guest sign-up required, title-based duplicate rejection, singer editing locked name, unofficial media, ad bypass, preview playback, microphone capture/scoring analysis, fabricated scores, leaderboard or automatic start after host Stop. No host-only confirmation bypass for detected video failure unless host absent and timeout policy satisfied.

Any implementation ambiguity affecting a rule must refer to Pxx/TBD in the decision register. Do not silently finalize proposals, invent schema columns or adjust approved business behavior.
