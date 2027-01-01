# Tinaoke Application — Screen Specifications

Version: 0.2.0 | Status: Draft screens for owner review | Date: 2026-12-30

## 1. Scope and notation

This document defines the content, purpose, interaction responsibilities, state feedback and permissions of the future interfaces. Approved product behavior is preserved; exact layouts, copy, tokens, navigation implementation and optional presentation details remain proposed (TBD-008/020). It is not a pixel-perfect design, database schema, API contract or authorization to implement code.

Sources: [requirements](../product/requirements.md), [feature scope](../product/feature_scope.md), [decision register](../product/decision_register.md), [UI/UX standards](../../UI_UX_STANDARDS.md). See [routes](routes.md) and [user flows](user_flows.md) for routing and journeys. All references to sample names, songs, numbers or labels are illustrative, never live data.

## 2. Screen inventory

| ID | Screen/view | Context | Main purpose |
|---|---|---|---|
| PUB-01 | Landing | Public | Host, join or TV Display |
| PUB-02 | Host sign in | Public | Email/password login |
| PUB-03 | Host registration | Public | Register host, pending auth details |
| PUB-04 | Host recovery | Public | Request/reset access, pending auth details |
| PUB-05 | Join room | Public | Code/QR + singer name/color |
| HST-01 | Dashboard | Host | Create/resume, recent history |
| HST-02 | Create room | Host | Name and defaults |
| HST-03 | Control center | Owner | Playback, queue and display status |
| HST-04 | Connect display | Owner | Copy short URL, review requests, approve, decline or confirm transfer |
| HST-05 | Room settings, invite, singers | Owner | Configure and moderate |
| HST-06 | History list | Host | Retained rooms |
| HST-07 | Session details | Owner | Read-only songs/singers/scores |
| HST-08 | Account settings | Host | Account details/sign out, exact auth TBD |
| SNG-01 | Home | Room | Current song and personal turn |
| SNG-02 | Search | Room | Find and reserve |
| SNG-03 | Queue | Room | Shared pending order |
| SNG-04 | My Songs | Singer | Own queue/actions/scores |
| SNG-05 | Host singer setup | Owner | Name/color before reserving |
| TV-01–12 | TV presentation group | Authorized display | Join, display, playback, scoring, recovery |
| SH-01–08 | Shared dialogs/status | Scoped callers | Confirmations and error/recovery feedback |

## 3. Universal screen contract

Every screen with loaded data supports initial loading, success, empty (where meaningful), failure/retry and connection uncertainty. Mutations present pending feedback, then actual success/failure. State is canonical; do not show fake success, fabricated progress or queue position, green connection status before verification, or duplicate score after refresh. Server action authorization applies regardless of visible controls.

Approved visual direction: dark-only modern entertainment, violet/pink. Proposed semantic tokens, Geist/Outfit fonts, spacing, touch targets and breakpoints in UI_UX_STANDARDS.md remain TBD-008. Use shadcn/ui primitives, Lucide icons, accessible labels/focus, color plus text, sufficient contrast, reduced motion and TV remote navigation where supported. No proprietary copied interface or assets. Thumbnails only from permitted provider data; use neutral fallback. Layout suggestions below are draft.

### Shared room shell (proposed)

- Header: room name/code, singer name and selected color if relevant, verified connection status; host management entry only for owner.
- Content: page heading and functional actions; full list scroll area with safe space for bottom controls.
- Persistent now-playing bar: current song/singer, state, optional trustworthy progress. Own Stop My Song visible only when authorized current singer. No audio player on singer device.
- Bottom navigation: Home, Search, Queue, My Songs; desktop may adapt. Keep current destination indicated with text and icon.
- Notifications: in-app reservation feedback, highlighted next turn, turn-start, available score; update stale next-turn notification after queue order changes. No push or forced screen change.

### Shared UI test conventions

Check narrow phone and larger viewport, safe areas, keyboard and zoom, screen-reader labels, target focus for dialogs, long names/titles, error and skeleton states. Never hide required identity/queue data inside a tooltip. TV has distinct landscape layout, not scaled-up mobile. Use no unapproved media or celebration audio asset.

## 4. Public experience

### PUB-01 — Landing (R01)

**Purpose:** get to hosting or joining, not a marketing dashboard.  
**Proposed hierarchy:** brand/work name, brief explanation, Host a session (primary), Join a room and TV Display (secondary). TV Display opens a room code dialog with Connect to room and Cancel. Invalid formats show an inline error.
**Actions:** Host → login or dashboard based on actual auth; Join → PUB-05.  
**States:** session status loading; unauthenticated; authenticated; connection error.  
**Acceptance:** no public room listing/song browsing, no guest registration requirement. Host and join navigation work with browser back.

### PUB-02 — Host sign in (R02)

**Content:** email, password, submit, create account, recovery entry; password visibility control optional.  
**Validation:** accessible input errors; no credential logging or leaking account existence. Preserve email after failed submission; never echo password in error.  
**Transitions:** success → dashboard or validated intended host destination; failure → inline safe error; pending → disable duplicate submits.  
**Blocked details:** verification, password recovery, account registration policy and redirect/session implementation TBD-013.  
**Acceptance:** email/password only; no OAuth assumed; host authority not inferred from public route.

### PUB-03 — Host registration (R03) and PUB-04 — Recovery (R04)

**Proposed content:** registration email/password and conditional confirmation; recovery email and acknowledgement. Exact fields, verification, reset callbacks and password rules TBD-013.  
**States:** pending, safe error, verification/recovery instructions only when actual auth provider reports them, success.  
**Acceptance:** no fake registration/reset success; no guest forced through these screens; no new account features before auth approval.

### PUB-05 — Join room (R05)

**Purpose:** join without conventional account.  
**Content order:** room code (prefilled by real QR link), singer name, labeled color chooser and identity preview, explanation name locked after joining, Join.  
**Approved validation:** 2–24 characters, unique room singer name, shared colors allowed. Case/Unicode/whitespace normalization TBD-014. Eligibility after leave/removal TBD-011.  
**Actions:** submit once; request room-scoped membership; success → SNG-01; preserve name/color/code on recoverable errors. Same-browser/room recoverable membership can restore without rejoining if valid.  
**States:** code missing/invalid, room closed, duplicate name, invalid length, missing color, joining, disconnected, recovered, revoked membership. Avoid sensitive room enumeration.  
**Acceptance:** QR prepopulates code, name cannot be edited after join, choosing already-used color is allowed, no account signup, no autoplay or playback authority.

## 5. Host experience

### HST-01 — Dashboard (R06)

**Content:** prominent active room status or create action; room name/code and relevant canonical counts if available; recent owned session history; account navigation.  
**Active room:** Resume session → HST-03; close action available from management; explanation that a second active room cannot be created.  
**No active room:** Create → HST-02.  
**States:** checking active room, empty history, loaded active room, failed query, concurrent active-room creation conflict → recover existing room.  
**Acceptance:** one active room even if abandoned; no automatic inactivity expiry; no leaderboard or unnecessary performance stats.

### HST-02 — Create room (view on dashboard)

**Content:** room name field, Create, Cancel; optional compact display of approved defaults (5-second countdown, scoring on, sound on). No required settings wizard.  
**Validation:** room name constraints TBD domain; never assume length defaults.  
**Transitions:** successful server create → HST-03, code + QR generated; conflict → resume existing room; pending/error preserve name.  
**Acceptance:** reset app defaults each room; no expiry; no fake room created before acknowledgment; room creation does not auto-start playback.

### HST-03 — Host control center (R14)

Show the active browser and platform estimate in Playback with icon-only playback controls, accessible names and hover titles. Keep the TV link and approval actions available. Omit the duplicate display status card.

**Proposed mobile layout:** room header with invite, verified display status and Connect action; current performance card; playback controls; pending queue list; room settings, singers and end-session access; Switch to singer view. Desktop may show controls and queue beside each other.

**Data:** code/name, actual display connection/authority, current/committed song and singer, playback state/progress if available, pending count and ordered reservations, sender command status, error/recovery. Host need not have singer identity to administer.

| Control | Presentation / outcome |
|---|---|
| Start | Required initially and after host Stop. |
| Pause / Resume | Show appropriate control to acknowledged state; pending while command executes. |
| Restart | Request restart current song; exact allowed states TBD-017. |
| Skip | SH-03 confirm; mark skipped and advance. |
| Stop session | SH-04 confirm; return unfinished song to first pending; idle until explicit Start later. |
| Retry / Skip failure | SH-06; never auto-skip while host present. |
| Restart / Skip recovery | SH-07; interrupted queue restored. |
| Pending queue | Host reorder, prioritize, remove any pending; lock committed performance; accessible reorder alternatives. |
| Manage display / settings / singers | HST-04/HST-05. |
| End session | SH-05, permanently close, cancel pending/retain records. |

**States:** idle empty/ready, countdown, loading, playing, paused, buffering, scoring, error, recovery, display disconnected, command pending, closed. Control enablement per exact state will be finalized in playback_lifecycle.md (TBD-017/018); do not assume all controls always work. Do not expose guessed progress.  
**Acceptance:** host controls independent of singer browsing; skip and stop distinguish intent; no direct client queue overwrite; same canonical state after refresh; current song cannot be re-ordered by pending drag; unauthorized client rejected server-side.

### HST-04 — Connect display (sheet/section)

**Content:** Copy TV link, instructions for entering the short HTTPS URL, current display status and pending TV requests. Show request time and available browser/device hints with Approve and Decline. No pairing code.
**Security:** the link contains only the room path. Treat browser labels as unverified. Keep the singer QR separate. Verify the room owner and the exact request on every decision.
**Transitions:** first approval connects the requesting TV automatically. When another TV owns the lease, require SH-08 before replacing it. Decline or expiry preserves current ownership.
**States:** disconnected, waiting for host approval, declined, expired, unsupported, approved and connecting, ready, transfer pending, interrupted.
**Acceptance:** pending requests have no playback authority. Show ready only after player acknowledgment. Verify on actual hardware under G01, G03 and G04.

### HST-05 — Room settings, invite and singers (sections/sheets)

**Settings:** countdown 3–10 seconds (default 5); scoring on/off (default on); optional celebration sound on/off (default on). Reveal fixed 5 seconds; scoring distribution fixed. Do not introduce configurable cap, priority quotas, automatic expiry or ad control. Settings effective timing TBD-010/017; show acknowledged saved value. Proposed hide/disable sound while scoring off without changing stored preference until domain decision.
**Invite:** actual room code and generated QR to join page; copy/share link; never embed privileged display credential.
**Singers:** name/color, status only if verified, remove action for host. Confirmation explains pending cancellation and if currently performing stop/advance (BR02). Explicit remove revokes access; rejoining TBD-011. Do not imply control over host account or permit arbitrary identity editing.
**Acceptance:** independent settings vs account, no hidden side effects; no fabricated online counts; unique name and shared colors visible; actions authorized.

### HST-06 — History list (R07)

**Content:** host's closed rooms, room name, date/time from stored data, contextual counts if defined; select details. Chronological list and empty/retry states proposed. No ranking/score leaderboards. Pagination/filtering not mandated; decide if needed.  
**Acceptance:** no other host data; resume active room via dashboard, not reopen history; historical records retained.

### HST-07 — Session details (R08)

**Content:** read-only room summary, chronological song/reservation records and statuses, singer names/colors as stored, individual entertainment scores where present. Cancelled, stopped, skipped and failed are distinguishable from completed; no score invented for unscored song.  
**States:** loaded, empty history, missing allowed metadata, access denied, error. Provider metadata refresh/deletion compliance TBD-005/019; retain room record without inventing unavailable provider info.  
**Acceptance:** read-only; no reopen, edit, leaderboard or new reservation actions. Phase 15 restricts both history pages to the owner. Show stored outcomes in reservation order.

### HST-08 — Account settings (R09)

**Proposed content:** authenticated email/account context, sign-out; account recovery settings as allowed by future auth spec. No unsupported profile changes, passwords or destructive account deletion assumed.  
**Acceptance:** no room-settings duplication; sign-out is not automatically room closure or singer departure; exact auth lifecycle TBD-013.

## 6. Singer experience

### SNG-01 — Home (R10)

**Content hierarchy:** current room context, next personal turn card (position and song), find song button, current playback bar, bottom nav. Optional current-room recent performances only as proposed; no extra history product expansion.  
**States:** no pending personal song → Find a song; next singer → highlighted banner; current singer → It's your turn and contextual Stop My Song; stale/offline → reconnecting, suppress unreliable positions; room idle → waiting for a song, ready TV or host Start as applicable.
**Acceptance:** accurate next turn after priority/reorder; no auto navigation; no playback controls for another singer.

### SNG-02 — Search (R11)

**Content:** song/artist input + Search button, results and URL fallback entry. Result row: permitted thumbnail, YouTube title, channel, available duration, Reserve and Priority actions. No previews on phone.  
**Actions:**
1. Explicit submit only; keep typed query until user submits.
2. Normal Reserve → append pending; Priority → first pending (unless duplicate needs SH-01).
3. Pasted validated YouTube URL resolves allowed metadata, then same reservation actions; no arbitrary URL retrieval.
4. Host without singer identity → SNG-05 before accepting first reservation; preserve intent safely without unintended duplicate.
**States:** initial, loading, results, no results, quota exceeded, invalid URL, provider/network error, reservation pending, duplicate prompt, success/error. Retry and URL fallback when appropriate; no quota circumventing.
**Acceptance:** no request per keystroke; exactly ID-based duplicate detection (comparison scope TBD-015); same song different video not duplicate solely by title; confirmation for new duplicate normal or priority reserve; repeated deliberate reservations allowed.

### SNG-03 — Queue (R12)

**Content:** separate current/committed card, ordered pending list (1-based display proposed), names/colors and relevant priority labels, own highlight; now-playing bar persists without redundant controls.  
**Actions:** singers prioritize/remove own pending only; host uses moderation controls in HST-03; optional owner actions on shared view only if explicitly authorized.  
**States:** empty, updating, next turn, own pending, other pending, committed countdown, offline stale, conflict/error.  
**Acceptance:** priority inserts/moves first pending; if X announced and [A,B,C] pending, D priority yields X unchanged + [D,A,B,C]. Repeated priority allowed. No count limit. Focus and scroll preserved where possible. Pending row cannot stop active performance.

### SNG-04 — My Songs (R13)

**Content:** own pending list with current position, song/channel, priority/remove; separate current performance if owned; individual completed score history for current session.  
**Actions:** own pending priority immediate, own remove, own Stop My Song confirmation via SH-02. No cancel others.  
**States:** none pending → search call to action; no scores → empty; active score disabled → no fabricated score; pending action/failed; room closed/revoked.  
**Acceptance:** personal action scope based on secured identity not typed name; stop own active song marks stopped and advances, unlike host Stop Session requeue. No leaderboard or preview.

### SNG-05 — Host singer setup (inline/dialog)

**Content:** singer name and color same constraints as PUB-05, name locked warning, Continue/Cancel. Trigger before first reservation, not before administration or browsing.  
**Acceptance:** host keeps administrative rights, associated singer identity cannot be assigned by unverified client; no conventional second login. Resume reservation intent only once; cancellation changes no queue. Name collision and normalization follow singer rules.

## 7. TV display presentation (R15)

Before approval, show the room code and “Waiting for host approval”. Show retry for a declined or expired request. Keep private content hidden. After approval, connect automatically and use an independent landscape shell with D-pad focus. Keep the official player, controls and ads unobstructed. No remote search or guest administration on TV.

| ID | Presentation state | Required visible information / interaction | Transition or constraint |
|---|---|---|---|
| TV-01 | Waiting/ready | Room name/code, real join QR, waiting for host, next pending if applicable | Host Start for initial playback and after host Stop |
| TV-02 | Announcement/countdown | Committed singer name/color, song title, next reservation if available and large authoritative remaining seconds | 3–10 sec, default 5; priority cannot replace singer |
| TV-03 | Loading | Full-viewport player loading | Confirm actual playback; no fake progress or advance |
| TV-04 | Playing | Only the official player fills the viewport, with no app header, footer or overlay | Actual confirmed end, stop/skip or interpreted error |
| TV-05 | Paused | Keep the full-size player with transport controls on the host device | Resume or authorized action; no advance on pause |
| TV-06 | Buffering | Keep the full-size player with native buffering feedback | Wait/recover; buffering alone not completion |
| TV-07 | Score reveal | Large stored integer score, singer/song, next reservation if available, entertainment-only label, optional sound | 5 seconds; then next or idle; eligibility/timer details TBD-010/018 |
| TV-08 | Song error | Safe error reason, waiting for host retry/skip | With host present require decision; absent-host timeout exception only after policy resolved |
| TV-09 | Recovery | Display interrupted, queue preserved, waiting for host restart/skip | No assumed completion; distinct from TV-08 |
| TV-10 | Autoplay blocked | Visible local Start/Resume action where required by browser | User activation, not host-independent queue command |
| TV-11 | Idle | Show invite and reservation guidance | Automatically count down on refill with a ready TV unless the room is new or the host stopped playback |
| TV-12 | Closed/denied | Session ended or generic no authority message; stop execution | No reopen, no subsequent song launch |

Additional connection presentations: authorizing, disconnected/reconnecting, unsupported. Timing, event/state mapping, and transfer fences are architectural/domain concerns, not local TV timer assumptions. Score sound is optional host setting, original or authorized asset, no overlapping YouTube audio. No microphone capture, pitch analysis or scoring claim.

## 8. Shared dialogs and feedback

| ID | Trigger | Draft copy/content | Actions / result |
|---|---|---|---|
| SH-01 | Exact-video-ID new duplicate | This video is already reserved. Show allowed matching song/singer/position if known. | Cancel / Reserve anyway; preserve normal vs priority intent; revalidate server |
| SH-02 | Singer Stop My Song | Stop your current song? The queue will advance. | Cancel / Stop my song; current unchanged on cancel |
| SH-03 | Host Skip | Skip current song? | Cancel / Skip; automatic advance on confirmed success |
| SH-04 | Host Stop session | Stop playback? Current unfinished song returns to front; Start again later. | Cancel / Stop playback; idle |
| SH-05 | End room | End permanently? Playback ends, pending reservations cancelled and history retained. | Cancel / End session |
| SH-06 | Video failure | Unable to play [song]. Retry or skip. | Host retry / confirm skip; absent-host timed branch is not a fake countdown |
| SH-07 | Playback interrupted | Queue restored. Choose restart or skip current. | Restart / confirm skip |
| SH-08 | Display ownership transfer | Move playback to requested display? May interrupt current song. | Cancel / Transfer; during playback enter recovery |

Explicit Leave Room and host Remove Singer confirmations are proposed inline/dialog patterns: explain pending cancellation, if performing stop and advance; cancellation leaves identity/queue unchanged. Rejoin behavior remains TBD-011. Ordinary pending removal confirmation versus undo is undecided; do not implement undelete without domain approval.

Toast examples (proposed): Song reserved, Priority updated, Reservation removed, Unable to update queue — retry. Show exact authoritative position only when known. Queue updates should update stale "you're next" signals. Clear screen/notification hierarchy; no redundant success badge or decorative numbering.

## 9. Screen-specific acceptance trace

| Requirement | Screen/view IDs |
|---|---|
| AUTH-001–002 | PUB-02–05, HST-08, SNG-05 |
| ROOM-001–009 | HST-01–07, SH-05, TV-12 |
| SINGER-001–008 | PUB-05, SNG-05, HST-05, SNG-01/04 |
| MEDIA-001–007 | SNG-02, TV-03/04/08/10 |
| QUEUE-001–009 | SNG-02/03/04, HST-03, SH-01 |
| PLAY-001–012 | HST-03, SNG-01/04, SH-02–07, TV-01–12 |
| DISP-001–007 | HST-04, SH-08, TV-01–12 |
| SCORE-001–005 / HIST-001–002 | HST-05–07, SNG-04, TV-07/12 |

## 10. Review items

No visual layout or route value is treated as final beyond previously approved product choices. Review: placement of host Manage outside singer nav; separate dashboard/account history navigation; direct TV URL experience; selection of color palette and contrast; exact dialog/restorable form behavior; handling host singer setup; presentation of idle vs waiting. Resolve remaining product/domain decisions (TBD-001–021 in decision register) at their responsible stages. Do not authorize production features merely because screens are specified.
