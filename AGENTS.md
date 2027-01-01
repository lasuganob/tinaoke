# AGENTS.md — Tinaoke Application

## Current authority
Read IMPLEMENTATION_GUIDELINES.md first, then the documents it references for the requested phase. Owner decisions in docs/product/decision_register.md are approved; docs/product/implementation_parameters.md P01–P21 are **proposed**. Do not infer that precise proposed parameters, schema or route choices are approved. Current initial code scope is base template only unless owner explicitly requests a later phase. Documentation requests do not authorize application changes.

## Before coding
1. Inspect repository/Git state and relevant instructions; preserve user edits. Read product requirements, feature_scope, UI_UX_STANDARDS, relevant domain/architecture/schema/integration specs and test plan.
2. Identify contradictions, unanswered TBD/Pxx, required gates. Ask owner for decision before dependent production work. Do not substitute old v0.1 recommendations.
3. Present concise bounded plan; execute only requested phase. Stop before destructive changes, production DB migration/deploy, adding service keys, or scope expansion.
4. Use stable compatible dependencies, npm lockfile; do not install future stack just to scaffold.

## Phase 0 guardrail
Only Next.js App Router, React, strict TS, Tailwind, shadcn/ui, Lucide, ESLint, npm, minimal responsive starter and useful empty folders. No auth, Supabase, YouTube, routes for features, schema, tests/CI, PWA, deployment, speculative business logic. Verify core commands then stop.

## Implementation rules when authorized
- Feature-specific code in src/features, reusable UI in components, app routes thin, provider infrastructure in lib. Server components default; client only interactive/browser boundaries.
- TypeScript strict, Zod trust boundary, SQL constraints/transactions, no password table, no unreviewed any/errors suppression. PostgreSQL canonical, Realtime notification/refetch only; atomic queue and advancement, one authorized executor, correct epoch/attempt/generation/idempotency.
- Verify identity/room/action server-side; no secret exposure, no service role client, no protected table direct write. RLS and restricted RPCs. No hardcoded credentials, public display authority by room code or client-side host role claims.
- Preserve UX decisions: dark-only violet/pink direction, four singer destinations, name/color, no previews, loading/error/connection states, confirmations, TV presentation independent and official player unobstructed, scores entertainment only.
- Official YouTube only. Accept ads. Never modify ad behavior, extract raw streams or download video. The short TV URL requests access only. Require verified host approval for every new display, including the first.
- Never add reservation cap, priority cap, room expiry, history auto-delete, alternate roles, microphone scoring, or leaderboard. Follow D13 for empty queues. Require Start initially and after host Stop. Host-present failure requires retry/confirmed skip; absent-host exception only after resolved timeout.
- Never claim test results, device compatibility, deployment, or implementation performed without actual evidence.

## End each task
Run authorized validation commands, fix introduced defects, update docs/CHANGELOG/tests for behavioral changes. Report actual pass/fail/skipped, files/versions, decisions and blockers, and stop. Do not proceed to another phase automatically. If finishing a documentation task, do not generate code.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
