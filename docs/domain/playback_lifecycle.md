# Playback Lifecycle and Command Contract

Version: 0.3.0 | Status: Proposed deterministic state machine; implementation gated

Approved sources D13–15, UX07/09/12/13/22/39–45, BR04–06/10. All detailed phase names, timers/control enablement, error classification and clearing model are proposals P01–04, P10/12/17/18. No timers have been approved except 3–10-second announcement (default 5) and 5-second score reveal.

## Phase 11 local implementation

Owner approval covers P01/03/04/10/12/17/18 and the 30-second command deadline for local work. Migration 0009 provides three entry points.

- Authenticated playback_control accepts READ and human actions. READ projects actor-specific permissions and a context containing epoch, generation, attempt, phase and pending command ID. Echo the exact context and a fresh UUID request for a control. Keep both unchanged for a network retry. Only the verified owner may decide TV access or confirm transfer.
- The approved TV flow requires host approval before server-only playback access. Bind the session to the requesting browser with a secure cookie. POLL includes heartbeat=true every 10 seconds. Match displayId to the host request before approving transfer. Pending displays cannot execute. Report READY only after the player is clear. Bind callbacks to the issued context and a stable request UUID. Confirmed VIDEO_REMOVED, VIDEO_PRIVATE, EMBED_DENIED and VIDEO_UNAVAILABLE are video-specific. Other errors enter recovery. Actual provider mapping and local lease watchdog still require TV validation.
- Server-only reconcile_playback evaluates one room using database time. Display polls also evaluate due work. No scheduler is installed. Without calls, due transitions wait. Expired leases cannot renew. A host returning through room_sync clears any error deadline in the same transaction.

Physical playback, TLS exchange, display presentation and device tests remain pending. The engine persists a single eligible score using the existing database draw function. Phase 13 presentation uses the stored result and original reveal deadline.

## 1. State model

One room playback row: phase, sequence_running, current_reservation_id (nullable), current_attempt_id (nullable), display_epoch, generation (monotonic per transport target), command seq, phase_deadline (server timestamp), continuation, pending transport command (nullable), failure streak, reason. Connectivity separate: host present derived from heartbeats, display authority lease, client connectivity. Player reports physical state; server owns logical state.

| Phase | Current reservation | Semantics |
|---|---|---|
| IDLE | none | sequence_running=false. Require Start unless waiting for a drained queue to refill |
| COUNTDOWN | committed | locked performance; deadline from captured duration |
| LOADING | committed or playing (retry/restart) | transport load requested, await actual start |
| PLAYING | playing | confirmed player started |
| PAUSED | playing | acknowledged pause |
| BUFFERING | playing or committed | player buffering; no advance |
| BLOCKED | committed or playing | autoplay activation required; no automatic failure skip |
| ERROR | committed or playing | confirmed video-specific failure; current held |
| RECOVERY | committed or playing, or none | display/system interruption or safeguard hold; queue intact |
| SCORING | completed | score stored, 5-second absolute reveal deadline, no unfinished current |
| CLEARING | none | terminal/return already committed, wait for physical stop acknowledgement or safe lease invalidation |
| CLOSED | none | room closed; all authority revoked |

`continuation` = idle, advance or null; used only CLEARING and RECOVERY with no current. A generation increments on load/reset, terminal intent, recovery/transfer, or stop, invalidating earlier callbacks. Each execution attempt has unique ID and ordinal. Retry/restart creates fresh attempt on same reservation; close old attempt with reason; do not return reservation to pending unless Stop session. Current committed may stay committed until first player PLAYING; once reservation has started it may remain playing across retries without implying actual physical playback; phase describes transport. On SCORE current is completed and not counted as unfinished.

## 2. Main transitions (proposed)

| From | Trigger and guard | Atomic state / follow-up |
|---|---|---|
| IDLE | POLL or TICK, resume_on_reservation, pending head and ready display | Commit head once under the room lock, reset flag and start COUNTDOWN |
| IDLE | Owner Start, pending exists, valid display ready | sequence_running=true; commit_next → COUNTDOWN; otherwise reject DISPLAY_REQUIRED or INVALID_STATE |
| COUNTDOWN | Authorized due tick at server deadline | LOADING; issue new generation LOAD with exact video ID/attempt |
| LOADING/BLOCKED/BUFFERING | Matching authorized PLAYING | mark attempt started if first; reservation playing; PLAYING, clear deadline/transport pending |
| PLAYING/LOADING | matching BUFFERING | BUFFERING, keep reservation, no advance |
| BUFFERING | matching PLAYING/PAUSED | reflect actual state (paused only if attempt has started) |
| PLAYING/BUFFERING | authorized pause request + matching acknowledgment | PAUSED; no queue change |
| PAUSED | owner resume request + matching PLAYING | PLAYING |
| LOADING/BUFFERING/PAUSED/PLAYING | matching autoplay blocked | BLOCKED; keep current, prompt local activation (no skip timer) |
| Started current in PLAYING/PAUSED/BUFFERING | matching ENDED, no terminal intent already committed | completed, close attempt, score if snapshot eligible; SCORING or advance |
| SCORING | due tick after 5s, current score already stored | clear pointer; commit_next or IDLE |
| COUNTDOWN/LOADING/PLAYING/PAUSED/BUFFERING/BLOCKED/ERROR/RECOVERY with unfinished current | authorized skip, stop own playing, host Stop session, leave/remove as applicable | commit logical terminal or requeue once; generation++; CLEARING; issue STOP/CLEAR |
| CLEARING | authorized matching cleared ack, or old executor revoked and new display verified stopped | continuation idle → IDLE; advance → commit_next if display available; otherwise RECOVERY without current, continuation advance |
| LOADING/PLAYING/etc | confirmed video-specific error from current attempt | ERROR, hold current, set failure reason, evaluate absence timeout |
| ERROR | owner retry, within approved retry bounds | end old attempt, create new attempt, LOAD from beginning; LOADING |
| ERROR | owner confirmed skip or valid absent-host due tick | failed per proposed P12/17, CLEARING advance |
| Active unfinished | display lease expired or confirmed transfer or systemic interruption | revoke/rotate as appropriate, invalidate generation, RECOVERY current held |
| RECOVERY unfinished | owner restart (display ready) | close old attempt interrupted, fresh attempt, COUNTDOWN; preserve captured settings P10 |
| RECOVERY unfinished | owner confirm skip | skipped; CLEARING advance |
| RECOVERY no current | authorized display returns; owner confirms continue if continuation advance | CLEARING/commit_next after stop check; no resurrection |
| SCORING | display disconnected | retain completed score/deadline; no next start without valid display; after due, RECOVERY with continuation advance if queue remains, else IDLE |
| any active phase | owner close room | CLOSED atomically per room_lifecycle.md; stop command best effort, revoke epoch |
| any | stale attempt/epoch/generation or invalid event | reject/no state change |

Server never transitions on a local timer alone; due request must satisfy database time and phase/epoch guards. Initial local user activation may be necessary (BLOCKED); display local activate is not permission to independently choose video or change queue. The TV hides transport controls and disables player keyboard shortcuts. Continue reporting actual pause and resume events from the browser. Verify hardware keys under G03. Natural end only accepted from a started attempt in listed phases, never loading/countdown.

## 3. Control eligibility (P17)

| Command | Eligible phase(s) | actor / effect |
|---|---|---|
| Start | IDLE | Owner, pending+display ready |
| Pause | PLAYING, BUFFERING if started | Owner; issue command; phase changes on ack |
| Resume | PAUSED | Owner; ack required |
| Restart | PLAYING, PAUSED, BUFFERING, BLOCKED, LOADING | Owner; new attempt from beginning, no new reservation; proposed COUNTDOWN before load |
| Skip | COUNTDOWN, LOADING, PLAYING, PAUSED, BUFFERING, BLOCKED, ERROR, RECOVERY unfinished | Owner confirmed; ERROR outcome failed proposed, otherwise skipped; CLEARING advance |
| Stop My Song | PLAYING/PAUSED/BUFFERING/BLOCKED if started and current singer owns | Singer confirmed; terminal stopped, CLEARING advance |
| Stop session | COUNTDOWN, LOADING, PLAYING, PAUSED, BUFFERING, BLOCKED, ERROR, RECOVERY unfinished | Owner confirmed; return current to queue, CLEARING idle |
| Stop session | SCORING | Owner confirmed; retain completed score, stop reveal, CLEARING idle; no requeue |
| Stop session | CLEARING/RECOVERY no current | Owner confirmed, change continuation to idle, no requeue |
| Retry | ERROR | Owner, bounded retry policy P12 |
| Recover Restart/Skip | RECOVERY | Owner; restore queue, restart or skip unfinished; no current → confirm continue or stop |
| Leave/remove | membership actor as approved | During current unstarted committed cancel; started unfinished stop; clear then advance; cancel own pending collectively |
| Close | any active | Owner confirmed, terminal closure |

Controls not listed reject INVALID_STATE. While transport command pending, new pause/resume/restart requests may reject COMMAND_PENDING; terminal stop/skip/close supersede by new generation. Host Stop during countdown is P17 proposed: returns committed to front; next start creates new attempt. Host restart or retry settings snapshot remains unchanged for same reservation commitment; returned reservation gets fresh settings on recommit.

## 4. Failure policy and timeout

- Classify provider error with evidence as song-specific vs transient/network/systemic/autoplay/display lost. Classification, retry bounds and repeated error guard P12 need approval and G03. Uncertain errors conservatively RECOVERY/BLOCKED, not auto-skip eligible.
- ERROR: host present (P02) -> retry or confirm skip, no automatic skip. Host absent continuously (P01 proposed 30s) -> persist deadline. Host returns before mutation -> clear deadline; if absent again establish new deadline. Trusted reconciler checks host presence and deadline under room lock and same current attempt/revision, no firing after closure, retry, transfer or host return.
- Proposed P12 circuit breaker after 3 consecutive song failures freezes sequence in RECOVERY, even if host absent, to avoid draining queue. This is an explicit additional exception requiring owner approval; without approval production auto-skip implementation remains blocked. Retry at most 2 manual retry requests per reservation chain, reset on new reservation; restart/recovery cannot bypass failure retry limit by relabeling retry. Reset consecutive failure streak on confirmed natural completion or explicit owner-authorized reset through retry/recovery.
- A failed video gets no score under P10. Record machine reason, sanitized diagnostic and terminal result. No raw secrets. Do not count ad duration, buffering, pause, timeout or host disconnect as ENDED.
- Host disconnect alone: healthy authorized display continues; no room or sequence stop.

## 5. Command delivery and races

Logical terminal intent commits under room lock BEFORE issuing physical CLEAR/STOP; invalidate generation. If accepted ENDED committed first, later skip/stop for old attempt rejected STALE_PERFORMANCE; if terminal command committed first, later ENDED rejected, no score. Return-to-queue same reservation fresh attempt ID next time. Pause/resume logical phase only changes on current-generation actual acknowledgment; report pending separately.

CLEARING is a barrier: no new video until current authorized executor acknowledges silence/clear (or lease revoked and newly authorized executor verifies cleared). No guarantee of immediate physical stop of an offline old display; client watchdog stops when lease expires, and old callbacks are invalid. If no valid display after terminal intent, preserve settled outcome and continuation; recovery must never requeue/create score for settled result. Host close is stronger: terminal room immediately; send stop best effort, revoke; no automatic continuation.

Command envelope: room, display ID/epoch, generation, attempt ID when applicable, sequence, command ID, type, payload, issued_at/deadline. Ack/event includes matching context, unique event ID, actual result. Stale out-of-order and duplicate packets do not mutate twice. Only command-specific acknowledgment can settle pending command. Start/clear/load/score ticks are authorized, server checks absolute time. Server reconciler (P18) for lease/timeouts; no process-local scheduler dependency.

## 6. Sequence examples

- Natural ENDED, score enabled → completed + one score → SCORING 5s → commit next or IDLE.
- Singer Stop while playing → stopped + clear → next countdown or idle.
- Host Stop → same reservation first pending + clear → IDLE; later Start picks current first pending.
- Recover after old device ended but event absent → do not infer completion; owner restart/skip; stale event ignored.
- Queue empty after score → IDLE. Set `resume_on_reservation` when advancement finds no pending head, including after a skip or singer stop. Host Stop bypasses advancement and leaves the flag false.
- ERROR while host present → retry/confirmed skip. Host absent and timeout valid -> failure terminal, advance after clear, unless approved systemic guard.

See [scoring](scoring_rules.md), [display ownership](../architecture/display_ownership.md), [realtime](../architecture/realtime_sync.md), [tests](../testing/acceptance_tests.md). All proposed state/action semantics require owner review; integration gates untested.
