# Supabase Local Migrations (Phase 4)

These SQL migration files implement the approved Phase 4 schema foundation (`text CHECK` constraints, `app_private` canonical schema, `public.room_notices`, RLS, least-privilege grants, immutability triggers, and internal helper functions) derived from [docs/database/schema.md](../docs/database/schema.md) and owner-approved parameters `P01–P21` (2026-12-30).

## Migration Order

1. `20261230000001_core_schema.sql` — Private schema tables, composite same-room FKs, partial unique indexes, deferrable pending queue ordering, `public.room_notices`.
2. `20261230000002_rls_and_grants.sql` — RLS on all tables, revoked default access, `public.room_notices` SELECT policy, `supabase_realtime` publication wiring, immutability triggers for scores and locked singer identity fields.
3. `20261230000003_core_helpers_and_rpcs.sql` — Hardened internal helpers (`normalize_name_key`, `generate_room_code`, `draw_entertainment_score`, `touch_room_notice`, `normalize_pending_positions`).
4. `20261230000004_room_lifecycle_rpcs.sql` — Phase 6 authenticated host RPCs (`create_room`, `get_host_dashboard`, `get_host_room`, `update_room_settings`, `close_room`).

## Important Notes

- **Do NOT push to production** without explicit owner authorization, backup review, and passing local/test database verification.
- On standard PostgreSQL instances where `pgcrypto` lives in `public` rather than `extensions`, verify the schema qualification of `gen_random_bytes(...)` in `20261230000003_core_helpers_and_rpcs.sql` against the target Supabase Postgres version before executing.
- Feature RPCs (`create_room`, `join_room`, `reserve_video`, playback commands, display leases, scoring completion, history) are intentionally added in Phases 5–15.

## Verification Commands (once local Docker + Supabase CLI or authorized test project is configured)

```bash
supabase start
supabase db reset
```
