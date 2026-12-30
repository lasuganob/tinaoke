# Verification and Acceptance Plan

Version: 0.3.0 | Status: Planned, not executed

Trace [requirements AC-01–16](../product/requirements.md), [decision gates G01–08](../product/decision_register.md), [proposed parameters](../product/implementation_parameters.md), [user flows F01–F17](../ui/user_flows.md). All tests are specifications; no code, migrations, actual device tests or passing claims. Unit and DB integration tests can use controlled fake provider events and deterministic clock/RNG; actual YouTube/Cast/TV behavior needs physical POC. Use authorized media if real playback test later; do not download protected video/music.

## Domain / transaction tests

| Test | Setup and action | Expected |
|---|---|---|
| T01 | same host concurrent create requests | exactly one active room; other ACTIVE_ROOM_EXISTS; idempotent create same result |
| T02 | host returns after prolonged inactivity | existing active room; no expiry; resume; new room rejected |
| T03 | new room after confirmed close | defaults 5,true,true reset; old closed cannot reopen |
| T04 | valid QR, choose same color as another, unique name | joined, no registered guest account, name locked |
| T05 | concurrent same normalized name (P14) | one membership/name claim; duplicate rejected; case/Unicode tests |
| T06 | same browser refresh, disconnection, tab sleep | identity and pending preserved |
| T07 | explicit leave or removal while pending | target's pending cancelled, remaining contiguous; revoked access |
| T08 | leave/remove during playing and countdown (P17) | stop or cancel committed under rules; advance safely; other songs unaffected |
| T09 | host owner without singer identity | admin works; personal reserve requires setup |
| T10 | 20 pending songs and repeated own priority | no count limit; latest committed priority first; no fairness cap |
| T11 | current committed X, pending A/B/C, new priority D | X locked, D/A/B/C pending |
| T12 | ordinary reserve same video ID vs same title different ID | exact ID warning; no title-based duplicate; cancel no write; confirmed distinct entry |
| T13 | duplicate confirmation stale queue version | rewarn/revalidate under lock; no unconfirmed duplicate |
| T14 | concurrent priority/reorder/append | serialized valid order; stale permutation rejected; no duplicates or holes |
| T15 | retransmit identical reservation request; changed body same key | one row, previous result; altered hash rejected |
| T16 | unauthorized singer removes or prioritizes another pending | denied, no mutation |
| T17 | host Stop current X and pending A/B | X requeued first, same ID, attempt returned; idle after clearing; next Start fresh attempt |
| T18 | own Stop vs host Skip | stopped vs skipped; clear then advance or idle, no score |
| T19 | confirmed natural end and duplicate ENDED | single completed outcome, one score iff enabled, advance once |
| T20 | simultaneous Skip/Stop vs ENDED | first accepted transaction wins; stale second rejected, no reroll |
| T21 | countdown/reveal deadlines before/at threshold | early tick ignored, eligible tick advances once; database clock |
| T22 | pause/resume command ack lost/delayed | pending or recovery; no fake phase success; stale command ignored |
| T23 | buffering/paused/blocked events | never infer ENDED; local activation when blocked |
| T24 | song error with host present | retry or confirmed skip; no auto skip |
| T25 | host absent P01/P02, timeout early/at, host returns race | only continuous valid absence/deadline allows skip; host return clears; same attempt guard |
| T26 | systemic failure or display loss | recovery/blocked, not auto-skip queue drain; P12 circuit breaker if approved |
| T27 | host disconnect healthy display | playback and normal advancement continues, no room expiry |
| T28 | transfer while playing | confirmation required, new epoch, queue recovery, restart/skip; old events rejected |
| T29 | lease expires, stale renew/ENDED | deny stale, RECOVERY, no inferred completion |
| T30 | closing while current/scoring/pending | pending cancelled retained, unfinished outcome P09, score preserved, no live mutation |
| T31 | queue empties, later reserve | IDLE, explicit Start only |
| T32 | score toggle/countdown change mid-commit P10 | prior captured settings; next commitment new values |
| T33 | score band bounds, weights, duplicate score attempt | deterministic injected draw mapping, single unique record; no leaderboard |
| T34 | provider metadata expiry P05 | data purged/refreshed, no stale read, independent history retained |
| T35 | closed owner history access | read-only, no reopen, cancelled not completed, former singer denied P19 |

## Security / database tests
Run clean migrations against local test project; controlled concurrency with independent transactions; verify all CHECK/unique/composite FK invariants and rollback. Use actual anon/authenticated owner/non-owner roles and malicious service parameter cases.

| Test group | Cases |
|---|---|
| Auth | anonymous cannot host; unverified host P13; wrong owner history; name is not credential; expired auth |
| RLS/grants | no direct state writes; restricted function execute; cross-room FK/reads; private fields/media cache not exposed; service secrets absent |
| Display | guessed public URL, expired/replayed token, pending claim no authority, concurrent claim, rejected takeover, valid transfer, stale token/event, actual watchdog |
| Idempotency | body mismatch same key, stale epoch, stale attempt, old clear ack, duplicated event and timeout/close race |
| Input/abuse | forged URL host/port/userinfo, SSRF rejection, explicit search, rate-limit temporary not song count, no logs of raw tokens/emails/passwords |
| Privacy | history independent metadata, deleted/expired provider references, no audio capture, access after removal, no unintended guest history |

## UI and device tests
- Public join/login errors accessible; QR code actual join URL not display capability, no fabricated values.
- Singer 4 destinations, next-turn changes after priority, no preview, own controls only, no automatic API search per keystroke, retry/URL fallback, pending vs ack feedback.
- Host Create/Resume conflict, Manage/participate, settings; separate stop/skip confirmation; no room expiry/cap setting; close warning.
- TV distinct waiting/countdown/load/play/pause/buffer/score/error/recovery/blocked/idle/closed, unobstructed official player; D-pad focus/keyboard, safe area, contrast/reduced motion, long names/titles. Score exactly 5s authoritative, sound optional, label entertainment.
- Two+ separate browser contexts plus target TV; host disconnect while display alive; singer refresh after missed notices; reconnect and stale state; actual queue/command latency recorded.
- Actual TV/Cast compatibility protocol in integrations. No ad removal or unofficial streaming fallback.

## G01–G08 evidence checklist

| Gate | Evidence required | Status |
|---|---|---|
| G01 TV | Device model/browser test of official embed and presentation | Pending |
| G02 Cast | Supported official playback and full required receiver experience with verified auth | Pending |
| G03 playback | Actual user activation/end/error/pause/recovery and ads behavior | Pending |
| G04 authorization | Secure direct URL/receiver exchange, revocation/transfer/watchdog | Pending |
| G05 realtime | Multi-client transactional race and reconnect test evidence | Pending |
| G06 policy/quota | Current official policies reviewed for actual project, quota/cache/rights/hosting approved | Partial research only; no project validation |
| G07 identity | Browser recovery, removal/rejoin and RLS role tests | Pending |
| G08 presentation | Countdown/score duration, sound authorization, accessibility and optional wake lock actual test | Pending |

Document test ID, build/commit, target device/environment, data fixture, steps, expected/actual, result, evidence, limitations and follow-up. No fabricated pass. Release only after all dependent gates resolved or owner-approved scope revision.

## Phase acceptance
Phase 0 only core scaffold install/dev render/Tailwind/shadcn/lint/typecheck/build. Do not install test frameworks or external integrations in Phase 0. Subsequent phase add tests for its own behavior and required prerequisites. Later unit/component, PostgreSQL integration, Playwright multi-context and device tests. Production migration/credentials/deployment require separate owner authorization. Stop after each phase actual verification.
