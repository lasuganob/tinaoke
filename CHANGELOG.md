# Changelog

All notable specification and, once authorized, implementation changes are documented here. Use semantic versioning and Keep a Changelog categories; track application releases separately from specification version until code exists.

## [Unreleased]

### Changed

- D13 (migration 0015) automatically starts the next countdown when a previously running queue refills and the TV is ready. Initial playback and host Stop still require Start.

### Added

- TV Display on the homepage lets viewers enter a room code to request host approval without typing the full TV link.

### Fixed

- A singing host now sees one Stop playback button in Manage. Stop my song remains available in the singer view.

### TV controls and buffering

- Hid the embedded control bar and disabled YouTube keyboard shortcuts. Host Playback now shows TV connection state and elapsed buffering observed on the host device.

### Immersive TV playback

- The player fills the browser viewport during songs. Room and queue details return between songs. Blocked autoplay keeps a separate Play on TV button below the player.

### Song search

- Restored karaoke as the default YouTube keyword. Explicit minus-one and instrumental searches keep their wording. A new cache key bypasses results from the old Tinaoke query.

### Playback controls

- Moved the active TV browser label into Playback and made host playback controls icon-only with accessible names. Apply migration 0014 to enable the host-only device hint.

### Fixed

- The mobile management page now wraps long singer invite links within the card so both Invite singers and Room settings fit the screen.

### Progressive Web App

- Added standalone installation, app icons, host and join shortcuts, and a connection notice for failed page loads. Live room actions and video remain online-only.

### Phase 15 session history

- Added owner-only closed session list and read-only details through migration 0013. The dashboard links to recent sessions and the complete list. History preserves reservation outcomes and stored scores when provider details expire.

### Fixed
- TV startup now identifies unavailable Supabase functions and configuration failures, limits retries before connection, and preserves the lease watchdog during playback.

### Added
- **Short TV links and host approval**
  - The short TV URL opens a host approval request. The first display and any replacement require approval. Migration 0012 binds requests to secure browser cookies, disables legacy claims and rotates credentials on approval. Host management shows pending device hints and times. Added database, HTTP and display tests.
- **Phase 13 - Entertainment scores**
  - Added migration 0011 with uniform integer selection inside the approved bands, private active-room score lists and the captured sound preference for the authorized display.
  - Added a deadline-bound TV score reveal, optional original Web Audio sparkle and personal scores under My Songs. No microphone, ranking or new audio dependency.
  - Added score distribution, immutability, visibility, setting capture and display sound checks.
- **Phase 12 - TV browser (local implementation, hardware validation pending)**
  - Added migration 0010, HTTPS display exchange, scoped secure cookies and an independent room display route.
  - Added the official YouTube IFrame player, generation-bound callbacks, lease expiry handling, TV presentation, public singer QR and native pause/resume acknowledgments.
  - Added TV executor simulation and expanded PostgreSQL tests. No celebration audio, deployment or scheduler changes.
- **Phase 11 - Playback engine (local implementation)**
  - Added migration 0009, phase-aware host controls and singer Stop My Song. Database transitions enforce explicit Start, captured settings, acknowledged commands, single completion, failure handling and recovery.
  - Added server-only display and reconciliation RPCs, display sessions, takeover approval and epoch checks. No TV route, scheduler, service credentials or remote changes.
  - Extended standalone PostgreSQL tests with simulated player events and a simultaneous Skip/ENDED race.
- **Phase 10 — Realtime room sync (P02/P18, local only)**
  - Added migration 0008 for authenticated revision checks and database-timed host presence. Active singer and management screens reconcile after subscription, notices and reconnects.
  - Standardized migration 0007 comments and layout without changing SQL tokens. Existing installations should run only 0008.
  - Extended the PostgreSQL test with host tabs, expiry, revocation, publication and notice access checks.
- **Phase 9 — Queue (P15/P16, local only)**
  - Added migration 0007 and queue controls for Search, Queue, My Songs and host management. Supports FIFO, priority, duplicate confirmation, cancellation, versioned host reorder and protected committed songs.
  - Added standalone PostgreSQL concurrency checks in `supabase/tests/queue.mjs`. Refresh loads the latest queue while realtime remains deferred.
- **Phase 8 — Official YouTube search (`MEDIA-001–006`, `P05`, `P21`):**
  - Added [20261230000006_media_search_rpcs.sql](supabase/migrations/20261230000006_media_search_rpcs.sql) implementing DB-backed operational rate limits (`check_and_consume_rate_limit`), 24h search cache (`get_search_cache`, `save_search_cache_and_catalog`), and deletable `media_catalog` upserts (`upsert_media_catalog_entry`, 24d refresh / 30d expiry per `P05`).
  - Added server-only `YOUTUBE_API_KEY` getter [youtube.ts](src/lib/env/youtube.ts), SSRF-safe URL/ID parser & ISO-8601 duration formatter [url.ts](src/lib/youtube/url.ts), and official YouTube Data API v3 client [client.ts](src/lib/youtube/client.ts) (`videoEmbeddable=true`, batch metadata lookup, safe error taxonomy).
  - Added `src/features/search/` (`types.ts`, `schemas.ts`, `actions.ts` with in-flight coalescing, `SongSearchClient` with explicit submit & URL fallback, no previews on phones) and wired `/room/[code]/search` (`SNG-02`).
  - Updated [.env.example](.env.example) to document server-only `YOUTUBE_API_KEY`.
- **Phase 7 — Singer membership (`SINGER-001–008`, `P07`, `P08`, `P11`, `P14`, `P17`, `BR01/02/08/09`):**
  - Added [20261230000005_singer_membership_rpcs.sql](supabase/migrations/20261230000005_singer_membership_rpcs.sql) implementing `get_join_context`, `join_room`, `leave_room`, `remove_singer`, `get_room_shell`, and `get_host_room_members` with anonymous/permanent identity resolution, locked name/color, historical name claims (`P11`), removal bar, and `BR02` active-song stop/cancel cleanup.
  - Added singer feature module under `src/features/singers/` (`types.ts`, `schemas.ts`, `server.ts`, `actions.ts`, `ColorPicker`, `JoinRoomForm`, `LeaveRoomButton`, `HostSingerPanel`, `HostMembersCard`, `SingerNav`).
  - Added `/join` (`PUB-05`) and shared 4-destination room shell `/room/[code]/{home,search,queue,my-songs}` (`UX04`, `SNG-01`, `SNG-05`, honest placeholders for Phase 8/9).
  - Updated `/room/[code]/manage` with active singers moderation, host singer identity setup, and `Singer view` link; updated `/` with `Join a room` button.
- **Phase 6 — Room management (`ROOM-001–009`, `P06`, `P09`, `P10`, `P13`, `P14`, `P19`):**
  - Added [20261230000004_room_lifecycle_rpcs.sql](supabase/migrations/20261230000004_room_lifecycle_rpcs.sql) implementing `create_room`, `get_host_dashboard`, `get_host_room`, `update_room_settings`, and `close_room` with room-row locking, idempotency receipts, verified-host checks, one-active-room invariant, CSPRNG room codes, and `P09` permanent closure semantics.
  - Installed `qrcode.react` (`QRCodeSVG`) for public join QR codes (`/join?code=...`, never display credentials).
  - Added room feature module under `src/features/rooms/` (`types.ts`, `schemas.ts`, `server.ts`, `actions.ts`, `CreateRoomPanel`, `RoomInviteCard`, `RoomSettingsForm`, `CloseRoomButton`).
  - Updated [dashboard/page.tsx](src/app/(host)/dashboard/page.tsx) with active room resume / create room / closed session summary list.
  - Added [manage/page.tsx](src/app/(host)/room/[code]/manage/page.tsx) (`/room/[code]/manage`) with room invite code/QR, settings form, permanent close confirmation dialog, and protected host proxy check in [proxy.ts](src/lib/supabase/proxy.ts) + [redirects.ts](src/lib/auth/redirects.ts).
- **Phase 5 — Host authentication (`P13`):**
  - Added Next.js 16.5 [proxy.ts](src/proxy.ts) + [supabase/proxy.ts](src/lib/supabase/proxy.ts) session refresh and UX route guard for `/dashboard` and `/settings`.
  - Added safe post-auth redirect sanitizer [redirects.ts](src/lib/auth/redirects.ts) (allowlisted relative paths only) and PKCE callback route [auth/callback/route.ts](src/app/auth/callback/route.ts).
  - Added host auth feature module under `src/features/auth/`: Zod schemas ([schemas.ts](src/features/auth/schemas.ts)), action state types ([types.ts](src/features/auth/types.ts)), `server-only` host/verified-host guards ([server.ts](src/features/auth/server.ts)), non-enumerating Server Actions ([actions.ts](src/features/auth/actions.ts)), and accessible dark-only UI forms (`AuthCard`, `AuthField`, `LoginForm`, `RegisterForm`, `ForgotPasswordForm`, `ResetPasswordForm`, `SignOutButton`).
  - Added routes: `/login`, `/register`, `/forgot-password`, `/reset-password`, protected `/dashboard` (minimal Phase 5 shell), and `/settings` (email, verification status, sign out). Updated `/` with host entry links.
  - Verified live Supabase `/auth/v1/health` returned `HTTP 200` using `.env.local` (credentials moved from `.env.example` to git-ignored `.env.local`, `.env.example` restored to empty placeholders).
- **Phase 1 — Universal UI foundation:**
  - Configured approved dark-only violet/pink P08 semantic tokens, `Geist` (`--font-sans`) and `Outfit` (`--font-display`) fonts, focus-visible ring, and `prefers-reduced-motion` rules in [globals.css](src/app/globals.css) and [layout.tsx](src/app/layout.tsx).
  - Added [theme.ts](src/config/theme.ts) (working name `"Tinaoke App"`, approved room defaults, 12-color singer palette) and [parameters.ts](src/config/parameters.ts) (approved P01–P21 and schema timing constants).
  - Added accessible reusable primitives: [singer-badge.tsx](src/components/shared/singer-badge.tsx), [status-pill.tsx](src/components/shared/status-pill.tsx), [state-panels.tsx](src/components/shared/state-panels.tsx), and [confirm-dialog.tsx](src/components/shared/confirm-dialog.tsx).
  - Updated [page.tsx](src/app/page.tsx) to showcase the dark-only UI foundation without adding Phase 5+ routes or speculative features.
- **Phase 3 — Supabase connection boundary:**
  - Installed `@supabase/supabase-js` (`^2.121.0`), `@supabase/ssr` (`^0.12.7`), and `zod` (`^4.6.7`).
  - Added [.env.example](.env.example) placeholder template (updated [.gitignore](.gitignore) to allow tracking `.env.example` only).
  - Added strict Zod env validation in [supabase.ts](src/lib/env/supabase.ts), separated clients in [browser.ts](src/lib/supabase/browser.ts) and [server.ts](src/lib/supabase/server.ts), and safe health check helper in [health.ts](src/lib/supabase/health.ts).
  - Added shared Zod validation primitives in [common.ts](src/lib/validation/common.ts) and literal domain unions in [domain.ts](src/types/domain.ts).
- **Phase 4 — Local SQL migrations (`text CHECK` constraints):**
  - Added [20261230000001_core_schema.sql](supabase/migrations/20261230000001_core_schema.sql), [20261230000002_rls_and_grants.sql](supabase/migrations/20261230000002_rls_and_grants.sql), [20261230000003_core_helpers_and_rpcs.sql](supabase/migrations/20261230000003_core_helpers_and_rpcs.sql), and [supabase/README.md](supabase/README.md).
  - Recorded owner approvals for P01–P21 (including P12 amending BR04), extra schema timings, Phase 2 deferral, and Phase 3 test project boundary in [implementation_parameters.md](docs/product/implementation_parameters.md) and [decision_register.md](docs/product/decision_register.md).

### Known limitations / Deferred
- **Phase 2 (G01, G03, G06, G08):** Explicitly deferred until physical TV hardware and YouTube API credentials are available. No device/policy validation claimed.
- **Phase 3 live check:** `.env.local` is not configured in this workspace; live Supabase connection test skipped/pending owner credentials.
- **Phase 4 SQL execution:** `docker`, `supabase` CLI, and `psql` are not installed locally; SQL migration execution, RLS policy tests, and concurrency tests are NOT yet executed. No remote push performed.

## [0.3.0] — 2026-12-30

### Added
- Proposed deterministic P01–P21 owner-review parameters, domain rules, room/singer lifecycle, queue, playback command/state contract and scoring rules.
- Proposed system architecture, realtime synchronization, display ownership and security, ADR, integration specifications, database schema/RPC contract and acceptance plan.
- AGENTS.md governance and updated implementation guidelines; complete specification package.

### Changed
- Reconciled original v0.1.0 guidelines with approved product/UI/business decisions, preserving Phase 0 base-template-only scope.
- Prior v0.2.0 product/UI specifications preserved unchanged.

### Known limitations
- All proposed parameters, exact schema/paths/API/state controls and additional safeguards need affected owner approval.
- Physical TV, playback, realtime, auth and database validations not executed; provider official documentation reviewed but actual project quota/terms/rights not validated. No source code or migrations generated.

## [0.2.0] — 2026-12-30

### Added
- Product requirements, scope, decision register with 80 decision entries, UI/UX standards, route/screen specifications and user flows.

## [0.1.0]

### Added
- Initial exploratory implementation guidelines; superseded by later approved product decisions and 0.3.0 governance.
