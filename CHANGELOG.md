# Changelog

All notable specification and, once authorized, implementation changes are documented here. Use semantic versioning and Keep a Changelog categories; track application releases separately from specification version until code exists.

## [Unreleased]

### Added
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
  - Added [theme.ts](src/config/theme.ts) (working name `"Karaoke App"`, approved room defaults, 12-color singer palette) and [parameters.ts](src/config/parameters.ts) (approved P01–P21 and schema timing constants).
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
- **Phase 2 (G01–G03, G06, G08):** Explicitly deferred until physical TV/Cast hardware and YouTube API credentials are available. No device/Cast/policy validation claimed.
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
- Physical TV/Cast, playback, realtime, auth and database validations not executed; provider official documentation reviewed but actual project quota/terms/rights not validated. No source code or migrations generated.

## [0.2.0] — 2026-12-30

### Added
- Product requirements, scope, decision register with 80 decision entries, UI/UX standards, route/screen specifications and user flows.

## [0.1.0]

### Added
- Initial exploratory implementation guidelines; superseded by later approved product decisions and 0.3.0 governance.
