# Karaoke Application — Specification Package

Use IMPLEMENTATION_GUIDELINES.md and AGENTS.md for the current reading order. The owner-approved TV connection uses `/room/[code]/display` with explicit host approval for each new browser. This specification update does not implement the change. See docs/architecture/display_ownership.md for the flow and remaining security decisions.

## Documentation map

- Product: requirements, feature scope, decision register, implementation parameters.
- UI: UI_UX_STANDARDS.md, routes, screen specifications, user flows.
- Domain: business logic, room lifecycle, queue management, playback lifecycle, scoring rules.
- Architecture: system design, realtime sync, display ownership, security, ADR.
- Integrations: YouTube, TV browser.
- Database: schema and RPC contract.
- Testing: acceptance tests and validation gates.
- Root: implementation guidelines, AGENTS, changelog.

Use this as the source of truth for incremental work. No application code, migration or infrastructure modification included. Phase 0 is still base template only, when requested. Do not promote to v1.0 before approvals/validation. See [implementation guidelines](IMPLEMENTATION_GUIDELINES.md) and [decision review](docs/product/implementation_parameters.md).
