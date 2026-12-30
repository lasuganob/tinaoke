# Security and Authorization

Version: 0.3.0 | Status: Proposed contract; owner and technical review required

## Threat model
Private gatherings are not a trusted network. Room-code guessing, malicious singer, forged owner/display, duplicate event/replay, forged display requests, approval spam, cross-room leaks, stale session after removal, quota abuse, unsafe URL fetching and auth token logging are in scope. Compromised client can misreport player events; no claim of cryptographically proving actual singing or trusted playback from a browser. Mitigate with active lease, event/attempt fencing, legal transitions and owner control.

## Auth model (P07/P13)
- Supabase permanent email/password host; proposed email verification before creation, standard provider reset; no OAuth. Server verifies authenticated user, owner and non-anonymous status, not supplied email/name.
- Guest anonymous Supabase Auth gives real authenticated subject, not the public anon API key. Treat same-browser recovery as credential-based, not name-based. Guest cannot create rooms. Host may acquire singer membership. Auth sessions and membership state distinct. Owner sign-out does not close room.
- Use identity and session verification server-side; handle auth expiration/revocation. Anonymous Auth storage/cleanup must preserve independent app history per P19; cross-device recovery not promised.
- Every join/action validates active member/owner and room, including same-browser credential after removal/close. P11 removal blocks subject, not reliable person ban.

## Authorization and storage
- Use RLS on every exposed table. Proposed private schema for canonical tables, protected RPC/API projections; authenticated room notice only minimal safe revision, access by live membership or owner. No direct client writes to state, queue, membership, scores, commands, tokens. Browser public/publishable key only; server secrets never serialized. Restrict grants, function EXECUTE, exposed schemas, views and service access.
- Prefer security-invoker where feasible; hardened SECURITY DEFINER in private schema for transactional needs with explicit actor authorization, empty/fixed search_path, fully qualified refs, restricted owner/grants. Do not trust user-supplied actor_id; derive from verified JWT or restricted server-only display/reconciler role. No arbitrary public SQL execution. RLS policy helper must avoid recursion and be narrowly scoped. Test using actual anon/authenticated roles, not owner/service role only.
- Follow [display ownership](display_ownership.md). Authorize every request and decision server-side. Require TLS, same-origin POST, CSRF protection and browser-bound proof. Keep only hashes at rest. Limit duplicate requests and throttle abuse. Treat device labels as hints. Do not reveal room details to unapproved clients. Only the verified owner may approve or decline a specific pending TV.
- Rate-limit P21 centrally across instances: authenticated subject and join IP; avoid unbounded anon accounts/search spam. Temporary throttles with retry-after, not reservation quota. Query normalization and bounded validation, no arbitrary upstream URL fetch or server-side proxy to untrusted address.
- Never cache private user-specific pages/snapshots publicly; use no-store, avoid shared cache on auth routes. CORS allowlist, security headers compatible with official embed; CSP/frame-src only necessary origins verified G03. Do not disable browser security to work around TV.

## Secrets and privacy
Env examples placeholders only: NEXT_PUBLIC_SUPABASE_URL, public/publishable key, server YOUTUBE_API_KEY; privileged credentials only in scoped server runtime if approved. No service-role key in client; separate dev/test/prod, restrict API key to intended service. Redact cookies/passwords/token hashes/header/auth URLs, user names from unnecessary logs. No mic recording. Data retention independent room facts; provider metadata compliant deletion/refresh P05. Owner closed history only proposed P19; deletion/legal/privacy requests policy not finalized. Do not auto-delete retained room history because room ends or anonymous identity expires.

## Test before production
Unauthorized room read/mutation, ownership spoof, forged member/singer name, anonymous host creation, duplicate name race, stale removed membership, join enumeration/throttle, direct URL unauthorized/replay/expiry/transfer, CSRF, input URL SSRF, no secret bundle/log exposure, RLS/RPC permissions, provider metadata expiration. Test actual policies and roles. Official references reviewed: https://supabase.com/docs/guides/auth/auth-anonymous ; https://supabase.com/docs/guides/database/postgres/row-level-security ; https://supabase.com/docs/guides/database/functions . Provider capabilities subject to target version/config verification.
