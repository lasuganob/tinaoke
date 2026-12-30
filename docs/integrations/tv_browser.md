# TV Browser Compatibility

Version: 0.3.0 | Status: Validation required (G01/G03/G04/G08)

## Local Phase 12 implementation

The owner approved the local route and manual server secret setup, with hardware tests deferred. Host management issues a single-use fragment at /room/[code]/display. The client scrubs it before calling /api/display. The POST handler requires same-origin HTTPS and exchanges it for a Secure, HttpOnly, SameSite=Strict host cookie scoped by room code and display instance. Credentials and service secrets stay out of client JSON responses. The instance ID is a routing value, never sufficient for access. Web Locks prevent concurrent use of a resumed tab session. Browsers without Web Locks require a new link on reload.

The authorized display checks commands approximately once a second and requests a heartbeat every ten seconds. Database time governs phase changes. The local countdown is presentation only. The lease watchdog removes the iframe when authority expires. Reload without a current load command cannot recreate an interrupted performance. Recovery requires the host. Player error 100 maps to unavailable, 101/150 to embedding denied, and other errors to recovery. Autoplay blocking exposes a local Play on TV action. Native state changes are accepted only for the current started attempt. No ad manipulation or player overlays.

The room QR contains only the public singer join URL. The stored score is shown with an entertainment label. Phase 13 adds an optional Web Audio sparkle. Native Cast remains deferred. See supabase/README.md for setup. Browser compatibility and the real event sequence remain unverified.

## Target experience
Direct authorized display URL, independent landscape display shell and official YouTube player. Host manages from phone or desktop; singer navigation never overlays TV player. External mic/speaker independent, no mic access. Browser-level ads accepted; external ad blockers not a dependency or guarantee.

## Device matrix (fill during separately authorized POC)
| Device/OS version | Browser version | Resolution/D-pad | Official embed | Start/autoplay | ENDED/error | Realtime/lease | Score sound | Verdict |
|---|---|---|---|---|---|---|---|---|
| Actual target TV #1 | TBD | TBD | Not tested | Not tested | Not tested | Not tested | Not tested | Pending |
| Actual target TV #2 if applicable | TBD | TBD | Not tested | Not tested | Not tested | Not tested | Not tested | Pending |
| Desktop browser control comparison | TBD | TBD | Not tested | Not tested | Not tested | Not tested | Not tested | Pending |
| Host/singer phone browsers | TBD | TBD | N/A for singer | N/A | N/A | Not tested | N/A | Pending |

## Test protocol
- Open URL via real remote/text entry, consume authorized token, verify expired/replayed/wrong room links denied, no credential in public QR. Confirm actual auth connection and single lease.
- Render responsive TV waiting QR, 3–10-second countdown, official frame unobstructed, readable now/next outside player, paused/blocked/error/recovery/idle/closed, score label and 5s reveal. Check remote navigation, visible focus, viewport overscan, small/large resolutions.
- Validate player events/config, iframe policy, local activation, natural end → scoring → next, no automatic play after idle, ads accepted. Test non-embeddable/blocked, buffer and network interruption separately.
- Verify TV performance on actual hardware: startup, memory/CPU if measurable, video smoothness/audio sync, N consecutive songs (record N), no heavy animations/asset overhead, reload and stale callback fencing. Keep no numerical performance SLA invented.
- Verify heartbeat/watchdog when backgrounded, TV standby, network off, reconnect, transfer, host disconnect, closing room while offline. No promise instant physical stop if unreachable; actual behavior recorded.
- Fullscreen and screen wake lock only progressive enhancement where supported; handle API denial/release and browser restrictions. No unsupported browser mandatory polyfill without approval.
- Sound between songs optional and original/authorized; verify physical speaker/microphone setup separately, no app mixing.

Exit: evidence per test, device model/browser, observed timings and limitations, explicit owner go/no-go. If TV browser cannot handle official embed/UX, request scope revision before claiming support. No TV test conducted here.
