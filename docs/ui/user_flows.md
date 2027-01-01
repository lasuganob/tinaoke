# Tinaoke Application — User Flows

Version: 0.2.0 | Status: Draft interaction flows for owner review | Date: 2026-12-30

## 1. Purpose and authority

Document end-to-end journeys across host, singer, display and authoritative backend. These are UX/interaction sequences, not final domain state machines or API contracts. Approved decisions remain unchanged; route paths, exact screen layout and unresolved edge behavior remain proposed/TBD.

Sources: [decision register](../product/decision_register.md), [requirements](../product/requirements.md), [feature scope](../product/feature_scope.md), [UI/UX standards](../../UI_UX_STANDARDS.md), [routes](routes.md), [screen specifications](screen_specifications.md).

Every mutation must be authorized and acknowledged by the canonical backend. Failure to receive a response is not success; retry must not unintentionally duplicate a reservation or performance. Realtime updates reconcile clients without changing the authoritative ordering logic. No code or technical feasibility test is implied by this document.

## 2. Flow overview

```mermaid
flowchart TD
  A[Host signs in] --> B{Active room exists?}
  B -->|Yes| C[Resume room]
  B -->|No| D[Create named room with defaults]
  D --> C
  C --> E[Share code or QR]
  C --> F[Host approves the TV browser request]
  E --> G[Singer enters name and color]
  G --> H[Search or paste YouTube URL]
  H --> I[Reserve or priority reserve]
  I --> J[Pending queue]
  F --> K[Host explicitly starts]
  J --> K
  K --> L[Announce committed singer]
  L --> M[Official YouTube playback]
  M -->|Confirmed natural end| N{Scoring enabled and eligible?}
  N -->|Yes| O[Reveal entertainment score for 5 seconds]
  N -->|No| P{Pending songs?}
  O --> P
  P -->|Yes| L
  P -->|No| Q[Wait for reservation and ready TV]
  Q --> L
  C --> R[Host confirms permanent closure]
  R --> S[Read-only session history]
```

The host may create and share before a TV is available. The display and reservation flows can occur in parallel. Start must not pretend successful without actual authorized playback capability. Error/recovery branches below supplement this happy path.

## 3. Flow catalog

| ID | Flow | Primary participants | Screens | Trace |
|---|---|---|---|---|
| F01 | Host authentication | Host | PUB-01–04, HST-01 | AUTH-001 |
| F02 | Create or resume room | Host | HST-01–03 | ROOM-001–006 |
| F03 | Invite and join | Host, singer | HST-05, PUB-05, SNG-01 | ROOM-003, SINGER-001–004 |
| F04 | Host participates | Host | SNG-02/05, HST-03 | SINGER-007 |
| F05 | Connect TV browser with host approval | Host, display | HST-04, TV-01 | DISP-001–003/007 |
| F06 | Search and reserve | Singer, host | SNG-02/03/04, SH-01 | MEDIA-001–007, QUEUE-001–009 |
| F07 | Reprioritize, reorder, remove | Singer, host | SNG-03/04, HST-03 | QUEUE-002–009 |
| F08 | Start and automatic advancement | Host, display, singers | HST-03, TV-01–07/11, SNG-01 | PLAY-001–003/012, SCORE |
| F09 | Pause, resume, restart | Host, display | HST-03, TV-03–06 | PLAY-001 |
| F10 | Stop own song vs host skip vs Stop session | Host, current singer, display | SNG-04, HST-03, SH-02–04 | PLAY-004–006 |
| F11 | Video failure, host present/absent | Host, display | SH-06, TV-08 | PLAY-008–011 |
| F12 | Display interruption or transfer | Host, display | SH-07/08, HST-04, TV-09 | PLAY-007, DISP-002–005 |
| F13 | Singer/host temporary disconnect and recovery | Singer, host, display | SNG-01–04, HST-03 | SINGER-004, PLAY-008 |
| F14 | Explicit leave/removal | Singer, host, display | HST-05, room shell | SINGER-005–006 |
| F15 | Change settings | Host | HST-05, TV-02/07 | PLAY-002, SCORE-002–003 |
| F16 | Close session and history | Host, singer, display | SH-05, TV-12, HST-06/07 | ROOM-007–009, HIST |
| F17 | Quota, autoplay and systemic interruption | Host, singer, display | SNG-02, TV-10/09, HST-03 | MEDIA-004/006, PLAY-011 |

## 4. Detailed journeys

### F01 — Host authentication

**Preconditions:** public landing or protected host route. Host uses email/password. Registration/verification/recovery policy TBD-013.

1. Host selects Host a session or Sign in (PUB-01).
2. If authenticated, verify session and open dashboard; otherwise PUB-02.
3. Host supplies email/password; show pending submit.
4. On success open HST-01 (or safe authorized intended destination).
5. If credentials incorrect or auth unavailable, show safe error; preserve appropriate form state.
6. Registration/recovery entries lead to PUB-03/PUB-04 only after exact auth flow defined; never claim account created/reset without provider response.

**Acceptance:** an unauthenticated or non-owner cannot access host management or closed-room history. No additional auth provider assumed. Do not force singers through this flow.

### F02 — Create or resume room

**Preconditions:** registered, authenticated host.

1. Load authoritative active room state in HST-01.
2. If existing active room, surface Resume; do not create second.
3. If none, select Create, supply room name (HST-02) and confirm.
4. Backend validates and atomically creates at most one active room for host. Room code generated; approved defaults reset (5-second countdown, scoring enabled, sound enabled).
5. Navigate to HST-03 and display invite context.
6. If concurrent create conflict, refresh and resume existing room.
7. Room remains active until manually closed; no inactivity expiry.

**Postcondition:** active room, initially idle until host explicitly starts; host may invite/connect display in either order. Name constraints and code generation TBD-006/domain.

### F03 — Invite and join

1. Host opens invite in HST-05, shares room code or QR join URL.
2. Singer enters code in PUB-05 or scans QR (code prefilled).
3. If valid recovered room identity on same browser, restore and navigate Home without requiring new name.
4. Otherwise singer enters name (2–24, unique in room, locked after join) and selects color; shared colors allowed.
5. Submit; backend validates room/membership and authorizes room-scoped identity.
6. Success → SNG-01, show name/color and actual connection. Failure → retain form; errors for invalid/closed room, invalid/duplicate name, connectivity.
7. No room access after intentional removal unless rejoin policy explicitly permits.

**Postcondition:** valid singer membership; no registered guest account needed. QR is never a display credential. Normalization, credential persistence and rejoin TBD-007/011/014.

### F04 — Host participates as singer

1. Owner browses shared singer screens, retaining Manage entry.
2. Before first personal reservation, if no valid room singer identity, show SNG-05.
3. Host chooses name/color subject to room uniqueness/name length and lock.
4. On accepted identity, return to intended reservation (proposed preserved context); do not duplicate submit or bypass duplicate warning.
5. Host may now reserve and use own-singer actions while keeping host permissions.
6. Cancel setup leaves queue unchanged and allows owner to manage.

**Acceptance:** administration does not require choosing singer name. Host login is not another singer credential and no separate login needed.

### F05 — Connect display

**Preconditions:** active room and reachable HTTPS origin. Hardware checks remain under G01/G03/G04.

1. Host opens HST-04 and copies the short URL ending in `/room/[code]/display`.
2. On the TV, choose **TV Display** on the homepage, enter the room code and confirm, or open the direct URL. A new browser requests access and shows “Waiting for host approval”.
3. The host reviews the request time and available browser/device hints, then chooses Approve or Decline. No pairing code is needed.
4. Always require approval for a new display. If a display is already active, apply the transfer warning and confirmation in F12 before revoking it.
5. Approval automatically connects only the requesting browser. Show TV-01 after readiness. The host must press Start initially and after host Stop.
6. Decline or expiry leaves any current display unchanged. Offer a fresh request. A host reconnect refetches pending requests.
7. If local activation needed for player, display offers activation per F17.

**Acceptance:** only the approved TV obtains playback authority. A copied URL can request access but cannot transfer ownership.

### F06 — Search and reserve

```mermaid
flowchart TD
  A[Open Search] --> B{Input method}
  B -->|Song or artist| C[Explicit search submit]
  B -->|YouTube URL| D[Validate URL and resolve permitted metadata]
  C --> E{Results available?}
  E -->|No or error| F[Empty state or retry; URL fallback]
  E -->|Yes| G[Select Reserve or Priority]
  D -->|Valid| G
  D -->|Invalid| F
  G --> H{Valid singer identity?}
  H -->|Host needs identity| I[Choose name and color]
  I -->|Success| J[Check exact video ID duplicate]
  H -->|Yes| J
  J -->|Duplicate| K[Warn and confirm]
  K -->|Cancel| L[No mutation]
  K -->|Confirm| M[Submit authorized reservation]
  J -->|Not duplicate| M
  M -->|Normal| N[Append pending]
  M -->|Priority| O[Insert first pending]
  N --> P[Reconcile queue and notify]
  O --> P
```

1. Search only on Enter or Search; do not auto-query per keystroke. Use compliant cache and official APIs, handle quota with URL fallback.
2. Result shows title/channel/thumbnail/duration where available; no preview.
3. Select Reserve or Priority. If duplicate exact video ID, require explicit confirmation for either intent; duplicate comparison scope TBD-015.
4. Canonical mutation appends or inserts at first pending; preserve committed/current performance.
5. Return actual position/acknowledgment and update all members' views. On transient failure, reconcile before retrying.
6. Repeated intentional reservations allowed; network retransmission is not intentional duplicate. No reservation-count limit.

**Example:** X announced; [A, B, C] pending. Priority D → X stays announced; [D, A, B, C]. Duplicate warning only based on exact ID, not normalized title.

### F07 — Existing queue actions

**Singer:** SNG-03/04 → select own pending reservation → Priority (immediate with feedback) or Remove → canonical commit → reconcile positions. May reprioritize repeatedly. Removal confirmation/undo treatment proposed only; don't implement undo without domain decision.

**Host:** HST-03 → drag/reorder or accessible alternatives, prioritize/remove any pending → server validates order/membership/state → receipt and refetch if conflict. No manipulation of committed row.

**Simultaneous actions:** server transaction ordering proposed; do not overwrite entire list from stale client. Latest committed priority moves to front, ties/conflicts TBD-016. Recalculate and dismiss outdated next-turn alerts. No priority cap or fairness mechanism.

### F08 — Start, perform, score and advance

**Preconditions:** host Start requested, active room, authorized display, eligible pending song and required player readiness. State enablement TBD-017/018.

1. Host presses Start from idle/ready (HST-03).
2. Select first pending song canonically as committed performance; TV-02 announces singer/song with 3–10-second countdown (default 5).
3. Priority/reorder affects pending queue only; announced singer stays locked.
4. TV-03 loads and TV-04 reports actual playback; no fabricated progress.
5. Singers see current performance, next turn; current singer has Stop My Song action.
6. Confirmed natural end triggers authoritative advancement sequence once.
7. If scoring enabled and eligible, generate stored entertainment score and reveal TV-07 for 5 seconds, optional celebration sound (default enabled); score eligibility timing TBD-010. Random scores are not measured vocals.
8. If score disabled or ineligible, no fake score; continue transition.
9. If pending songs exist, commit next and repeat countdown. Otherwise TV-11 idle.
10. After the queue runs out, automatically repeat the countdown when a pending reservation and ready approved display are both available.

**Approved distribution:** 70–79 3%, 80–84 7%, 85–89 20%, 90–94 35%, 95–99 33%, 100 2%. One stored score per completed eligible performance is proposed integrity convention, not yet a final scoring contract.

**Acceptance:** duplicate ENDED/reconnect does not double-advance/regenerate. Playback does not stop because singer browses. Countdown/score timers use authoritative state; exact timer ownership TBD-018.

### F09 — Pause, resume, restart

1. Host selects appropriate action in HST-03; show command pending.
2. Authorized display executes official player method.
3. Backend validates acknowledgment and updates state.
4. TV-05 paused, resume → playing, restart → beginning of current song. Exact restart/countdown/allowed-state behavior TBD-017.
5. If command fails or display disconnected, show error/recovery rather than optimistic success.

**Acceptance:** pause/buffering are not completion; no change to pending order; control state reflects actual acknowledgment. No arbitrary singer control of another singer's song.

### F10 — Three different stop/skip intents

| Intent | Initiator and confirmation | Current reservation | Queue afterwards | Next playback |
|---|---|---|---|---|
| Stop My Song | Current singer, SH-02 | Mark stopped | Pending preserved | Automatically advance if pending; otherwise idle |
| Skip current | Host, SH-03 | Mark skipped | Pending preserved | Automatically advance if pending; otherwise idle |
| Stop session playback | Host, SH-04 | Return unfinished reservation to first pending | Current returned in front, remaining order retained | Idle; explicit Start later, restart from beginning |

All cancellations of confirmation dialogs leave playback unchanged. No entertainment score proposed for stopped/skipped or returned unfinished song; formal eligibility TBD-010. Stop during scoring/countdown/error and stale race with ENDED TBD-017; do not replay completed score or resurrect terminal records by default.

**Example:** X plays; pending [A,B]. Singer Stop → X stopped, A next; Host Skip → X skipped, A next; Host Stop session → [X,A,B] pending, idle. Each case independent.

### F11 — Video failure policy (BR04 exception)

```mermaid
flowchart TD
  A[Detect song failure] --> B[Show visible error]
  B --> C{Host present per authoritative policy?}
  C -->|Yes| D[Host Retry or confirm Skip]
  C -->|No| E[Start resolved timeout policy]
  E --> F{Host returns before timeout?}
  F -->|Yes| D
  F -->|No; timeout elapsed| G[Auto-skip if still eligible]
  D -->|Retry| H[Retry current song]
  D -->|Confirm Skip| I[Advance or idle]
  G --> I
```

1. Authorized display reports song-specific failure, not presumed finish. Show TV-08 and host SH-06.
2. Host present → allow retry or confirm skip; no unconditional auto-skip.
3. Host absent → approved auto-skip after timeout exception. Timeout duration, authoritative host presence, grace period and reconnect behavior remain TBD-001/002. The diagram's returned-host branch is a proposed reconciliation safeguard pending those decisions, not a finalized algorithm.
4. Retry current; confirmed skip or valid automatic skip advances once (or idle).
5. Record failure reason if supported; score eligibility proposed no score for failures, TBD-010.
6. System-wide outage, display interruption or autoplay blockage is not ordinary failed-video timeout; safeguards against draining queue TBD-012/018.

**Acceptance:** no invented timeout or misleading countdown. Host disconnection alone continues healthy playback. No silent skip when host present. If timeout action races with retry/return/close, authoritative domain contract must settle safely.

### F12 — Display recovery and transfer

**Unexpected display loss:**
1. Mark connection uncertain/recovering; preserve queue, current performance not assumed ended.
2. Reconnect/reauthorize display, recover canonical state.
3. Host sees SH-07, chooses restart or skip current interrupted song.
4. Authorized executor performs chosen action; stale event cannot advance newer song. Exact behavior if host absent awaiting recovery remains TBD-018, not BR04 general auto-skip.

**New display request:**
1. Host sees SH-08 with current/requested display context where known.
2. Cancel → old ownership remains.
3. Confirm → atomically transfer authority, invalidate stale executor, stop old playback where possible.
4. If interrupted while playing, enter recovery and host picks restart/skip, preserve queue.
5. Only actual acknowledged new display reported active.

**Acceptance:** one display, no duplicate playback execution from accepted events; leases/fencing and ability to stop disconnected old device require G04/TBD-003/004. No guaranteed instant physical stop on unreachable device.

### F13 — Temporary disconnect and refresh

**Singer:** refresh/browser close/phone lock/network loss is not explicit leave. Keep identity and all pending. When back in same browser/room, authenticate room credential, refetch canonical snapshot, restore SNG pages and positions. If removed/closed while offline, show authoritative terminal state, deny mutation.

**Host:** disconnect while healthy display remains connected → automatic playback continues, scoring/advance where applicable. Return → same active room with canonical current state. If song error while absent, F11. No room expiry, no automatic close.

**Display:** connection loss → F12 recovery, not presumed completion. Realtime reconnect must reconcile events/snapshot; show stale status until verified. Exact host presence timer, session lifetime and cross-device credential recovery TBD-002/007/018. Do not imply identity recovery across a different browser.

### F14 — Explicit leave and host removal

1. Singer invokes Leave Room, or owner selects Remove Singer in HST-05. Proposed confirmation explains affected reservations.
2. Authorize actor and member; explicitly cancel all pending reservations for singer, revoke live membership.
3. If singer is currently performing, stop current song, mark outcome according to domain contract, advance pending queue (BR02). If none, idle. Countdown-specific departure TBD-017.
4. Update all connected clients and remove singer's live access; affected device → ended/removed message.
5. Cancel before confirmation leaves identity and reservations untouched (proposed confirmation pattern).
6. Rejoin, name reuse, host singer removal/leave handling TBD-011; never silently remove host's ownership or close room from singer action.

**Acceptance:** temporary disconnect not treated as leave. Preserve history/previously completed scores. No unauthorized re-entry via stale credential.

### F15 — Room settings

1. Owner opens HST-05; load current values.
2. Choose countdown (3–10 seconds), scoring toggle, sound toggle; validate and submit.
3. Acknowledge saved values; propagate to room/display.
4. When used, settings take effect according to future scoring/playback policy (proposed next song, TBD-010/017). Do not change live reveal/countdown unexpectedly without resolved rule.
5. New room starts with app defaults regardless of current changes.
6. Fixed rules remain fixed (unlimited reservations, all-singer priority, no expiry, duplicate confirm, one active display, five-second reveal).

### F16 — Close room and retained history

1. Owner selects End session from management, SH-05 explains permanent closure, pending cancellation, retained history.
2. Cancel → no state change.
3. Confirm → authoritative room closes, prevents joins/reservations/commands, cancels pending and retains records; active song/score outcome TBD-009.
4. Display shows TV-12 and stops execution; singer clients show session ended, no live actions.
5. Host opens HST-06/07 (proposed redirect) to read-only retained songs, singers and scores; cancelled records not completed.
6. Owner can create a new named room afterwards, defaults reset. Cannot reopen old room.

**Acceptance:** no automatic expiry, no deletion of history by room closure. Guest history access TBD-019. Physical display stop acknowledgment/revocation needs tested contract.

### F17 — Search quota, autoplay and systemic failures

- **Search quota:** explicit search returns quota error → show permitted cache data only if available and valid, otherwise URL fallback and appropriate retry guidance. URL fallback may itself need official API metadata; do not promise it always works. Current quota/cache limits TBD-005/G06.
- **Autoplay:** if player refuses autoplay, TV-10 shows local activation; retain current reservation and canonical state, notify host. Do not auto-skip on browser user-activation failure alone.
- **Temporary network/service outage:** show reconnect/retry, preserve queue; distinguish from song-specific unavailable video. Do not drain all pending reservations using repeated timeout skips. Bounds/classification TBD-012.
- **Unsupported TV:** show clear unsupported reason and prevent unverified ownership/play; isolate technical feasibility tests. Scope revision requires owner approval.

## 5. Scope-sensitive alternate paths

| Open issue | Where it affects flow | Required resolution |
|---|---|---|
| Failure timeout / presence (TBD-001/002) | F11/F13 | Exact duration, grace and return race |
| Display lease/authorization (TBD-003/004) | F05/F12 | Credential and stale executor contract |
| Provider cache/URL/quota (TBD-005) | F06/F17 | Verified compliant policy and fallback |
| Room code/name identity (TBD-006/007/011/014) | F02/F03/F04/F14 | Generation, credentials, normalization/rejoin |
| Visual values and screen details (TBD-008/020) | All routes/screens | Owner review, accessibility/device tests |
| Active closure (TBD-009) | F16 | Current song/reveal outcome |
| Score eligibility/settings (TBD-010) | F08/F10/F15 | Exactly-once, effective timing |
| Repeated failure guard (TBD-012) | F11/F17 | Outage, retry/autoplay policies |
| Auth recovery (TBD-013) | F01 | Verification, reset and redirects |
| Duplicate scope/reorder conflicts (TBD-015/016) | F06/F07 | Warning scope, atomicity and stale requests |
| State actions and timer owner (TBD-017/018) | F08–F12/F14/F15 | Transition matrix and recovery |
| History privacy (TBD-019) | F16 | Former-singer access/metadata policy |
| Operational throttles (TBD-021) | F02/F03/F06/F07 | Abuse protection without count limits |

## 6. End-to-end acceptance scenarios (proposed test plan)

| Scenario | Expected outcome | Linked flow |
|---|---|---|
| Registered host creates two rooms simultaneously | At most one active; resume existing | F02 |
| QR singer chooses already-used color and unique valid name | Join succeeds; locked name; no account | F03 |
| Host searches before becoming singer | Can browse/administer; identity required before first reservation | F04 |
| Same video reserved normal then priority | Warn, cancel creates nothing; confirmed priority first pending | F06 |
| Repeated priority while X announced | X unchanged; pending order canonical | F07/F08 |
| Host Stop and new reservations afterwards | X returned to front at stop; idle until explicit Start; later priority actions may reorder pending | F10 |
| Current singer stops; others cannot stop it | Confirmed stopped outcome; advance; unauthorized attempt denied | F10 |
| Healthy display and disconnected host | Continue natural end/score/advance | F13 |
| Song fails with host present, then absent | Retry/confirmed skip when present; eligible absent timeout after resolved policy | F11 |
| Display transfer and stale old ENDED | Confirm transfer, recovery choice; stale event rejected | F12 |
| Refresh or close singer tab then reopen | Same browser identity and reservations preserved | F13 |
| Explicit leave or host remove current singer | Cancel pending, stop active, advance | F14 |
| Scoring disabled, then new room | No score reveal when disabled per resolved timing; next room defaults enabled | F15 |
| Close while pending, read history | Cancel and retain pending; permanently closed; no new mutations | F16 |
| Unsupported TV browser / quota exceeded / autoplay blocked | Honest feedback and recovery instructions | F05/F17 |

Do not execute or mark these tests passed until relevant domain and technical contracts exist and actual testing is performed.

## 7. Sign-off and handoff

Review proposed routes, content hierarchy, dialogue semantics, screen navigation and display states. The next documentation track is deterministic business rules and playback lifecycle, not immediate feature implementation. Resolve unanswered items at their assigned stage; do not choose timeouts, score timing, credential strategy, exact routes or state-specific controls by inference. Keep Phase 0 base-template-only scope unchanged.
