# Google Cast Feasibility and Integration

Version: 0.3.0 | Status: Validation required — not a proven implementation

D06/UX30 target TV browser and native Cast. D07 limits all media to official YouTube APIs. Cast sender/receiver SDK is not a replacement for the YouTube IFrame API. Official Cast docs describe supported media formats and custom receiver architecture; they do not establish that a custom receiver can run our complete official YouTube embed plus countdown/score UI. Do not implement or promise this until G02 passes.

## Spike (separately authorized)
1. Identify actual receiver models, sender/browser platforms, supported versions, registered receiver requirements and official supported media/YouTube integration policies.
2. Validate a minimal custom receiver/sender using official permitted playback only, not extracting YouTube stream URLs or passing YouTube watch link as raw media. If official playback cannot be achieved, record failed gate and stop; request owner scope revision. No provider substitution.
3. Verify authorization exchange P04: opaque one-time launch credential via secure supported transport, no public room code authority or secrets in logs. Receiver identity distinct from singer. Confirm new ownership once; stale receiver rejected.
4. Demonstrate actual playback start/pause/resume/restart/skip, confirmed end events, autoplay/activation behavior, official ads/controls/visibility, no overlays, error classification and clearing.
5. Demonstrate dedicated announcement, uncertain connection, recovery, five-second score and optional authorized sound where supported; test transfer TV browser ↔ Cast, device disconnect/receiver restart, host absent continuation.
6. Measure observed latency/stability; record device/browser/SDK versions, actual pass/fail and limitations. Verify registration fees and terms from current official sources if needed (not assumed).
If default/styled receiver does not support required UI/authority, custom receiver may be necessary but does not resolve official playback compatibility by itself. G02 acceptance requires working official integration and policy compatibility; partial results not completion.

## Integration if gate passes
Sender is host control/browser; receiver is single display executor bound to room lease & epoch, receives canonical target and commands from backend, sends matching events. No separate playback queue authority in receiver. Use same presentation states and authorization as TV; receiver transport/credential design must be approved. Native Cast feature unavailable until authorized build and tests. No hidden fallback to raw stream or ad bypass.

Official references reviewed:
- https://developers.google.com/cast/docs/overview
- https://developers.google.com/cast/docs/web_receiver
- https://developers.google.com/cast/docs/media
No physical Cast test, receiver registration or device configuration performed.
