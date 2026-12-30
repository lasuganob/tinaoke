# Karaoke Application — Specification Package

This is documentation only, not a runnable project. Extract to repository root; review conflicts with existing docs before replacing any file. This full package includes prior product and UI specifications byte-for-byte plus remaining planning documents. Use IMPLEMENTATION_GUIDELINES.md v0.3.0, then AGENTS.md and the document reading order. All prior owner decisions are preserved. P01–P21 are proposed deterministic defaults; review explicitly. Actual TV/Cast/YouTube project/security/DB integration tests remain pending.

## Documentation map

- Product: requirements, feature scope, decision register, implementation parameters.
- UI: UI_UX_STANDARDS.md, routes, screen specifications, user flows.
- Domain: business logic, room lifecycle, queue management, playback lifecycle, scoring rules.
- Architecture: system design, realtime sync, display ownership, security, ADR.
- Integrations: YouTube, Google Cast, TV browser.
- Database: schema and RPC contract.
- Testing: acceptance tests and validation gates.
- Root: implementation guidelines, AGENTS, changelog.

Use this as the source of truth for incremental work. No application code, migration or infrastructure modification included. Phase 0 is still base template only, when requested. Do not promote to v1.0 before approvals/validation. See [implementation guidelines](IMPLEMENTATION_GUIDELINES.md) and [decision review](docs/product/implementation_parameters.md).
