# TV Browser Compatibility

Version: 0.3.0 | Status: Validation required (G01/G03/G04/G08)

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
