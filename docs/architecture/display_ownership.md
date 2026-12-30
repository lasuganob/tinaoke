# Display Ownership and Execution Authority

Version: 0.3.0 | Status: Proposed security/transport contract; P03/P04/P18, G02/G04

## Invariants
Exactly zero or one active lease per room; only one authorized executor even if multiple TVs discover/join. Host and singer are human roles. Public room code and QR do not authorize display. Direct URL and native Cast are target methods, no pairing-code UX. Cast official playback/receiver auth must prove capability first.

## Proposed grant exchange
1. Verified owner requests display launch token for active room. Generate CSPRNG 256-bit opaque token, hash stored, room-bound, expires 5 min, single use. Direct URL uses fragment, not query; no tokens in join QR, analytics, logs or Referer. TV consumes via TLS POST and scrubs fragment/history immediately.
2. Server verifies token, atomically consumes; if no valid active executor, issue separate opaque scoped session (hash stored, browser HttpOnly/Secure/SameSite cookie), increment epoch, create lease 30s. If another active display, create pending transfer request that cannot execute or subscribe to privileged state; owner must confirm. Pending request expires with proposed 5-min claim window. No auto takeover.
3. Owner sees actual request/display context, confirms/cancels; validate room/request/expected epoch. Confirm revokes old session, increment epoch, activate new lease, enter RECOVERY if active unfinished; old device is notified best effort and stops on revocation/lease watchdog. Cancel invalidates pending claim, old lease unchanged.
4. New owner never plays stale current video: obtain authoritative snapshot, clear player, report readiness; if interrupted current, owner restart/skip. For Cast secure token exchange transport TBD G02/P04; do not reuse unprotected sender message or assume cookie support.

## Lease
Heartbeat every 10s, server clock extends by 30s (P03). Lease not valid after expires_at <= now. Expired session may not renew; reauthorize/claim under owner policy. Display session credential lifetime proposed bounded by active lease and explicit revocation; hashed at rest, never sent in notices. Host disconnection does not revoke healthy display. Reconciler invalidates expired lease under room lock; current unfinished held in RECOVERY, generation increment. Closed room or transfer revoke immediately.
Watchdog local display stops its own playback upon inability to renew before conservative lease end. Network partition means physical immediate stop cannot be guaranteed; never accept old callbacks and verify new device clear before starting new performance. G04 requires test actual device shutdown/revocation behavior before release.

## Command/event envelope
display_id, room_id, epoch, generation, attempt_id, command_id/unique event_id, seq, event kind, safe payload. Server authenticates session, checks active room, exact lease/epoch/current generation+attempt, command acknowledgment type and legal state. Display cannot choose next video or issue host actions. Accepted actions return canonical phase/revision. Old token after transfer, delayed event, duplicate event id, wrong room, forged attempt rejected. Logical terminal intent wins room transaction and clears generation, not physical schedule. See playback CLEARING barrier.

## Recovery scenarios
- Healthy display and absent host: continue normal cycle; failures apply BR04 absent-host exception only when song-specific.
- Display unavailable: hold queue, recovery not ordinary failure timeout.
- Transfer while playing: new display authorized once confirmed; restart/skip owner decision; no silent auto-resume.
- Reconnect old closed/revoked link: generic denied; no reuse token.
- Owner closes: all credentials/claims/leases revoked, closed screen, best-effort stop. No future callbacks.

Targets: G01/G02/G03/G04, verify network disconnect, actual stale device stops, duplicate ownership requests, direct link replay and Cast handshake. No live credential issuance or device testing.
