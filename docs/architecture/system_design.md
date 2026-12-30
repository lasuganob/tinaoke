# System Design

Version: 0.3.0 | Status: Proposed architecture contract

Sources [requirements](../product/requirements.md), [feature scope](../product/feature_scope.md), [implementation parameters](../product/implementation_parameters.md), [domain](../domain/business_logic.md). No actual environment or service created.

## Architecture

```mermaid
flowchart TD
  H[Host browser] --> N[Next.js App Router / server handlers]
  S[Singer browser] --> N
  T[Authorized TV browser / validated Cast] --> N
  N --> A[Supabase Auth]
  N --> P[PostgreSQL transactional RPC]
  P --> R[Room revision notices / Realtime]
  R --> H
  R --> S
  R --> T
  N --> Y[YouTube Data API and compliant metadata cache]
  T --> I[Official YouTube IFrame Player API / validated receiver]
  Q[Trusted bounded reconciler] --> P
```

Next.js React TypeScript strict, Tailwind CSS/shadcn/ui/Lucide, npm, Supabase Postgres/Auth/Realtime, Zod validation, qrcode.react, official YouTube APIs; Vercel intended hosting, current plan/cron/rights verification G06. Cast only after G02. React local state by default; no TanStack Query, Zustand, Serwist unless separately justified. Testing later: Vitest, React Testing Library as useful, Playwright multi-context and DB integration; no installation in Phase 0.

## Boundaries
- Public/auth shell; singer shell, owner control shell, independent display shell. Route candidates in [routes](../ui/routes.md).
- Server components by default; browser interaction/Realtime/player isolated client components. Components display snapshots and send typed intents, not own canonical transitions.
- Server handlers authenticate caller, validate Zod schemas, authorize provider/credential actions, call PostgreSQL transaction, return sanitized results. Provider calls outside DB transaction. SQL migrations source of truth.
- Private DB canonical state. Transaction serialization room row; RPCs restricted, private implementation helpers. Realtime signals revisions, not command authority. Display adapter maps official provider events and commands to domain envelope.
- Trusted reconciliation (P18) externally scheduled, authenticated and idempotent; no persistent Vercel process timers. Display due ticks accepted only when current lease and database deadline valid. Verify runtime scheduling/plan before implementation; absence timeout must not claim precision beyond actual scheduling.
- Never expose provider keys, DB service credentials, raw tokens, sensitive private events. Use safe minimal logs.

## Suggested feature layout
```text
src/app/                    # route composition, request handlers
src/components/{ui,shared}  # domain-independent primitives
src/features/{auth,rooms,singers,search,queue,playback,display,scoring,history}/
src/lib/{supabase,youtube,realtime,env,validation}/
src/hooks/
src/config/
src/types/
supabase/migrations/
tests/
```
Create only required directories/code in authorized phase. Avoid speculative abstractions; provider interface only official YouTube modes, not multiple media products.

## Logical API contract (proposed paths, not finalized routes)
| Operation | Proposed entry | Protocol |
|---|---|---|
| host auth/session | Supabase Auth via server/browser integration | authenticated subject |
| create/close/settings | server handler → RPC | request ID, confirmation where required |
| join/leave/remove | server handler → RPC | room code, identity, authorized actor |
| room snapshot | GET server handler or authenticated RPC | role-scoped, revisioned |
| reserve/priority/reorder/cancel | mutation handler/RPC | exact IDs, duplicate challenge, request_id, expected queue version |
| search/resolve video | server-only YouTube proxy | explicit query, allowlisted filters or parsed URL, no key client |
| host commands/singer stop | mutation handler/RPC | current attempt, expected generation, confirmation |
| display issue/claim/transfer/lease | authenticated handlers | proof of display session; epoch fenced |
| display poll/ack/report/tick | authenticated display handler | command/event envelope; no arbitrary queue writes |
| internal reconciliation | trusted scheduled worker | bounded batch, DB clock, least privilege |
| history | owner-only snapshot | paginated if necessary, read-only |

Use typed outcome: success {request_id,room_revision,queue_version,data}; error {code,message,request_id,retry_after?}. Proposed HTTP semantics 400 invalid, 401 no auth, 403 unauthorized, 404 absent/opaque, 409 stale/conflict, 429 rate limit/quota, 503 service unavailable. Validation does not substitute DB invariants. Cache only permitted public/provider data, never share auth snapshots across callers. Use no-store for private state.

## Availability and testing
Treat service outage as degraded and preserve canonical state. Reconnect refetches snapshot; no optimistic playback success. Deploy only after local/test migration and security tests, actual device tests, hosting terms verification, explicit authorization. Metrics: command latency, reconnect, error rate, quota/caching, stale event rejection; no numerical SLA adopted. Do not collect singer audio or secrets. See [realtime](realtime_sync.md), [security](security.md), [database](../database/schema.md), [tests](../testing/acceptance_tests.md).
