# Tinaoke Application — Implementation Guidelines

Version: 0.3.0 | Status: Consolidated implementation baseline — pending owner approval and technical validation | Date: 2026-12-30

Supersedes v0.1.0 draft recommendations wherever conflicting. The current decision register incorporates the owner's revised TV connection flow (D06, UX15, UX30). This is the comprehensive remaining planning contract, not a v1.0 production approval or authorization to implement every phase. No source code, database migration, deployment or target-device validation was performed.

## 1. Authority and reading order

1. [Decision register](docs/product/decision_register.md): owner-selected decisions, unresolved TBD-001–021, G01, G03–G08.
2. [Requirements](docs/product/requirements.md) and [feature scope](docs/product/feature_scope.md): product requirements and phase bounds.
3. [Implementation parameters](docs/product/implementation_parameters.md): P01–P21 proposed concrete defaults, NOT approved. Resolve affected before production. Additional exact command/challenge timings proposed in schema need approval too.
4. [UI/UX standards](UI_UX_STANDARDS.md), [routes](docs/ui/routes.md), [screen specifications](docs/ui/screen_specifications.md), [user flows](docs/ui/user_flows.md): presentation and interaction proposal.
5. [Business logic](docs/domain/business_logic.md), [room](docs/domain/room_lifecycle.md), [queue](docs/domain/queue_management.md), [playback](docs/domain/playback_lifecycle.md), [scoring](docs/domain/scoring_rules.md): deterministic conditional contracts.
6. [System design](docs/architecture/system_design.md), [realtime](docs/architecture/realtime_sync.md), [display ownership](docs/architecture/display_ownership.md), [security](docs/architecture/security.md), ADR.
7. [YouTube](docs/integrations/youtube.md), [TV](docs/integrations/tv_browser.md): integration gates.
8. [Database schema](docs/database/schema.md) and [test plan](docs/testing/acceptance_tests.md): proposed persistence/RPC and validation.

Approved explicit owner decisions outrank older exploratory drafts. Detailed proposed rule cannot supersede an approved decision absent explicit approval (e.g. P12 failure circuit breaker). Requirement identifiers link to authoritative product/domain source; do not create competing rules. Use the updated TV approval rules wherever older drafts differ. Use this revision for current implementation governance. If contradictions remain, stop affected task and identify owner choice needed. No code when task is documentation only.

## 2. Product summary (binding)
Private gathering, temporary manually closed room, one active room per registered email/password host, singers join code/QR with unique locked 2–24-character name and selected shared color. Host can sing, identity before first reservation. One TV browser, short display URL and explicit host approval for each new session. Official YouTube APIs only, accept ads, no previews, external microphones/speaker. FIFO unlimited reservations, all singers repeat priority first pending, exact video ID duplicate warning/confirmation, host reorder and remove any pending; countdown protected. Start explicit initially and after host Stop, automatic countdown after a drained queue refills with a ready TV, automatic advance on confirmed end/stop/skip; host Stop returns unfinished current to front; own singer stop terminal/advance; restore queue, restart/skip on interruption. Host absent healthy display continues; song failure retry/confirm skip, auto-skip only absent after resolved timeout. Entertainment scores approved distribution 70–100, default scoring/sound enabled, 3–10s countdown default 5, 5s reveal, no leaderboard, retained read-only closed history.

## 3. Technology and boundaries
Next.js App Router + React + strict TypeScript + Tailwind CSS + shadcn/ui + Lucide + ESLint + npm. Supabase Postgres/Auth/Realtime introduced later; Zod boundary validation, Next server handlers and transactional RPC. Official YouTube Data API/IFrame API, qrcode.react, Vercel deployment subject to terms. Git version control. Stable mutually compatible packages, lockfile. Simple React state first; installable PWA with online-only room activity and a network failure page, no speculative state manager or framework. Keep secrets server-only. Canonical PostgreSQL state with room serialization, role checks, RLS, command/lease/attempt fencing, idempotency and canonical snapshot refetch. Display executes, reports actual player outcomes; no direct arbitrary state writes. No unofficial streams, ad bypass, offline video, microphone capture or proprietary copied assets/interface.

## 4. Phase 0 — base template ONLY
User explicitly prefers step-by-step. Current initial code scope when separately instructed:
- Inspect repository and existing files; initialize in current root if needed, not nested. Preserve documents, env files and unrelated changes.
- Next.js App Router React TS strict, src convention, @/* alias, Tailwind, shadcn/ui, Lucide, ESLint, npm. Minimal responsive neutral starter page and useful folders only.
- No Supabase package/connection, migrations, auth, env secrets, YouTube, room routes, queue/playback/scoring, QR, Realtime, PWA, test frameworks, CI/CD or deployment config. No additional documentation beyond base README/config unless asked.
- Verify install, dev server render, Tailwind/shadcn smoke, lint, typecheck, build with actual commands. Report files/results/blockers. Stop and await user; do not automatically proceed.
Proposed initial dirs: src/app, src/components/ui, src/features, src/hooks, src/lib, src/config, src/types, public. No meaningless stubs or speculative abstractions.

## 5. Incremental implementation stages
The detailed phase boundaries in feature_scope.md govern. Execute only one explicitly requested phase; research/spikes separate. Each phase requires relevant approved parameters and prior gates (not every parameter needed for Phase 0).

| Phase | Target | Before proceeding / exit |
|---:|---|---|
| 0 | Base template | Section 4 only |
| 1 | Universal UI foundation | Review P08/P20 relevant tokens; theme/accessibility primitives; responsive verification |
| 2 | Isolated technical POC | Explicit authorization; actual TV, official embed, end/error/autoplay and basic synchronization; G01/G03/G06/G08 evidence, no production schema |
| 3 | Supabase connection | Env boundary, local or authorized test project connection; no speculative schema |
| 4 | Database migrations | Approve affected P01–P21, domain/RLS/schema/RPC and provider policy; local migration/test only, no remote without permission |
| 5 | Host authentication | P13 approval; permanent email/password, auth/RLS tests |
| 6 | Room lifecycle | P06/P09/P14/P19; one active, manual close, QR/defaults/history |
| 7 | Singer lifecycle | P07/P11/P14/P08; identity, uniqueness, recovery/removal |
| 8 | YouTube search | P05/P21/G06; explicit search, metadata/URL, cache/quota |
| 9 | Queue | P15/16; FIFO/priority/duplicate/cancel/reorder concurrency |
| 10 | Realtime sync | P02/P18, G05/G07; snapshot, notices, reconnect |
| 11 | Playback engine | P01/03/04/10/12/17/18; domain/command transitions, G03–05 |
| 12 | TV browser | Short URL, host approval for each new display, single active lease, real device presentation and recovery. G01/G03/G04. |
| 13 | Scoring | P10/P20/G08; immutable entertainment score, 5s reveal, optional sound |
| 15 | History | P19/P05, owner read-only, cancelled records and data compliance |
| 16 | Integrated testing and deployment | All applicable gates, actual integration/E2E tests, migration/security review and rights/hosting verification, explicit deployment approval |

Phase 2 evidence informs later design. A successful frontend scaffold does not establish device compatibility. POC failure must be recorded; no workaround violating official provider rules. All numeric proposals and screens await review where affected.

## 6. Engineering workflow
Before each phase read AGENTS.md and linked current specs; inspect AGENTS instructions/repo state; propose bounded plan and list blockers. Do not overwrite user work, reset Git or modify production infrastructure. Confirm before destructive changes or scope expansion. Make minimal coherent changes; feature modules own domain concerns, generic components presentation, lib integration, app routing. Follow server/client separation; validate external input with Zod and SQL invariants. Keep types strict, no unreviewed any, suppressed errors or unsafe grants. Use stable supported dependencies only, no experiments without approval.
Environment placeholders documented once integrations authorized, never commit actual secrets. Local/test migrations first; never manually create auth.users or deploy without explicit authorization. Maintain versioned migrations and changelog; update affected specs/tests in same change; controversial decisions ADR.
Error handling: safe code/message, pending actual acknowledgement, no stale optimistic playback, no fabricated data. No in-memory timer for authoritative state. Do not control protected music beyond official authorized embeds and user-directed playback.

## 7. Definition of done (per authorized phase)
- Scope and decisions traceable; no unapproved feature or silent default.
- Actual install/build/lint/typecheck and applicable tests run; report failed/skipped with reasons. No tests installed Phase 0.
- Local/test migrations repeatable and reviewed where applicable, security/RLS/RPC validated, no secrets.
- UI accessible/loading/error/empty/connectivity states verified where applicable; provider/device tests actual where required.
- Update docs and CHANGELOG; final report files, commands and real results, deviations, remaining blockers; stop for next instruction.
- Release requires completed applicable G01, G03–G08, test plan, approval of unresolved relevant parameters, policy/quota/rights/hosting review, security/migration approval and explicit owner deploy.

## 8. Open review checklist
- [ ] Review P01–P21 and additional precise command/challenge timing; resolve every affected TBD before production.
- [ ] Confirm TV devices and actual technical proof; G01/G03/G04/G08.
- [ ] Verify provider project quota, permitted metadata/retention, rights and hosting terms; G06.
- [ ] Approve deterministic state/generation/terminal failure classification, proposed extra circuit breaker and active closure semantics.
- [ ] Approve schema, migration/RLS/RPC, identity/retention and credential design; G05/G07.
- [ ] Approve exact visual tokens/routes and original or authorized celebration sound.
- [ ] Perform actual phase-scoped checks, integration/E2E/device tests; no claims of pass in this package.
- [ ] Promote to 1.0.0 only after owner approves finalized contracts and records evidence.

No application code was implemented by this documentation work. The next code action is whichever bounded phase the owner requests, not automatically full implementation.
