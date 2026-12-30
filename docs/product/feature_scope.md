# Karaoke Application — Feature Scope and Delivery Boundaries

Version: 0.2.0 | Status: Consolidated draft | Date: 2026-12-30

## 1. Scope control

The approved target is a private-gathering karaoke web application, not an exact clone of an existing product. This file defines eventual scope and proposed incremental delivery, not permission to begin coding. See [decision register](decision_register.md) for exact owner decisions and [requirements](requirements.md) for functional contracts. A feature may be approved in concept but blocked until related TBDs and technical gates are resolved.

The user's current development preference is **start with the base template only, then proceed step by step**. Do not install integrations or implement features in the base-template phase. This documentation task creates no application code and does not confirm the state of the user's actual repository.

## 2. Scope by capability

| Capability | Status | Scope / dependency |
|---|---|---|
| Next.js base template | Current initial code scope when separately requested | Next.js App Router, React, strict TS, Tailwind CSS, shadcn/ui, Lucide, ESLint, npm; neutral starter page and minimal folders. |
| Universal UI foundation | Approved direction; exact tokens proposed | Dark-only modern entertainment, violet/pink, responsive and accessible primitives, consistent feedback; TBD-008. |
| Host authentication | In target | Email/password, secure auth and recovery; TBD-013. |
| Room creation and closure | In target | One active room per host, name and defaults, code/QR, manually close only, cancel pending and keep records; TBD-006/009. |
| Singer identity and participation | In target | Name and selected color, 2–24 characters, unique locked name, shared colors, host may sing, same-browser recovery, leave/removal cancellation; TBD-007/011/014. |
| YouTube search and URL fallback | In target, policy-gated | Explicit submit, permitted metadata cache, quotas, validated URL fallback, no previews; TBD-005, G06. |
| Reservation queue | In target | FIFO, unlimited count, own repeated priority next pending, host reorder and moderation, duplicate ID warning/confirmation, committed singer protected; TBD-015/016. |
| Live synchronization | In target | Authoritative snapshot, room-scoped updates, reconnection, concurrency, host presence; TBD-002, G05/G07. |
| Host controls | In target | Start, pause, resume, restart, confirm skip, confirm session stop and requeue, retry/recovery; TBD-001/012/017/018. |
| Singer stop | In target | Confirm stop own current song and advance; explicit leave or removal during performance stops and advances. |
| TV browser display | In target, feasibility-gated | Direct URL, authorized display, unobstructed official player, countdown, status and score screens; G01/G03/G04. |
| Native Cast | In target, feasibility-gated | Official media playback and custom presentation on compatible receiver; G02; no fallback to unofficial streams. |
| Display authority and recovery | In target | Single display, host-confirmed ownership transfer, restore queue and restart/skip; TBD-003/004, G04. |
| Entertainment scoring | In target | Approved 70–100 weights, default on, host toggle, 5-second reveal, optional celebration sound default on, no leaderboard; TBD-010, G08. |
| Room history | In target | Retained songs, singers and scores; permanently closed read-only, cancelled pending records retained; TBD-019. |
| External microphone/speaker | User-provided setup | No app microphone capture, mixing or pitch analysis. |
| Wake lock/fullscreen | Progressive enhancement, proposed | Only where compatible; no background playback guarantees. G08. |

## 3. Explicit exclusions and deferrals

Outside approved product scope:
- Public/discoverable rooms, public profiles, follower/social feeds, commercial subscriptions, advertising monetization features, payments.
- Exact reproduction of another app's proprietary interface, media, branding or code.
- YouTube streaming extraction, ad blocking/bypass inside app, downloading videos, offline YouTube playback, unofficial playback APIs.
- Local/alternative media providers, preview playback on singer device, pitch/rhythm analysis, voice recording, browser mic mixing, audio calibration, audience ratings, leaderboards.
- Voting, fairness rotation, priority quotas, per-singer reservation count caps, recommendation engines.
- Automatic room expiry, automatic seven-day room deletion, reopening old rooms, multi-room hosting, concurrent active display execution.
- Device-pairing-code flow as primary UI, phone mirroring/HDMI as required target methods (older proposal superseded).
- Native mobile apps, browser push notifications, full PWA/offline support. Additional features require explicit scope change.

The scoring method is entertainment only, and ads are accepted; browser ad blockers are external and not guaranteed. Native Cast is **not excluded** but cannot be implemented as a production feature until official compatibility is demonstrated.

## 4. Incremental implementation plan (proposed sequencing)

Each phase needs explicit user instruction, a bounded plan, relevant resolved specifications and actual verification before moving on. A spike may be authorized separately and discarded; do not confuse mock screens with functional features. Phases are a proposed dependency order, not dates or delivery guarantees.

| Phase | Deliverable | Prerequisites / exit criteria |
|---:|---|---|
| 0 | Base template only | Inspect repo; preserve documents; scaffold current directory with core frontend stack; clean responsive starter renders, lint/typecheck/build pass. No Supabase, YouTube, routes beyond starter, tests/CI/deployment config or business logic. |
| 1 | Universal UI foundation | Review UI/UX standards, approve affected TBD-008 values; establish theme, typography, accessible primitives, reusable states; no live integration. Verify responsive and keyboard checks. |
| 2 | Isolated technical POC | Test actual TV browser, official embed, start/ended/error/autoplay, Cast feasibility, basic cross-device command and celebration presentation as authorized. Record pass/fail and device model/browser. G01–03, G06, G08. No production schema assumed. |
| 3 | Supabase setup | Connection and environment validation; secure server/browser boundary. No speculative production migrations. |
| 4 | Database migrations | Final domain, schema, RLS/RPC and security contracts approved; migrate local/test database, verify repeatable clean setup and concurrency/security. |
| 5 | Host auth | Email/password; resolve verification/reset and security. Test login/logout, access denial and recovery. |
| 6 | Room management | One active room invariant, name/default settings, manual closure, code/QR, history retention contracts. |
| 7 | Singer membership | Name/color selection, unique locked names, credential recovery, explicit leave/removal; cross-room denial and host singer identity. |
| 8 | Media search | Official API, explicit-submit, compliant cache, URL validation, quota handling; G06 verified. |
| 9 | Queue | Transactional FIFO/priority and duplicate confirmation, moderation, cancellation, committed protection. Concurrent mutation tests. |
| 10 | Realtime | Room-scoped notifications, canonical refetch, missed-event and reconnect handling, host presence. |
| 11 | Playback engine | Authorized executor, state machine, countdown, stop/skip/restart, timeout exception, failure handling, lease transfer and idempotent events. |
| 12 | TV browser display | Dedicated screens, direct URL auth, remote navigation, actual TV tests, recovery; G01/G03/G04. |
| 13 | Entertainment scoring | Approved band distribution, resolved eligibility and one-time score persistence, 5-second reveal, optional original/licensed sound, no rankings. |
| 14 | Native Cast | Only after G02 proves support; single authorized executor and presentation transitions. No unofficial workaround; obtain scope revision if infeasible. |
| 15 | Session history | Read-only retained rooms, songs, singers and scores; privacy and provider compliance, cancelled records. |
| 16 | Integrated verification and deployment | All acceptance tests, devices, security, quotas, accessibility, lint/typecheck/build, integration and E2E tests; hosting terms verified; owner authorizes deployment. |

Scaffolding and product implementation are different activities. Do not retroactively treat Phase 0 as evidence that TV, Cast, backend, or playback works.

## 5. Base template guardrails (Phase 0)

Allowed: core Next.js/React/TypeScript/Tailwind/shadcn/ui/Lucide/ESLint/npm setup, minimal landing page, src/app, components/ui, empty feature/hooks/lib/config/types folders when useful, import alias, basic README and framework config. Preserve existing files. Choose stable compatible versions; avoid speculative abstractions.

Not allowed in this phase: Supabase installation or database connection, env secrets, Auth, YouTube APIs/playback, QR logic, room/singer routes, realtime, scoring, test framework installation, CI/CD or deployment, Zustand/TanStack Query/Serwist. Do not generate extra documentation unless requested. Future phases may introduce them as scoped.

Exit: actual install, dev server render, Tailwind/shadcn smoke check, lint/typecheck and build verified; report commands and limitations. Stop and await next instruction.

## 6. Documentation track (separate from code)

1. Product requirements, scope and decision register (this package).
2. Universal UI standards (this package; exact tokens still proposed).
3. Routes, screen specifications and user flows.
4. Domain contracts: business logic, room lifecycle, queue management, playback lifecycle, scoring rules.
5. Architecture: system design, realtime sync, display ownership, security, ADRs.
6. Integration specs and isolated technical validation: YouTube, Cast, TV browser.
7. Database schema: deterministic tables, constraints, RLS, RPC, migrations plan.
8. Updated implementation guidelines and AGENTS.md, changelog and explicit owner approval.

Before dependent work, reconcile old IMPLEMENTATION_GUIDELINES.md with decisions in this package. Maintain one authoritative location for each rule, use references rather than competing specifications. Do not promote a draft to v1.0.0 based solely on completed decision entries.

## 7. Acceptance and release gates

- Product-level scenarios AC-01–16 in requirements.md.
- G01–08 in decision_register.md, with actual evidence for device and provider integration.
- Domain acceptance: room and identity invariants; correct cancellation/priority/duplicate behavior; no double advancement; no stale display authority; explicit start after idle; host absent failure exception bounded by resolved timeout; recovery preserves queue.
- Security acceptance: RLS/RPC integration tests and cross-room/role denial, secret separation, revoked credential denial, direct URL cannot authorize by room code alone.
- UI acceptance: mobile navigation and TV readability, keyboard/D-pad where supported, loading/error/empty/reconnect states, no obscured player, accessible confirmations.
- Scoring acceptance: matches approved probability band configuration; deterministic tests of branch boundaries plus distribution sampling tolerance defined later; scores honestly labeled.
- Release readiness: production checks and applied migrations verified, critical blockers resolved or scope revised with owner approval. No claims of passing checks not performed.

## 8. Change management

If a request expands scope, document new decision and impacted requirements, phases, gates and tests before implementation. Unanswered decisions remain TBD rather than inferred defaults. Optional tools and extra integrations are not pre-approved simply because they were mentioned. No actual code, test, deployment or infrastructure change was made for this specification package.
