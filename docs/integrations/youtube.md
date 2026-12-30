# Official YouTube Integration

Version: 0.3.0 | Status: Proposed integration; G03/G06 pending

## Allowed architecture
Official YouTube Data API v3 server-side search/metadata and official IFrame Player API on authorized display. No alternate media provider, stream extraction, raw audio/video downloading, offline caching of video, preview on phone, ad interference, overlay covering official player/control/ads or claim ad-free playback. Browser-level blocking outside app not guaranteed, not configured by app.

## Search
Explicit submit only. Validate normalized query and length (proposed 1–200 code points; confirm under P21), coalesce same in-flight query; canonical cache key includes normalized query, filters, page token, locale and any other effective request params. Append karaoke unless the singer specifies karaoke, minus one, minus-one, minus 1 or instrumental. Cache by effective query. Use type=video and videoEmbeddable=true where supported; request only permitted fields. Embeddability search filter does not guarantee playback (restriction/region/removal). Display official title, channel, thumbnail, duration where permitted; use official metadata lookup for duration if necessary, batch IDs. No fabricated artist data. Cache only permitted metadata and enforce project budget.
URL fallback: parse HTTPS known YouTube watch/share/embed URL patterns, extract exact 11-character case-sensitive video ID (allowed A–Z/a–z/0–9/_/-); reject deceptive host, userinfo, unexpected port, unsupported arbitrary URLs. Build upstream request to fixed Google API endpoint, never fetch pasted URL. URL fallback may still require metadata quota; explain if not usable, no quota bypass. No direct video playback on search result.

## Quota and cache
Do not hardcode a claimed current default quota. Check actual Cloud project allocation / quota calculator and endpoint costs before production; explicit search, cache coalescing, rate limits P21, monitor errors and remaining budget. Separate search and metadata counters if allocation differs; use provider responses rather than assuming. No key rotation/project sharding to evade limits.
Developer policies require applicable data refresh/delete rules; official policy reviewed indicates limited non-authorized API data generally must be refreshed/deleted within 30 calendar days. P05 proposes 24h search TTL, refresh metadata before 30-day maximum (target 24 days), purge expired fields if failed. Verify all data categories, stored video IDs and policy obligations; no immutable provider snapshots in history or audit payload. Store independent room/reservation facts and nullable pointer to deletable provider metadata. Never extend cache TTL beyond permitted limit to preserve old display titles. Show unavailable placeholder if metadata must be removed.

## Player adapter
- Load official IFrame API once in client-only display; exact video ID, correct origin/config following docs; ensure player minimum dimensions/controls per policies, no overlay or ads interference.
- Translate onReady (ready, not started), onStateChange (playing/paused/buffering/ended), onError, onAutoplayBlocked to typed event with room/epoch/generation/attempt/event ID. A matching confirmed start+ENDED only natural completion. Ignore stale callbacks on unmount/next load/transfer; cleanup player safely.
- Autoplay blocked -> BLOCKED + visible local activation; no forced mute workaround or assumption remote user action unlocks TV. Preserve current.
- Provider error code details reviewed in official IFrame API reference; verify current documented codes and classify per P12. Invalid/unavailable/not embeddable may be song-specific, environment/config/network errors are not automatically song failure. Never auto-skip unknown outage.
- Commands load/play/pause/restart/clear use supported methods; actual ack/observations only. Never infer end from elapsed duration, ads, buffering or pause. Clear gate before next load; use the documented controls=0 and disablekb=1 parameters for presentation-only playback. Never cover the iframe or interfere with ads.
- No guaranteed access to raw audio/melody or scoring data. Celebration sound between songs from original/authorized asset outside official player, no overlap.

## POC and operational gates
Record API project quota/terms, permitted cache categories/TTL, valid/invalid URL cases, search cache hits/rate limits, unavailable/private/embedding disabled responses, actual authorized TV embed, user activation, natural end and duplicate callbacks, error taxonomy and behavior during ads. Record browsers and model, test with authorized/appropriate videos; do not fetch/download protected music. G03/G06 remain incomplete; verify current rights, public/permitted usage and deployment terms before release.

## Official references reviewed (2026-12-30)
- https://developers.google.com/youtube/terms/developer-policies/
- https://developers.google.com/youtube/data/reference/rest/v3/search/list
- https://developers.google.com/youtube/iframe_api_reference
Before actual deployment also recheck current project quota and services terms in official project console and docs. No live API calls or policy approval obtained.
