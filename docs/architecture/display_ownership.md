# Display Ownership and Execution Authority

Status: Owner-approved connection flow. Implemented locally in migration 0012. Live hardware and security checks remain pending.

## Invariants
One room may have at most one active TV browser. The public path `/room/[code]/display` contains no secret. Knowing the room code, visiting the URL or joining as a singer grants no display permissions. No pairing code is required.

## Host approval for every new display
1. The host copies the room’s short HTTPS link, for example `https://<your-domain>/room/WWRUSD/display`. The same link can be typed on the TV. A GET renders only the connection screen. A valid existing browser session may reconnect after server verification.
2. Otherwise the TV submits a same-origin POST for a pending request. Bind it to the active room and requesting browser using private server-issued proof. The TV shows “Waiting for host approval” and can check only its own request status. No room snapshot, commands, playback, heartbeat renewal or event submission is available while pending.
3. Notify the verified room owner and refetch pending requests after reconnect. Present request time and browser/device hints when available. Hints are untrusted. Approve or Decline targets a specific request. Approval is mandatory even when no display is active. If replacing a display, show the interruption warning and require explicit transfer confirmation.
4. Under the room lock, verify ownership, request status, expiry, room and expected epoch. Accept a decision once. Reject stale decisions and invalidate competing requests for the old epoch. Decline, expiry or abandonment leaves the existing display untouched. Offer an explicit retry with a fresh request. Never approve automatically when a lease expires.
5. On approval, revoke any prior executor and advance the epoch atomically. Only the requesting browser may exchange its pending proof for the approved room-scoped session. Rotate the proof, store only credential hashes, and use Secure, HttpOnly, SameSite cookies over HTTPS. Keep secrets out of URLs, logs, notices and the singer QR. Pending proof uses 32 random bytes per room and browser session. Requests expire after five minutes. The room lock limits new requests to ten per rolling minute. Repeat checks with the same proof reuse the pending request. The approved TV exchanges its proof for a distinct session credential during the 30-second lease.
6. After approval the TV connects automatically, clears the player and reports readiness. Initial playback and restart after host Stop require Start. A drained queue resumes automatically once a reservation and a ready authorized display are available. An interrupted performance remains in recovery until the host chooses Restart or Skip.

## Lease
Heartbeat every 10s, server clock extends by 30s (P03). Lease not valid after expires_at <= now. Expired session may not renew; request fresh host approval. Display session credential lifetime proposed bounded by active lease and explicit revocation; hashed at rest, never sent in notices. Host disconnection does not revoke healthy display. Reconciler invalidates expired lease under room lock; current unfinished held in RECOVERY, generation increment. Closed room or transfer revoke immediately.
Watchdog local display stops its own playback upon inability to renew before conservative lease end. Network partition means physical immediate stop cannot be guaranteed; never accept old callbacks and verify new device clear before starting new performance. G04 requires test actual device shutdown/revocation behavior before release.

## Command/event envelope
display_id, room_id, epoch, generation, attempt_id, command_id/unique event_id, seq, event kind, safe payload. Server authenticates session, checks active room, exact lease/epoch/current generation+attempt, command acknowledgment type and legal state. Display cannot choose next video or issue host actions. Accepted actions return canonical phase/revision. Old token after transfer, delayed event, duplicate event id, wrong room, forged attempt rejected. Logical terminal intent wins room transaction and clears generation, not physical schedule. See playback CLEARING barrier.

## Recovery scenarios
- Healthy display and absent host: continue normal cycle; failures apply BR04 absent-host exception only when song-specific.
- Display unavailable: hold queue, recovery not ordinary failure timeout.
- Transfer while playing: new display authorized once confirmed; restart/skip owner decision; no silent auto-resume.
- A revoked or expired session cannot renew. A new browser request requires fresh approval. Closed rooms reject all requests.
- Owner closes: all credentials/claims/leases revoked, closed screen, best-effort stop. No future callbacks.

Verify first approval, simultaneous requests, replay, rejection, expiry, revocation, network loss and device shutdown. Physical testing remains required.
