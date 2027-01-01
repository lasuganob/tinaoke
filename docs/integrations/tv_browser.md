# TV Browser Compatibility

Version: 0.3.0 | Status: Validation required (G01/G03/G04/G08)

## Local Phase 12 implementation

**Short TV link (migration 0012).** The homepage **TV Display** dialog trims and uppercases the entered code and opens the same route as the short HTTPS path `/room/[code]/display`. A new browser shows “Waiting for host approval”. The owner reviews the request and chooses Approve or Decline. Approval connects that browser automatically. A second display requires explicit transfer confirmation. See [display ownership](../architecture/display_ownership.md) for session binding, expiry and reconnect behavior.

The authorized display checks commands approximately once a second and requests a heartbeat every ten seconds. Database time governs phase changes. The local countdown is presentation only. The lease watchdog removes the iframe when authority expires. Reload without a current load command cannot recreate an interrupted performance. Recovery requires the host. Player error 100 maps to unavailable, 101/150 to embedding denied, and other errors to recovery. Autoplay blocking exposes a local Play on TV action. The TV hides player controls and disables keyboard shortcuts. The browser or OS may still handle media keys. Report actual player events for the current attempt. Host playback commands and the current singer stop action remain available. No ad manipulation or player overlays.

The room QR contains only the public singer join URL. The stored score is shown with an entertainment label. Phase 13 adds an optional Web Audio sparkle. See supabase/README.md for setup. Browser compatibility and the real event sequence remain unverified.

## Immersive playback

Use the full browser viewport for loading, playing, buffering and pause. Keep the same iframe through these transitions. Only blocked autoplay reserves a separate row for local activation. The idle screen offers browser fullscreen by user gesture where supported. Never force fullscreen, stretch video or place content over the embed.

## Target experience
Short URL with host approval, independent landscape display shell and official YouTube player. Host manages from phone or desktop; singer navigation never overlays TV player. External mic/speaker independent, no mic access. Browser-level ads accepted; external ad blockers not a dependency or guarantee.

## Device matrix (fill during separately authorized POC)
| Device/OS version | Browser version | Resolution/D-pad | Official embed | Start/autoplay | ENDED/error | Realtime/lease | Score sound | Verdict |
|---|---|---|---|---|---|---|---|---|
| Actual target TV #1 | TBD | TBD | Not tested | Not tested | Not tested | Not tested | Not tested | Pending |
| Actual target TV #2 if applicable | TBD | TBD | Not tested | Not tested | Not tested | Not tested | Not tested | Pending |
| Desktop browser control comparison | TBD | TBD | Not tested | Not tested | Not tested | Not tested | Not tested | Pending |
| Host/singer phone browsers | TBD | TBD | N/A for singer | N/A | N/A | Not tested | N/A | Pending |

## Test protocol
- Enter the short URL on the actual TV. Verify pending, approval, decline, expiry, retry and reconnect. Test the same link in another browser and confirm that only the approved session can execute.
- Render responsive TV waiting QR, 3–10-second countdown, current and next turns during countdown and scoring, unobstructed full-viewport player, paused/blocked/error/recovery/idle/closed, score label and 5s reveal. Check remote navigation, visible focus, viewport overscan, small/large resolutions.
- Validate player events/config, iframe policy, local activation, natural end → scoring → next, automatic countdown on refill after queue exhaustion, manual Start initially and after host Stop, ads accepted. Test non-embeddable/blocked, buffer and network interruption separately.
- Verify TV performance on actual hardware: startup, memory/CPU if measurable, video smoothness/audio sync, N consecutive songs (record N), no heavy animations/asset overhead, reload and stale callback fencing. Keep no numerical performance SLA invented.
- Verify heartbeat/watchdog when backgrounded, TV standby, network off, reconnect, transfer, host disconnect, closing room while offline. No promise instant physical stop if unreachable; actual behavior recorded.
- Fullscreen and screen wake lock only progressive enhancement where supported; handle API denial/release and browser restrictions. No unsupported browser mandatory polyfill without approval.
- Sound between songs optional and original/authorized; verify physical speaker/microphone setup separately, no app mixing.

Exit: evidence per test, device model/browser, observed timings and limitations, explicit owner go/no-go. If TV browser cannot handle official embed/UX, request scope revision before claiming support. No TV test conducted here.
