# Realtime Synchronization

Version: 0.3.0 | Status: Proposed architecture; G05 pending

## Phase 10 local implementation

The owner approved P02 and the server-clock portion of P18 for this phase. Active room screens subscribe to filtered room notices and compare revisions through room_sync. The existing authorized server components reload via router.refresh on subscription, newer revisions and foreground recovery. A 10-second access check also catches missed notices and revocation when RLS suppresses the last event. Only management tabs supply a heartbeat UUID. Closing a tab stops its heartbeat and database freshness expires after 30 seconds. Background throttling can cause an away indication. No playback transitions or scheduled reconciler run here. G05 and G07 still require live evidence.

## Consistency model
PostgreSQL serializes room changes under the room lock. Increment room_revision on each material change and queue_version only for pending order or membership changes. Send minimal revision notices to authorized owners and members. Keep protected records and credentials out of notifications. A notice prompts a role-scoped refetch. See [schema](../database/schema.md) and [business logic](../domain/business_logic.md).

Pending TV requests must reach host management without a manual refresh. Refetch the owner-only request list on relevant changes and reconnect. Keep request details out of shared notices. A pending TV can check only its own decision using browser-bound proof. Require an approved session before allowing display snapshots or commands.

## Subscribe/reconcile protocol
1. Authenticate caller and validate membership; subscribe authorized room notice channel.
2. Once subscribed, fetch canonical snapshot (room state, relevant queue, current performance, settings/permissions, actor-specific view), capture revision.
3. Buffer notice high-water revision while fetching; if newer than snapshot, refetch until converged; coalesce bursts, do not apply stale snapshot over newer one.
4. Mutations submit idempotency and target versions. After receipt reconcile response/refetch. Client may optimistically indicate pending action, not claim success or playback.
5. On reconnect, reauthorize, subscribe, refetch entire snapshot even if events appear continuous. On removed/closed/no longer authorized, drop subscription/clear stale protected data, show terminal status; do not continue mutations.
6. Out-of-order/duplicate notices ignored by revision; revision gap triggers snapshot. No need replay all old notices. Keep command delivery separate.

Room notices publish only after commit; rollback emits no material revision. Presence/heartbeat not necessarily room revisions; show verified freshness and avoid write/revision storm. Presence/lease status fetch separately or emit throttled material changes.

## Host presence (P02)
Host control tab generates scoped client instance ID bound to verified owner. Heartbeat 10s, server last_seen_at; present when any valid heartbeat within 30s. Room active independent. Host page visibility is not a verified presence signal alone; paused/throttled tabs may become absent, document actual behavior. Logout/revocation invalidate session as appropriate; never close room. Absent failure deadline P01 uses continuously absent presence, clear on host return within serialized transaction/reconciler. Exact detection/timing proposals need approval.

## Commands and time
Commands durable private rows with target display epoch/generation, strictly increasing sequence, request ID, attempt, state; display polls on notice/reconnect with bounded backoff and only authorized current session. At-least-once delivery; display keeps dedup receipts in session, doesn't execute lower-generation commands; server validates ack unique command/event. Command poll and lease heartbeat return current authoritative state; stale token denied.
Only server time for deadlines. Display can request tick after countdown/reveal; backend validates expected phase/deadline/epoch. Trusted reconciler can process due absent-host timeout/lease expiry in bounded batch; row lock each room and revalidate. No in-memory scheduled Next.js jobs. If due runs late, transition no earlier than deadline, not assume exact SLA. G05 test timeouts at boundaries/races.

## Failure and reconciliation
Display disconnect -> RECOVERY or safe continuation hold; no inferred ENDED. Lost acknowledgment: poll canonical command and outcome, never replay terminal intent. Stale singer actions rejected and refresh; temporary loss preserves membership. Host absent healthy playback continues. If membership removed during fetch, reject before payload delivery; channel revocation behavior must test (G07). No subscription should grant live data based on join code alone.

## Acceptance
Concurrent priority, reordering conflict, duplicate requests/ENDED, reconnect after missed notice, stale ack after transfer, host presence multitab, lease expiry and timeout race; no double advance or queue loss. Official reference: https://supabase.com/docs/guides/realtime/postgres-changes (reviewed during drafting; validate actual publication and RLS).
