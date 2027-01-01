# Tinaoke Application — UI/UX Standards

Version: 0.2.0 | Status: Consolidated draft | Date: 2026-12-30

## 1. Purpose and authority

Define a consistent, accessible, modern entertainment experience for the Tinaoke application across public pages, host management, singer remote and TV display.

Approved owner choices are binding as product direction. Exact tokens, typography, layout values, routes, component details and state-specific behaviors marked **proposed** are draft standards for review, not approved implementation parameters. MUST/MUST NOT expresses approved behavior or essential integrity/accessibility constraints; SHOULD is a proposed practice; TBD is unresolved. See [decision register](docs/product/decision_register.md), [requirements](docs/product/requirements.md) and [feature scope](docs/product/feature_scope.md). Do not implement domain logic from UI examples or use this document to expand Phase 0.

## 2. Design principles

1. Instant participation: join with code/QR, name and chosen color, no guest account workflow.
2. Uninterrupted singing: browsing/search/reservation cannot interrupt active or announced performance.
3. Visible turn order: clear singer name, current song, next turn and accurate queue position.
4. Minimal interaction: direct reserve or priority action, confirmation only where necessary.
5. Familiar videoke, modern presentation: strong typography, expressive score reveal, focused controls.
6. Honest status: distinguish pending command, confirmed state, offline/error and unavailable integration. Never invent connectivity or scores.

## 3. Visual identity

Approved: modern entertainment (UX01), dark only (UX02), violet and pink palette (UX16). No light-mode switch. Use color to distinguish user identity, priority and feedback, not as the only signal. Branding, logo and product name beyond working label remain TBD-020.

### Proposed semantic tokens (TBD-008)

| Token | Suggested value | Use |
|---|---|---|
| background | #0D0D12 | App shell |
| surface | #191920 | Cards and navigation |
| surface-elevated | #292932 | Dialogs, raised regions |
| border | #3F3F46 | Boundaries; test contrast |
| foreground | #F4F4F5 | Primary text |
| muted-foreground | #A1A1AA | Supporting text |
| primary | #8B5CF6 | Accent, selection |
| primary-action-bg | #7C3AED | Filled actions; check contrast |
| primary-foreground | #FFFFFF | Text on validated dark violet |
| accent | #EC4899 | Entertainment emphasis |
| priority | #FBBF24 | Priority with icon and label |
| success | #4ADE80 | Success/connected |
| warning | #FBBF24 | Caution |
| destructive | #F87171 | Failure/destructive |
| focus-ring | #C4B5FD | Focus visibility |

Use semantic Tailwind/shadcn tokens rather than hardcoded feature colors. Contrast must be verified for actual foreground/background pairs including hover, disabled, focus and singer colors. A token appearing in this table does not establish accessibility by itself. Gradients (violet/pink) may emphasize TV waiting/score states, not compromise readability. Avoid excess decorative effects and redundant copy.

### Proposed typography and layout (TBD-008)

- Geist as primary UI font; Outfit as optional display heading font. Use reliable system fallback, optimize font delivery.
- Base UI text 16px, secondary 14px, headings 20–32px; avoid small text for important actions. TV scales headings and singer/song labels for distance, not simply mobile text enlarged indiscriminately.
- Use a 4px spacing scale, default page padding 16px mobile / 24px wider screen; card radii 8–16px; proposed minimum touch target 44×44 CSS pixels. These numerical design values remain proposed.
- Use responsive grids, safe-area padding for bottom navigation and stable content regions; prevent persistent bars obscuring last row.
- Prefer real player thumbnails supplied by permitted provider metadata; use neutral fallback when missing. Do not invent official artwork or use protected assets outside authorization.

## 4. Application shells and navigation

| Shell | Primary destinations / purpose |
|---|---|
| Public | Landing, host sign in/registration, room join. |
| Host dashboard | Active room resume/create, history, account. |
| Room singer | Home, Search, Queue, My Songs (approved). |
| Host management | Additional controls, room settings, invitations, display status, singer moderation and queue management. Host can participate in same singer shell. |
| TV display | Open the short URL, wait for host approval, then present playback and any required local activation. |

Proposed route map, not final (TBD-020):

| Route | Audience |
|---|---|
| / | Public |
| /login, /register, /forgot-password | Host authentication entry; exact recovery flow TBD-013 |
| /join | Public with optional prefilled room code |
| /dashboard, /history, /history/[id], /settings | Host (history owner only) |
| /room/[code]/home | Joined singer / host |
| /room/[code]/search | Joined singer / host |
| /room/[code]/queue | Joined singer / host |
| /room/[code]/my-songs | Singer identity |
| /room/[code]/manage | Host only |
| /room/[code]/display | Authorized display |

Routes/links do not replace server authorization. The old /remote and /host proposals are not confirmed route contracts. Do not create these routes in the base template phase.

## 5. Responsive behavior

| Context | Proposed behavior |
|---|---|
| Smartphone | One-handed main actions; bottom nav; persistent room header and now-playing bar; single-column lists. |
| Tablet | Flexible two-column content where useful; same primary destinations. |
| Desktop | Host management expanded workspace/sidebar rather than excess nested panels; preserve shared singer actions. |
| TV | Independent landscape shell; large readable names and status, focus order suitable for remote/D-pad; unobstructed video. |

Use CSS responsive layout; avoid fixed viewport assumptions. Proposed breakpoints follow installed Tailwind conventions initially, then validate actual target screens. Test small phone width, portrait/landscape, safe areas, keyboard, TV viewport/overscan and reduced motion. TV browser compatibility is explicitly untested.

## 6. Shared components and system states

Use shadcn/ui and Lucide React as foundations; distinguish generic primitives from feature-specific components. Proposed component inventory:

| Component | Behavior |
|---|---|
| Button/Action icon | Primary action clearly labeled; secondary/priority/destructive distinct; spinner and disabled state for submitting action; icon-only buttons have accessible names. |
| Form field | Persistent label, concise validation beside field, server error retained without clearing unrelated input. |
| Card/song row | Title, singer/channel where relevant, compact artwork and state. Do not hide essential name or queue position. |
| Singer identity badge | Name + selected color, optional initial; use accessible foreground/fallback. |
| Status pill | Text plus indicator for connected, reconnecting, disconnected or pending; no false green status. |
| Queue row | Position, song, singer, relevant action and priority state. Current committed song separate from pending. |
| Modal/dialog | Confirmation, duplicate warning, playback recovery, display transfer; trap focus, clear dismiss/cancel, restore focus. |
| Toast/in-app notification | Concise action outcome; do not interrupt navigation or duplicate alerts. |
| Skeleton | Shape matches expected content; not placeholder for errors or empty results. |
| Empty/error panel | Explain absence/failure and provide actionable retry or next step. |
| Now-playing bar | Current song and singer across singer pages; progress only when trustworthy; own stop action contextually available. |

States: initial loading → loaded/empty/error; action pending → acknowledged success or recoverable error. Do not claim reservation success until canonical response (or mark explicit optimistic pending and reconcile). Playback and destructive state changes must reflect actual acknowledgement.

## 7. Public pages and host dashboard

Landing: clearly offer Host a session, Join a room and TV Display (room code dialog with initial input focus and Enter to submit); no public song/room feed. Host auth uses email/password; verification and account recovery TBD-013. Validation should not expose sensitive account details.

Dashboard: emphasize active room resume/close when one exists; disable or explain second-room creation according to UX31. When none exists, show create room and previous sessions. Avoid extraneous analytics or competitive rankings.

Create room: request name only with application defaults; settings accessible after creation. New rooms reset defaults rather than last used values. Room code and QR visible to share. A QR should encode a real join URL, not a display authorization token.

## 8. Singer onboarding

Approved: code/QR (D04), name 2–24 characters, unique room name, locked after joining, color self-selected and shared colors allowed. Host chooses singer name/color before first reservation.

Proposed flow:
1. Enter room code or scan QR (prefill room code).
2. Enter singer name; explain it will be locked after joining.
3. Choose a color from labeled palette, identity preview and visible selected check.
4. Join; on success enter Home. Preserve form input on error.
5. Same-browser recoverable identity bypasses repeated onboarding only if credentials remain valid; distinguish explicit leave/removal from disconnection.

Proposed palette: violet, pink, blue, green, amber, cyan, red, indigo, orange, teal, lime, rose. Exact swatches/accessibility TBD-008. Names are not editable after joining; shared colors permitted. Color change after joining, rejoin behavior, case/Unicode/whitespace normalization still TBD-011/014. Do not block valid joins simply because a color is taken.

## 9. Singer experience

### Home
Show room identity, connection status, current song/singer, personal next-turn status and a clear Find a song action. Recent room history may be shown as an exploratory design, not a new feature requirement. Never show a fabricated turn position when unsynchronized.

### Search
Explicit song or artist search via submit button/Enter, no automatic request per keystroke. Results show permitted thumbnail, title, channel, and duration if available; distinguish versions. No preview. Provide direct validated YouTube URL fallback. Show initial/empty/loading/error/quota states and retry. Retain query/results during navigation when reasonable.

### Queue
Show current/announced performance separately from pending reservations. Number pending positions consistently, identify singer by name and color, show priority tag with amber icon/text. Real-time updates should preserve scroll and focus; do not displace committed countdown.

### My Songs
Show own pending reservations and positions with own priority/remove controls; current own song offers Stop My Song with confirmation. Display own completed performance scores, labeled entertainment-only. No leaderboard. Disconnect/recovery status must not erase reservations visually.

### Notifications
In-app only (UX27), no browser push. Highlight when singer is next, announce when song starts, indicate reservation outcomes and show score when available. Reconcile stale next-turn alert after priority/reorder; avoid automatic forced navigation. No vibration or sound notification required other than optional score celebration.

## 10. Reservation interaction

- Normal Reserve appends; Priority puts first pending position immediately with feedback. All singers may repeatedly prioritize own pending songs (no quota). Host may prioritize/reorder/remove any pending.
- On new exact-video-ID duplicate, show matching reservation context when available, Cancel and Reserve anyway; same title different video ID is not by itself a duplicate. Scope and transaction recheck TBD-015.
- Duplicate confirmation applies to new priority reservations too; ordinary existing-reservation priority is immediate without confirmation.
- Do not interrupt announced performance or manipulate playing song from a pending row.
- Removal/cancellation action affects own pending entries (host any). Whether ordinary removal uses confirmation or undo is proposed; domain cancellation semantics must be resolved before implementing undo.
- Host reorder SHOULD support drag-and-drop plus accessible Move up/Move down controls; do not rely solely on dragging. Concurrent reorder conflict presentation TBD-016.
- Show pending/error action feedback and reconcile canonical positions rather than trusting local estimates.

## 11. Host management

Host control center should present room name/code, invite QR, connection/display status, current performance, playback controls, upcoming queue and access to singer/settings/history workflow. Host retains ability to sing using shared singer screens.

| Control | UX semantics |
|---|---|
| Start | Enabled only in appropriate idle/ready state; explicit initially or after host Stop. |
| Pause / Resume | Reflect actual acknowledged player state. |
| Restart | Restart current song; allowed state details TBD-017. |
| Skip | Confirm current song, then advance. |
| Stop session playback | Confirm, explain unfinished song returns to front and future explicit Start restarts from beginning. |
| Stop My Song | Separate singer action, confirm and mark stopped, advance. |
| Remove singer | Explain pending cancellations and active performance impact before confirmation (proposed confirmation UI). |
| Close room | Clearly state permanent closure, playback ends, pending reservations cancelled but history retained; confirm action. Exact current-song closure outcome TBD-009. |

Room settings: countdown 3–10s (default 5), scoring enabled by default with host toggle, optional celebration sound default enabled. Score reveal duration is fixed 5s. Unlimited reservations, all-singer priority, duplicate confirmation and one active display are fixed product behavior, not optional settings. Show changes as saved only after acknowledgment; settings effective timing TBD-010/017.

## 12. Display connection and ownership

The host can copy the short TV URL `/room/[code]/display` (UX30). Opening it on a new TV shows “Waiting for host approval”. The host sees the pending browser/device description when available, request time, and Approve and Decline actions. No pairing code or secret in the URL. Keep the singer QR separate.

One active display. Transfer requires host confirmation with current and requested device context when available. Warn about interruption; transfer during playback enters recovery and host chooses restart or skip. Do not show new display as active before authorization and acknowledgement.

Show a clear message for declined, expired, offline or unsupported displays. Let the TV retry after a refusal or expiry only through a fresh request. Verify TV browser support on actual devices.

## 13. Television presentation

| State | Content / behavior |
|---|---|
| Waiting/ready | Room name/code, real join QR, waiting for host start; next pending singer if available. |
| Countdown | Locked announced singer name/color, song title, next reservation if available, large remaining seconds (3–10, default 5). |
| Loading | Full-viewport player with native loading feedback. |
| Playing | Only the official YouTube player fills the viewport. Hide room and singer details, next song and app banners. Never overlay or crop the player. |
| Paused/buffering | Keep the same full-viewport player with YouTube controls and keyboard shortcuts disabled. Host Playback shows TV readiness and locally observed buffering duration; never advance merely on either event. |
| Scoring | Five-second score reveal with singer/song, next reservation when available, entertainment-only label, optional celebration sound. |
| Error | Song failure reason when safe; host retry or confirm skip; absent-host auto-skip exception shows timer only when authoritative duration/state established. |
| Recovery | Display interruption; preserve queue and require restart/skip decision. |
| Autoplay blocked | Provide a local Play on TV button in a separate row below the player; do not misclassify as completed performance. |
| Idle | Empty or stopped sequence; show join/reserve guidance. A drained queue resumes on refill with a ready TV. |
| Closed | Session-ended screen; no active player or new join/reservation. |

Use distance-readable information and avoid excessive motion or overlays. Presentation timing comes from authoritative playback state; reconnect must not reset timers or generate duplicate scores. Exact state model and timer authority remain domain TBDs. Ads accepted; do not obstruct official player elements, even when browser external blocking is available.

## 14. Entertainment scoring

Approved weights: 70–79 3%, 80–84 7%, 85–89 20%, 90–94 35%, 95–99 33%, 100 2%. Random entertainment score, not vocal analysis. No microphone permission or recorded audio.

Proposed score screen: center large number, singer/song, celebratory accent, optional stars and short status text (e.g. Great job, Perfect score). Always visibly label as entertainment score. Reveal 5 seconds then advance where applicable. Use only original or authorized sound asset between songs, never interfere with official video/audio; default sound enabled, host can disable. Honor reduced motion and avoid rapid flashing. If score disabled do not present fabricated placeholder score; eligibility/settings timing TBD-010.

My Songs and host history may display the individual's stored results; no highest-score lists, ranking, competitive charts or comparisons. Score must not change after reconnection.

## 15. Connectivity and failures

- Temporary singer disconnect preserves identity and reservations; show reconnecting state, then canonical refetch.
- Host disconnect while healthy display connected: continue automatic playback; on returning, restore control center.
- Failure with host present: show Retry and confirmed Skip. Failure while host absent: auto-skip timeout exception BR04; do not invent exact duration or presence status. Timer/reconnect/systemic outage safeguards TBD-001/002/012.
- Display loss/confirmed transfer interruption: show recovery with Restart and Skip; not ordinary absent-host video failure. Queue preserved.
- After the queue runs out, automatically count down the next reservation once the approved TV is ready.
- Search quota/failed search: clear error and URL fallback; validation errors inline.
- Explicit leave/removal cancels pending reservations; if performing, stop and advance. Do not treat browser/phone closing as explicit leave.
- Closed room: render read-only ended state, never allow reopen or show misleading active controls. Former singer history access TBD-019.

## 16. Accessibility and feedback standards (proposed engineering targets)

Aim for WCAG AA contrast and keyboard accessibility; verify actual interfaces. Text and icon labels accompany color. Provide meaningful focus ring, keyboard navigation, D-pad-friendly focus where supported, accessible names for icon-only controls, logical headings, announcements for state changes without repeated noise. Use reduced-motion variants; animations are decorative, not sole communication. Respect browser controls, zoom and text resizing. Proposed minimum touch target 44×44 CSS px; avoid gestures without alternative. Confirm dialogs clearly name the affected song/singer/room; avoid destructive defaults. Screen wake lock/fullscreen optional depending on device support; do not promise background playback.

## 17. UI acceptance checklist (to execute later)

- Dark-only theme, consistent violet/pink semantic system, no light toggle; final token contrasts tested.
- Join from QR/code, select labeled color, name limit/uniqueness enforced, locked name explained, same-browser recovery tested.
- Home/Search/Queue/My Songs available, persistent status and contextual stop; mobile controls remain usable at small widths.
- Search explicit submission, no preview, duplicate confirmation, independent normal/priority actions and URL fallback.
- Priority changes pending order without disturbing announced singer; accurate state feedback and accessible reorder controls.
- Host can participate and manage; actions differentiate Stop session vs Stop My Song, confirmation flows clearly explain effects.
- Test first approval, decline, expiry, transfer, connection status and recovery on supported TVs.
- TV has unobstructed official video, legible countdown, five-second score display, optional sound, clear idle/error/recovery/closed states.
- No rankings, no microphone scoring claims, no unapproved exact defaults.
- Loading/empty/error/connection states, keyboard/D-pad where supported, contrast, reduced motion, focus management verified.
- Closed session history read-only, cancelled rows not shown as completed, no extra public features.

This draft does not contain final mockups, exact route/transition contracts, component API definitions or actual device/accessibility test results. All additional numerical styling values and proposed UX details await review. Implement only the user-authorized phase and preserve approved choices.
