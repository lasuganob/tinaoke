# Verification and Acceptance Plan

Version: 0.3.0 | Status: Planned, not executed

Trace [requirements AC-01–16](../product/requirements.md), [decision gates G01, G03–G08](../product/decision_register.md), [proposed parameters](../product/implementation_parameters.md), [user flows F01–F17](../ui/user_flows.md). All tests are specifications; no code, migrations, actual device tests or passing claims. Unit and DB integration tests can use controlled fake provider events and deterministic clock/RNG; actual YouTube/TV behavior needs physical POC. Use authorized media if real playback test later; do not download protected video/music.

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
| T31 | queue empties, later reserve | Wait for a ready approved display, then start one countdown even if POLL and TICK race. Repeat with scoring on and off. Initial queue and reservations after host Stop wait for Start |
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
| Display | Copied URL, pending access denial, wrong browser, non-owner decision, expired or replayed approval, concurrent decisions, rejected replacement, confirmed transfer, stale event, actual watchdog |
| Idempotency | body mismatch same key, stale epoch, stale attempt, old clear ack, duplicated event and timeout/close race |
| Input/abuse | forged URL host/port/userinfo, SSRF rejection, explicit search, rate-limit temporary not song count, no logs of raw tokens/emails/passwords |
| Privacy | history independent metadata, deleted/expired provider references, no audio capture, access after removal, no unintended guest history |

## UI and device tests
- Public join/login errors accessible; QR code actual join URL not display capability, no fabricated values.
- Singer 4 destinations, next-turn changes after priority, no preview, own controls only, no automatic API search per keystroke, retry/URL fallback, pending vs ack feedback.
- Host Create/Resume conflict, Manage/participate, settings; separate stop/skip confirmation; no room expiry/cap setting; close warning.
- TV distinct waiting/countdown/load/play/pause/buffer/score/error/recovery/blocked/idle/closed, unobstructed official player; D-pad focus/keyboard, safe area, contrast/reduced motion, long names/titles. Score exactly 5s authoritative, sound optional, label entertainment.
- Two+ separate browser contexts plus target TV; host disconnect while display alive; singer refresh after missed notices; reconnect and stale state; actual queue/command latency recorded.
- Actual TV compatibility protocol in integrations. No ad removal or unofficial streaming fallback.

## Validation evidence checklist

| Gate | Evidence required | Status |
|---|---|---|
| G01 TV | Device model/browser test of official embed and presentation | Pending |
| G03 playback | Actual user activation/end/error/pause/recovery and ads behavior | Pending |
| G04 authorization | First approval and decline, browser binding, revocation, transfer and watchdog | Pending |
| G05 realtime | Multi-client transactional race and reconnect test evidence | Pending |
| G06 policy/quota | Current official policies reviewed for actual project, quota/cache/rights/hosting approved | Partial research only; no project validation |
| G07 identity | Browser recovery, removal/rejoin and RLS role tests | Pending |
| G08 presentation | Countdown/score duration, sound authorization, accessibility and optional wake lock actual test | Pending |

Document test ID, build/commit, target device/environment, data fixture, steps, expected/actual, result, evidence, limitations and follow-up. No fabricated pass. Release only after all dependent gates resolved or owner-approved scope revision.

## Phase acceptance
Phase 0 only core scaffold install/dev render/Tailwind/shadcn/lint/typecheck/build. Do not install test frameworks or external integrations in Phase 0. Subsequent phase add tests for its own behavior and required prerequisites. Later unit/component, PostgreSQL integration, Playwright multi-context and device tests. Production migration/credentials/deployment require separate owner authorization. Stop after each phase actual verification.

## Phase 13 manual checks (G08)

- Run the local PostgreSQL suite and node tests/display.mjs. The database test checks both endpoints for each bucket and 100,000 random draws against five standard deviations per band. The display simulation checks player teardown, sound and repeated polling.
- On the idle TV, press a key or click before starting. With scoring and sound on, finish a song naturally. Confirm a readable entertainment label, one score for five seconds, one short sparkle between songs and normal advancement.
- Verify the same score appears in the correct singer's My Songs and is absent for a different singer. Reload during reveal and check that the deadline and score persist without replaying sound.
- Change sound during a committed song. Verify the next commitment uses the new preference. Disable scoring and verify the next song advances without a reveal or sound. Check Skip, Stop and failed songs do not receive scores.
- Verify readable contrast, reduced motion, silent fallback when audio is blocked and no overlap with the official player.

## Phase 12 TV checks

After migration 0012 run `node tests/tv-request.mjs` and `node tests/display.mjs` plus the PostgreSQL suite. Verify the first request always waits, the same browser can resume an approved lease, old links grant no access, and a decline or expiry requires explicit retry. Check that the eleventh new request within one minute is throttled while polling a pending request remains available.

Run `node tests/display.mjs` on Node 24 for the simulated player and the PostgreSQL suite in supabase/README.md for authorization. Record actual hardware results separately in docs/integrations/tv_browser.md.

- Open `/room/WWRUSD/display` using an active room’s actual code. Verify waiting on the TV and an owner-only request with device hints and time. Decline and retry. Approve the new request and verify automatic connection, readiness and explicit Start.
- Copy the same URL to a second browser. Verify no private data or playback access while pending. Test expiry, wrong-room and non-owner decisions, duplicate approvals, host reconnect, closure and stale browser proof. Declining replacement must preserve the current TV. Confirming transfer must fence old events and hold unfinished playback for recovery.
- Check the join QR on a phone, remote focus, full screen fallback, text readability, hidden transport controls, disabled player keyboard shortcuts, unobstructed ads and initial activation. Use only authorized media.
- Confirm explicit host Start, countdown, loading, host pause/resume, buffering, autoplay block, natural end, score and next song. Verify Stop, Skip, Restart and empty queue behavior.
- Test removal, host disconnect, private or unavailable videos, retry, network loss past lease expiry, standby, reload, room closure and transfer. Confirm the old player stops and late callbacks cannot advance playback.

## Phase 11 playback checks

Run the standalone suite in supabase/README.md. The queue harness imports playback.mjs and uses separate PostgreSQL connections for a host and a simulated trusted executor. It exercises one-use claims, role restrictions, readiness, countdown deadlines, pause/resume acknowledgments, Skip versus ENDED, score eligibility, retry limits, host return, display transfer, stale clear events, singer ownership, failure holds, lease and command expiry and idle after exhaustion. The tests adjust fixture timestamps to cross deadlines. They do not prove real device activation, provider event mapping or physical silence.

## Phase 10 manual checks (G05/G07)

- Open active management in one browser and join in another. Confirm both connect and show host presence. Reserve, prioritize, cancel and reorder across browsers. Verify the other queue updates without Refresh.
- Take the singer offline, change the queue several times, then reconnect. Verify disconnected feedback, latest order, preserved identity and no duplicate rows. Repeat after backgrounding the tab.
- Open two management tabs. Close one and verify presence persists. Close both, leaving a host singer view open. After 30 seconds plus the next access check, expect Host away. Reopen management and verify recovery.
- Remove a singer while offline and reconnect. Verify protected content disappears and further edits fail. Repeat for closure and sign-out. Verify an unrelated account cannot read notices or snapshots.
- Record actual delivery and recovery timings. Polling can mask a broken publication, so verify WebSocket delivery independently.

## Progressive Web App checks

- Open the production build over HTTPS or localhost. Verify the manifest, icons and standalone launch at the home screen. Test installation on target phones.
- After the worker takes control, disconnect and reload a room URL. Expect a generic connection notice without prior room data. Reconnect and retry the same URL. Verify the server checks membership again.
- Run node tests/pwa.mjs to check worker request handling. Confirm no API writes, auth callbacks or YouTube requests receive the fallback.

## Mobile room management

At 320, 360, 390 and 412 CSS pixels wide, open an active room with a long invite URL. Verify Invite singers and Room settings stack without horizontal scrolling. Check the full link wraps, both copy buttons remain usable and the countdown slider and switches fit. At 1024px verify the cards sit side by side.

## Playback device label

Approve one display and verify Playback shows its browser hint. Open another request from a different browser. The active label stays unchanged until transfer. Verify the new label after transfer and no label after lease expiry and refresh. Verify host playback buttons show only icons with accessible names and 44px touch targets. Confirm TV approval actions retain visible labels.

## Immersive TV playback

- At 1280x720 and 1920x1080, check idle join QR, room code, next reservation and optional fullscreen. Verify countdown and enabled score reveal show the current and upcoming turns. Repeat with no next reservation.
- Confirm the iframe matches the viewport during loading, playing, pause and buffering without page scroll, overlays or clipped controls. Verify the frame stays mounted through pause and resume. Allow native letterboxing.
- Block autoplay and confirm Play on TV is reachable below the player. After activation, verify the player fills the viewport again. Check loss of connectivity, lease expiry and recovery on the target TV.

## Presentation-only display

- Verify host playback commands and current singer Stop my song. Test remote volume, initial activation and fullscreen. Record any Android TV media buttons still handled by the OS or browser.
- Observe a buffering event on Manage. The local timer starts while the TV is ready, clears on resume and resets for a later stall. Confirm no automatic restart, skip or score. Compare with loss of the display lease.

## Singing host stop controls

When the host is singing, verify Manage shows exactly one Stop playback button and the singer view shows only Stop my song. Cancel each confirmation and verify playback continues.

## TV Display from the homepage (UX30)

- Verify initial room code focus, Cancel and Escape returning to the trigger, and rejection of blank or malformed codes without navigation.
- Submit ' ab23cd ' with Enter and with Connect to room. Both open /room/AB23CD/display. Verify a fresh browser waits for host approval, just as with the direct link.
