# Supabase Local Migrations

These SQL migration files implement the approved Phase 4 schema foundation (`text CHECK` constraints, `app_private` canonical schema, `public.room_notices`, RLS, least-privilege grants, immutability triggers, and internal helper functions) derived from [docs/database/schema.md](../docs/database/schema.md) and owner-approved parameters `P01–P21` (2026-12-30).

## Migration Order

1. `20261230000001_core_schema.sql` — Private schema tables, composite same-room FKs, partial unique indexes, deferrable pending queue ordering, `public.room_notices`.
2. `20261230000002_rls_and_grants.sql` — RLS on all tables, revoked default access, `public.room_notices` SELECT policy, `supabase_realtime` publication wiring, immutability triggers for scores and locked singer identity fields.
3. `20261230000003_core_helpers_and_rpcs.sql` — Hardened internal helpers (`normalize_name_key`, `generate_room_code`, `draw_entertainment_score`, `touch_room_notice`, `normalize_pending_positions`).
4. `20261230000004_room_lifecycle_rpcs.sql` — Phase 6 authenticated host RPCs (`create_room`, `get_host_dashboard`, `get_host_room`, `update_room_settings`, `close_room`).
5. `20261230000005_singer_membership_rpcs.sql` — Phase 7 singer membership RPCs (`get_join_context`, `join_room`, `leave_room`, `remove_singer`, `get_room_shell`, `get_host_room_members`). Requires **Anonymous Sign-Ins** enabled in Supabase Auth.
6. `20261230000006_media_search_rpcs.sql` — Phase 8 rate-limit, 24h search cache, and deletable `media_catalog` upsert RPCs (`check_and_consume_rate_limit`, `get_search_cache`, `save_search_cache_and_catalog`, `upsert_media_catalog_entry`).

7. `20261230000007_queue.sql` — Phase 9 authenticated `room_queue` RPC. The read action returns a room snapshot. Normal and priority resolve a YouTube ID to the unique available catalog row. Move, cancel and reorder operate on pending IDs. Reuse the same request UUID for an uncertain retry and a fresh UUID for confirmation.

8. `20261230000008_room_sync.sql` — Phase 10 authenticated room revision and host presence RPC. Migration 0007 received formatting changes only. Do not rerun it if already applied.

9. `20261230000009_playback.sql` - Phase 11 playback controls, display lease and command processing, plus a restricted reconciliation function.

10. `20261230000010_tv_display.sql` - Phase 12 TV projection and guarded native player acknowledgments.

11. `20261230000011_entertainment_scores.sql` - Phase 13 score distribution, TV sound setting and private My Songs scores.

12. `20261230000012_tv_approval.sql` - Host approval for every new TV browser. Replaces private link issuance and blocks legacy claims.

## Short TV link setup

Apply migration 0012 once after 0011 in the authorized test project. Coordinate this change with the app update because old links cannot issue new sessions after the migration. Keep the existing server-only SUPABASE_SECRET_KEY. No new environment variables or publication changes are required. All three results below should be true.

```sql
select
  has_function_privilege('service_role','public.tv_request(text,text,text,text)','EXECUTE') as server_allowed,
  not has_function_privilege('anon','public.tv_request(text,text,text,text)','EXECUTE') as anon_blocked,
  not has_function_privilege('authenticated','public.tv_request(text,text,text,text)','EXECUTE') as browser_blocked;
```

Open host management on the HTTPS origin reachable from your TV. Copy TV link or use Open here. New displays show Waiting for host approval. Check the time and browser hint before approving. Declining or letting the five-minute request expire keeps the current TV connected. Test a replacement in a different browser or device. Approve transfer requires confirmation. Retry with the same URL after denial. Only press Start once the host sees Display ready.

Run `node tests/tv-request.mjs` for the mocked HTTPS handler and `node tests/display.mjs` for the waiting and playback simulation. Verify live notifications separately.

### TV connection troubleshooting

If the TV reports an unavailable function, check the migration 0012 permissions query above. A server log such as `[display] REQUEST RPC_UNAVAILABLE PGRST202` means the API could not resolve the function signature. Once the function is visible, reload the display. Do not rerun 0012 on an already migrated project. If lookup still fails despite the function existing, run `NOTIFY pgrst, 'reload schema';` in the Supabase SQL Editor and retry. For SERVER_AUTH or SERVER_CONFIG, verify the server-only key belongs to the configured project. Never share cookies, credentials or raw request bodies.

## Phase 13 manual setup

After migration 0010, run 0011 once in the authorized Supabase test SQL Editor. It moves the existing TV implementation into app_private and preserves the public RPC signature. Do not rerun 0010. Existing scores are preserved. No new key, publication, package or audio upload is needed.

Run this access check separately. All four values should be true.

```sql
select
  has_function_privilege('authenticated', 'public.my_room_scores(uuid)', 'EXECUTE') as member_rpc,
  not has_function_privilege('anon', 'public.my_room_scores(uuid)', 'EXECUTE') as anon_blocked,
  has_function_privilege('service_role', 'public.tv_display(text,text,jsonb,text)', 'EXECUTE') as tv_server,
  not has_function_privilege('authenticated', 'public.tv_display(text,text,jsonb,text)', 'EXECUTE')
    and not has_function_privilege('anon', 'public.tv_display(text,text,jsonb,text)', 'EXECUTE') as tv_protected;
```

Follow the Phase 13 manual checklist in docs/testing/acceptance_tests.md. Use a keypress or click on the idle TV page before starting to allow local sound. If Web Audio is unavailable, the reveal stays visual.

## Phase 12 manual setup

Run 0010 once after 0009 on the authorized test project. Check all three results are true.

```sql
select
  has_function_privilege('service_role', 'public.tv_display(text,text,jsonb,text)', 'EXECUTE') as server_allowed,
  not has_function_privilege('authenticated', 'public.tv_display(text,text,jsonb,text)', 'EXECUTE') as users_blocked,
  not has_function_privilege('anon', 'public.tv_display(text,text,jsonb,text)', 'EXECUTE') as anon_blocked;
```

Set SUPABASE_SECRET_KEY in .env.local to a secret API key from the same Supabase test project as NEXT_PUBLIC_SUPABASE_URL. Never add a public prefix or send the key to the TV. Restart Next.js. No new publication, service account, package or scheduled task is required.

Serve the app over trusted HTTPS. For same-machine development with a trusted local certificate use `npm run dev -- --experimental-https`. For a separate TV use a reachable HTTPS hostname with a certificate trusted by both devices. Open host management using that same origin. Loopback URLs on a TV point back at the TV.

**With migration 0012 installed.** Copy the short TV URL `/room/[code]/display` from host management. Open it on the TV and approve the pending request in host management. Use the deployed HTTPS origin on another device. The singer QR remains separate. Test decline and transfer as described in the Phase 12 checklist.

Use the short TV link setup above for the current app version.

## Phase 11 manual setup

Run migration 0009 once after 0008 in the authorized Supabase test project's SQL Editor. Run this read-only check separately. All four values should be true.

```sql
select
  has_function_privilege('authenticated',
    'public.playback_control(uuid,text,jsonb)', 'EXECUTE') as host_rpc,
  has_function_privilege('service_role',
    'public.display_playback(uuid,text,jsonb,text)', 'EXECUTE') as display_rpc,
  has_function_privilege('service_role',
    'public.reconcile_playback(uuid)', 'EXECUTE') as reconciler,
  not has_function_privilege('authenticated',
    'public.display_playback(uuid,text,jsonb,text)', 'EXECUTE')
  and not has_function_privilege('anon',
    'public.display_playback(uuid,text,jsonb,text)', 'EXECUTE')
  and not has_function_privilege('authenticated',
    'public.reconcile_playback(uuid)', 'EXECUTE')
  and not has_function_privilege('anon',
    'public.reconcile_playback(uuid)', 'EXECUTE') as browser_restricted;
```

No new environment variables or publication changes are required. Leave the private tables unpublished. Do not put a service key in the app. Open host management and queue a song. Without a ready executor the host should see a waiting message and Start should stay disabled. See Phase 12 for TV authorization and actual player testing. Scheduling the reconciler is separately authorized.

## Phase 10 manual setup

After migrations 0001–0007, run 0008 in the authorized test project's Supabase SQL Editor. No new environment variables are needed. Verify both columns return true.

```sql
select
  to_regprocedure('public.room_sync(uuid,uuid)') is not null as rpc_ready,
  exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public' and tablename = 'room_notices'
  ) as notices_published;
```

If the second column is false, enable public.room_notices in the supabase_realtime publication. Keep the private tables out of the publication. Check two independent browsers using the Phase 10 checklist in docs/testing/acceptance_tests.md.

## Queue, sync and playback tests

Run `node supabase/tests/queue.mjs` with Node 24 and the `pg` driver available to Node, on a disposable PostgreSQL 16 cluster at 127.0.0.1 port 55947 with pgcrypto available and PGPASSWORD set for the local postgres account. Each run creates a database and any missing anon/authenticated/service_role test roles. Discard the test cluster after use. The test loads migrations 1, 2, 3, 7, 8, 9, 10, 11 and 12, omits the Auth foreign key and substitutes session identities. It tests concurrent RPC behavior under the authenticated role. Live Supabase Auth, Realtime delivery and browser flows require separate validation.

## Important Notes

- **Do NOT push to production** without explicit owner authorization, backup review, and passing local/test database verification.
- On standard PostgreSQL instances where `pgcrypto` lives in `public` rather than `extensions`, verify the schema qualification of `gen_random_bytes(...)` in `20261230000003_core_helpers_and_rpcs.sql` against the target Supabase Postgres version before executing.
- Feature RPCs (`create_room`, `join_room`, `reserve_video`, playback commands, display leases, scoring completion, history) are intentionally added in Phases 5–15.

## Verification Commands (once local Docker + Supabase CLI or authorized test project is configured)

```bash
supabase start
supabase db reset
```

## Phase 15 manual setup

After migration 0012, run migrations/20261230000013_session_history.sql once in the Supabase SQL Editor for the test project. No new environment variables are needed. Verify both rows show authenticated access true and anonymous access false.

```sql
select rpc,
  has_function_privilege('authenticated', rpc, 'execute') as authenticated_access,
  has_function_privilege('anon', rpc, 'execute') as anonymous_access
from (values ('public.list_session_history()'), ('public.get_session_history(uuid)')) as checks(rpc);
```

For T35, open Dashboard > Closed sessions > View all. Check a closed test room with a completed song and a cancelled reservation. Only songs with stored scores should show them. Open the same detail URL as a different host and as a former singer. Neither should see any session data. Verify an active room is absent and an account without closed rooms sees the empty state.

## Playback device label

After 0013, run migrations/20261230000014_playback_device.sql in the Supabase SQL Editor. This updates playback_control to include the active browser estimate in owner reads only. Refresh room management and verify Playback after approving a TV link.

## Automatic countdown after an empty queue

Apply `migrations/20261230000015_resume_on_reservation.sql` after 0014. Existing idle rooms require one manual Start because their previous stop reason is unknown. No client update, keys or new scheduled jobs are needed. Verify T31 with a ready display.
