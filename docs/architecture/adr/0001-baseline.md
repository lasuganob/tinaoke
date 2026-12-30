# ADR 0001 — Proposed Architecture Baseline

Status: Proposed for owner review | Version: 0.3.0

## Context
Private-gathering multi-device karaoke, one active owner room and authorized TV executor, official YouTube APIs, realtime reservations, entertainment scoring. Product choices in decision_register.md are approved; engineering proposals P01–P21 are not.

## Decisions proposed
- Next.js App Router + Supabase Postgres/Auth/Realtime, approved intended stack. Keep modules feature-oriented and React state simple.
- Postgres authoritative room state; atomic RPC serialized by room row, minimal revision notices, canonical refetch. Selected over client-owned queue to avoid races.
- Display lease/epoch plus generation/attempt fencing and durable command delivery, rather than letting each TV advance independently. Separate logical terminal and physical clear acknowledgement.
- Anonymous Auth guest identity bound to membership, host permanent identity; no custom password table. Direct display link credential separate from join code. P04/P07 subject to approval.
- Dense queue positions for simple private gathering size, exact permutation/revision for host reorder, no per-singer cap. P16.
- Keep provider metadata deletable and independent app history retained. P05/G06.
- Native Cast gating; no unsupported official playback alternatives. G02.
- Propose phase-specific delivery; no global up-front installation of every dependency.

## Consequences and alternatives
Transactions may serialize in-room operations, but avoid double advancement. Revision refetch costs extra reads, mitigated by coalescing. Dense order changes O(N), acceptable for expected small private sessions only after tests; change data structure via ADR if justified without changing behavior. Leases cannot guarantee physical stopping during a network partition, so executor watchdog/clearing barrier required. Anonymous identity is not cross-browser recovery or strong ban. Official provider policy may require metadata redaction. Cast failure requires scope revision, not unofficial workaround.

Review and accept/revise affected parameter IDs before implementation. No test evidence or production approval.
