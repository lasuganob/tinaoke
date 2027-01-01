# Tinaoke Application — Product Requirements

Version: 0.2.0 | Status: Consolidated draft | Date: 2026-12-30

## 1. Purpose and governance

Build an original browser-based Tinaoke experience for private gatherings, particularly casual family and friends' videoke sessions. A registered host creates a temporary room, singers join from phones, and one authorized television display executes official YouTube playback. Participants reserve and prioritize songs while performances continue. The experience includes playful, non-performance-based scoring and retained session history.

This document records approved product behavior, not a production implementation authorization. MUST/MUST NOT identify binding product requirements or necessary safeguards; SHOULD identifies a proposed engineering or interaction convention; TBD and validation gates are unresolved. The [decision register](decision_register.md) is authoritative for owner selections. [Feature scope](feature_scope.md) governs phase boundaries; [UI/UX standards](../../UI_UX_STANDARDS.md) governs presentation. Future domain and architecture contracts must resolve TBDs before dependent production work. The original IMPLEMENTATION_GUIDELINES.md v0.1.0 is not rewritten by this package; superseded recommendations must not be implemented.

## 2. Product goals and boundaries

- A singer MUST be able to join without creating a conventional account, using a room code or QR code.
- Phones act as remotes; reserving songs MUST NOT interrupt the committed/current performance.
- Host and singer are human roles; display is a technical executor, not another human role.
- The product MUST use official YouTube APIs, accept advertisements, and avoid stream extraction, ad interference and offline video. Browser ad blocking, when present, is outside the application and is not a guaranteed feature.
- The target display is an independent TV browser. Every new display requires host approval.
- The microphone and speaker are external equipment. Entertainment scores are random and MUST NOT imply measured singing accuracy.
- UI is modern entertainment, dark only, violet/pink, with mobile-first singer controls and dedicated landscape display. No public rooms, public singer profiles, leaderboard, or social discovery is required.

## 3. Functional requirements

### AUTH and ROOM — host and session lifecycle

| ID | Requirement | Source |
|---|---|---|
| AUTH-001 | Host MUST authenticate with email and password before creating or administering rooms. | D03, UX33 |
| AUTH-002 | Guest membership MUST be room-scoped, without requiring conventional registration. Identity must be securely bound to the caller, not merely a supplied name. Credential mechanism TBD-007. | D03, BR08 |
| ROOM-001 | One active room maximum per host, enforced under concurrent creation. | UX31 |
| ROOM-002 | Create with a room name and default settings; no required full settings form. | UX29 |
| ROOM-003 | Issue a room code and shareable QR join link. Code generation TBD-006. | D04 |
| ROOM-004 | Room remains active until host explicitly closes it, irrespective of inactivity, browser closure or disconnection. | D02, UX32 |
| ROOM-005 | Host can resume the existing active room rather than creating a second. | UX31–32 |
| ROOM-006 | New rooms reset to application defaults, not prior host settings. | UX49 |
| ROOM-007 | Closing ends the session and disables new reservations, joining and playback; closed room is permanently closed and read-only. | UX50 |
| ROOM-008 | On closure, cancel pending reservations and retain records. Current performance closure outcome is TBD-009. | BR11 |
| ROOM-009 | Retain room data/history, including songs, singers and scores; no time-based room deletion assumed. Provider metadata remains subject to compliance and privacy requirements. | D17, UX14 |

### SINGER — membership and identity

| ID | Requirement | Source |
|---|---|---|
| SINGER-001 | Join via room code or QR; prefilled QR code, then name and singer-selected color. | D03–04, UX11, UX17 |
| SINGER-002 | Name MUST be 2–24 characters and unique within room; name locked after joining. Normalization and counting TBD-014. | UX18–19, UX35 |
| SINGER-003 | Multiple singers may select same color; names remain visible. | UX34 |
| SINGER-004 | Restore identity in same browser/room, including refresh; temporary disconnect must preserve identity and reservations. | BR01, BR08 |
| SINGER-005 | Explicit leave cancels every pending reservation by singer; host removal cancels pending reservations and removes singer access. | UX46–47 |
| SINGER-006 | If leaving or being removed while performing, stop song and advance; pending reservations are cancelled. Countdown departure semantics TBD-017. | BR02 |
| SINGER-007 | Host can sing after choosing own room-scoped singer name and color before first reservation, while retaining host authority. | UX03, BR09 |
| SINGER-008 | Rejoin after explicit leave/removal, name reuse and color editing are unresolved. | TBD-011 |

### MEDIA — song discovery and official playback

| ID | Requirement | Source |
|---|---|---|
| MEDIA-001 | Explicitly submit song/artist search; no API request per keystroke. | D16 |
| MEDIA-002 | Use official YouTube Data API for searching and IFrame Player API for browser playback. | D07 |
| MEDIA-003 | Cache only permitted search data with policy-compliant refresh/expiry; exact policy TBD-005/G06. | D16 |
| MEDIA-004 | Accept validated YouTube URL fallback; no arbitrary server-side URL fetching. | D16 |
| MEDIA-005 | Distinguish results by available title, thumbnail, channel and duration; no preview player. | UX10; metadata layout proposed |
| MEDIA-006 | Display search, quota and unavailable-video errors; embeddability filtering does not guarantee playback. | D14, D16 |
| MEDIA-007 | Preserve official player UI/visibility; do not obscure ads or controls, extract streams, or promise ad-free/background playback. | D07–08 |

### QUEUE — song reservations

| ID | Requirement | Source |
|---|---|---|
| QUEUE-001 | Normal new reservation appends to end of pending queue (FIFO). No per-singer count cap. | D09–10 |
| QUEUE-002 | All singers can priority-reserve new songs or prioritize own existing pending songs, repeatedly and without a product-level cap. | UX05, UX20, BR03 |
| QUEUE-003 | Priority inserts/moves to first pending position, immediately with feedback. Duplicate confirmation remains mandatory before a duplicate new entry is accepted. | UX06, UX21 |
| QUEUE-004 | Once countdown begins, announced performance must not be displaced by priority. Pending queue is distinct from committed performance. | UX45 |
| QUEUE-005 | Exact YouTube video ID determines duplicate detection; warn and confirm before intentional duplicate reservation. Scope of comparison TBD-015. | D11, BR07 |
| QUEUE-006 | Singer can remove own pending songs; host can remove, prioritize and rearrange any pending songs. | D12, UX44 |
| QUEUE-007 | All members see shared pending order and own positions; highlight next turn. | UX04, UX27 |
| QUEUE-008 | Mutations must preserve ownership, ordering and committed performance under concurrent requests; database transaction ordering proposed, formal contract TBD-016. | D09, UX45, BR03 |
| QUEUE-009 | Deliberate confirmed duplicates are distinct reservations; retransmission of the same operation is not a deliberate new reservation. | D11; integrity safeguard |

Illustration: pending [A, B, C], current committed X; D priority-reserves then B prioritizes own pending reservation. Result [B, D, A, C] with X unchanged, assuming those operations are committed in that order. No fairness rotation or priority quota is authorized.

### PLAY — playback and recovery

| ID | Requirement | Source |
|---|---|---|
| PLAY-001 | Host controls Start, Pause, Resume, Restart, Skip and Stop. Start is explicit initially and after host Stop. | D13, UX41 |
| PLAY-002 | Before each new song, announce singer with host-configurable countdown 3–10 seconds, default 5. | UX07, UX26, UX36 |
| PLAY-003 | Natural, confirmed end automatically advances to next pending song (after score reveal when enabled), or idle if none. | D13, UX09 |
| PLAY-004 | Host skip requires confirmation, then advances. | UX43 |
| PLAY-005 | Own currently playing song can be stopped by its singer after confirmation; mark stopped and advance. | D12, UX12, UX22 |
| PLAY-006 | Host Stop session is distinct from singer Stop My Song: confirm, return current unfinished song to front, enter idle, restart from beginning on later explicit Start. State-specific edge cases TBD-017. | UX42, BR05 |
| PLAY-007 | Restore queue on interruption; host chooses restart or skip current song. | D15, UX13 |
| PLAY-008 | Host disconnection alone does not halt automatic playback while display remains connected. | UX39 |
| PLAY-009 | On song failure, display error and allow host retry or confirmed skip. | D14, BR10 |
| PLAY-010 | Exception: if host absent during song failure, automatically skip after timeout; exact duration/presence/timer semantics TBD-001–002. No unconditional auto-skip while host present. | BR04 |
| PLAY-011 | Treat display loss as recovery, not confirmed completion; distinguish autoplay blockage, buffering and network/systemic failure from song failure. Safeguard details TBD-012, TBD-018. | D15, UX13; proposed safety contract |
| PLAY-012 | After the running queue empties, automatically start the next countdown when a reservation and a ready authorized display are both available. | D13 |

Conceptual lifecycle (proposed, not final enum): idle → countdown → loading → playing → scoring (if enabled) → advance → countdown or idle. Pause, error and recovery are separate branches. Pending, committed, playing, completed, stopped, skipped, failed and cancelled are candidate reservation states; Stop session may return unfinished current reservation to pending. Exact event/state matrix belongs in future playback_lifecycle.md.

### DISPLAY — playback authority

| ID | Requirement | Source |
|---|---|---|
| DISP-001 | Provide a copyable short HTTPS link ending in `/room/[code]/display`. A new browser requests access and shows “Waiting for host approval”. No pairing code. | D06, UX15/30 |
| DISP-002 | Only one authorized display executes playback in a room. Knowing room code alone must not authorize playback or event submission. | UX40; security safeguard |
| DISP-003 | New display takes ownership only after host confirmation; during playback, enter recovery and offer restart or skip. | UX40, BR06 |
| DISP-004 | Display reports player events; host and singer actions are authorized commands, not direct edits of queue state. | D05; architecture safeguard |
| DISP-005 | Old display events cannot advance newer songs after transfer; duplicate end events cannot double-advance. | UX40; integrity safeguard |
| DISP-006 | Present waiting/idle, announcement, playback, score, failure, recovery and closed-room experiences. Fill the TV viewport with the unobstructed player during playback. Show singer and upcoming reservation details during countdown and score reveal. | UX07–09, UX13, UX50 |
| DISP-007 | Show the verified host each request with time and available device hints. Approve connects only that browser after readiness checks. Decline or expiry permits a fresh request and leaves any active TV unchanged. | UX30/40 |

### SCORE and HISTORY

| ID | Requirement | Source |
|---|---|---|
| SCORE-001 | Entertainment score 70–100 with approved band distribution; no vocal analysis or microphone capture required. | D18–19, UX08, UX23, UX48 |
| SCORE-002 | Host can enable/disable scoring, enabled by default. | UX24, UX37 |
| SCORE-003 | Reveal score for 5 seconds, optional celebration sound, enabled by default. | UX09, UX25, UX38 |
| SCORE-004 | No leaderboard or rankings. Clearly present scores as just-for-fun. | UX28, UX08 |
| SCORE-005 | Preserve individual performance scores in room history; no score regeneration through refresh/reconnect (proposed integrity rule; eligibility/timing TBD-010). | UX14, D17 |
| HIST-001 | Host can access retained session history of songs, singers and scores; closed rooms read-only. Phase 15 excludes former guests from closed history. | UX14, UX50 |
| HIST-002 | Retain cancelled pending reservation records on closure; do not represent them as completed performances. | BR11 |

Approved score distribution: 70–79 = 3%; 80–84 = 7%; 85–89 = 20%; 90–94 = 35%; 95–99 = 33%; 100 = 2%. Uniform integer selection within band gives mean 91.585. No claims about singing skill.

## 4. Roles and access

| Action | Host | Joined singer | Authorized display |
|---|---|---|---|
| Create/close room, configure settings | Yes | No | No |
| Search, reserve, prioritize own, cancel own pending | Yes, with singer identity for personal reservation actions | Yes | No |
| Reorder/prioritize/remove any pending | Yes | No | No |
| Remove singer | Yes | No | No |
| View live room/queue | Yes | Own room only | Required display data only |
| Start/pause/resume/restart/skip/stop session | Yes | No | Executes authorized commands |
| Stop own active song | Yes, if current singer identity | Yes, own only | Executes command |
| Transfer display, resolve failure | Yes | No | No |
| Report player events | No, unless separately authorized display | No | Active ownership only |
| Read closed room history | Owner | TBD-019 | No history authority |

Enforce authorization server-side, not merely hiding buttons. Explicit leave and removal must revoke appropriate membership access. Host authority and host singer identity are separate concepts.

## 5. Approved room defaults

| Setting | Value | Host adjustable? |
|---|---|---|
| Count of active rooms per host | 1 | No |
| Automatic expiry | None | No |
| Queue limits | Unlimited | No |
| Normal order | FIFO | Via host reorder / singer priority |
| Priority access | All singers | No |
| Duplicate confirmation | Required | No |
| Countdown | 5 sec (3–10) | Yes |
| Scoring | Enabled | Yes |
| Score range/weights | 70–100; approved distribution | Not approved as a setting |
| Score reveal | 5 sec | No |
| Celebration sound | Enabled | Yes |
| Active displays | 1 | Ownership can transfer |
| History | Retained; permanently closed | No reopening |
| Settings on new room | Reset to app defaults | No |

Failure timeout, lease durations, cache TTL and identity expiry intentionally omitted.

## 6. Architecture and nonfunctional expectations

Established stack: Next.js App Router / React / strict TypeScript, Tailwind CSS, shadcn/ui, Lucide React, npm, Git; Supabase PostgreSQL/Auth/Realtime; Next.js server-side handlers and PostgreSQL RPC; Zod boundary validation; official YouTube Data API and IFrame Player API; qrcode.react for QR generation; Vercel target subject to applicable terms.

- **Consistency:** canonical PostgreSQL state, serialized mutations, idempotent request/event processing and stale ownership protection. Realtime is notification transport, not source of truth. Reconnect refetches canonical snapshot. Exact contract in future architecture/domain docs.
- **Security:** RLS on exposed tables; verify membership, ownership, room state and action authorization for each operation. Keep secrets server-only; no service keys in client bundles. Direct URL is not a public authorization credential. Do not store raw sensitive tokens in logs.
- **Resilience:** recover from missed events, host loss and display transfer. Preserve queue and room membership on temporary disconnection. Report actual player acknowledgements; never pretend playback started.
- **Integration:** use explicit search submission, request coalescing, operational rate limits, compliant cache and quota error fallback. Operational throttles are not reservation-count caps.
- **Accessibility:** labels, visible focus, sufficient contrast, text alongside singer color, touch-first layout, remote/keyboard access on television, reduced motion.
- **Maintainability:** feature-oriented code, simple React state initially, server/client boundaries, schema migrations and requirements traceability. Testing tools and exact package versions scoped by phase.
- **Privacy:** room history retained; collect only required identity and session data. Provider metadata retention/privacy obligations and former-singer history access remain TBD-005/019. No raw microphone recording or public profile.
- **Performance:** minimize TV JavaScript and heavy animations; isolate playback from mobile navigation. Numerical latency/availability targets remain unapproved until device testing.

## 7. Acceptance scenarios (product-level, not executed)

| ID | Scenario / expected result |
|---|---|
| AC-01 | Concurrent room creations by one host yield at most one active room; later return can resume even after inactivity. |
| AC-02 | QR join prefills room code, validates 2–24-character unique name, allows shared color; name cannot change. |
| AC-03 | Refresh/disconnect preserves reservations; explicit leave cancels pending; leave/remove while performing stops and advances. |
| AC-04 | FIFO and repeated own-priority operations work without reservation count cap; countdown singer never displaced; host may reorder pending. |
| AC-05 | Same video ID warns, cancelled confirmation adds nothing; confirmed duplicate creates distinct reservation; retried network request does not duplicate. |
| AC-06 | Only current singer can stop own song, after confirmation; host skip confirms; both advance if pending exists. |
| AC-07 | Host Stop returns unfinished current song to front and idle; later explicit Start restarts from beginning. |
| AC-08 | Host disconnected with healthy display: natural completion continues; failed song offers host retry/skip if present; absent-host timeout advances only under resolved policy. |
| AC-09 | Display interruption/confirmed transfer restores queue; host picks restart or skip; stale events rejected. |
| AC-10 | Duplicate ENDED/skip race produces at most one terminal result and one next performance. |
| AC-11 | Scoring enabled: approved distribution and 5-second reveal; individual scores retained, no leaderboard. Scoring disabled: no reveal; detailed eligibility TBD. |
| AC-12 | Refilling a drained queue starts one countdown with a ready TV. A new room or host Stop still requires Start. |
| AC-13 | Closing cancels and records pending reservations; closed room cannot reopen or accept mutations; history is read-only. |
| AC-14 | Cross-room access, forged singer identity, unauthorized host actions and display claims denied. |
| AC-15 | Search only submits explicitly; quota failure exposes URL fallback; video errors visibly distinguish blocked/recovery states. |
| AC-16 | Actual TV browser capabilities documented against gates G01, G03–G08; unreconciled critical failures prevent affected release. |

## 8. Readiness and unresolved boundaries

Approved behavior is substantial, but no code, migrations, schema, route contract, actual device test or provider-policy verification is delivered here. All unresolved decisions and gates are listed in the decision register. Future documents: routes/screen specifications/user flows, business logic, room lifecycle, queue management, playback lifecycle, scoring rules, system design, realtime sync, display ownership, security, provider integrations, database schema. Follow feature scope phase gates; do not implement beyond explicit instruction.
