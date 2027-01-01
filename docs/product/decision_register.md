# Tinaoke Application — Decision Register

Version: 0.2.0 | Status: Consolidated draft | Date: 2026-12-30

## Authority and usage

This register records the owner's selections from the product, UI/UX and targeted business-rule discussions. **Approved** means the owner selected that behavior, not that implementation or provider feasibility has been approved. **Proposed** is an unapproved recommendation; **TBD** is unresolved; **Validation required** is a technical gate. No agent may silently finalize these items.

The latest explicit owner decision supersedes an older conflicting draft recommendation. UX30 resolves UX15; UX48 was subsequently approved. All 19 D entries, 50 UX entries (including the UX15/UX30 cross-reference), and 11 BR entries have selections. The original root implementation guidelines v0.1.0 remain unmodified and are stale wherever they conflict with this register. Reconcile them before affected production implementation.

Related files: [requirements](requirements.md), [feature scope](feature_scope.md), [UI/UX standards](../../UI_UX_STANDARDS.md). Future domain, architecture, security, integration and database specifications must trace their rules back to these decisions.

## Product decisions (approved)

| ID | Topic | Owner-selected behavior |
|---|---|---|
| D01 | Audience | Private gatherings only. |
| D02 | Room lifetime | Temporary session; see UX31–32 and UX50. |
| D03 | Identity | Registered host; guests enter a singer name when joining, without a conventional account. |
| D04 | Joining | Room code and QR code. |
| D05 | Roles | Host and singer; display is a technical responsibility, not a separate human role. |
| D06 | Playback devices | TV browser with host approval. Immersive playback fills the viewport. Show room and queue information between songs. Validate playback on target hardware. |
| D07 | Provider | Official YouTube APIs only. |
| D08 | Ads | Accept ads; browser-level ad blocking, if present, remains external and is not guaranteed or implemented by the application. |
| D09 | Ordering | FIFO with priority reservations and manual rearrangement. |
| D10 | Limits | Unlimited reservations; no product-level count cap. |
| D11 | Duplicate policy | Warn and require confirmation. |
| D12 | Singer permissions | Add songs, remove own pending songs, stop own playing song. |
| D13 | Advancement | Owner revision 2027-01-01. Host starts the first song and restarts after Stop. Advance on confirmed end or skip. When a running queue empties, automatically count down the next reservation once an approved display is ready. |
| D14 | Failure | Display error and require confirmed skip; refined by BR04 and BR10. |
| D15 | Recovery | Restore queue; interrupted song recovery per UX13. |
| D16 | Search | Explicit-submit search, compliant cache, URL fallback. |
| D17 | Retention | Keep room data and session history; no seven-day automatic room-data deletion. |
| D18 | Microphone | External microphone and speaker. |
| D19 | Scoring | Include scoring; entertainment method per UX08. |

## UI/UX decisions (approved)

| ID | Topic | Owner-selected behavior |
|---|---|---|
| UX01 | Visual direction | Modern entertainment. |
| UX02 | Theme | Dark only. |
| UX03 | Host participation | Host can also sing. |
| UX04 | Singer navigation | Home, Search, Queue, My Songs. |
| UX05 | Priority access | All singers. |
| UX06 | Priority placement | Move to next pending position. |
| UX07 | Announcement | Host-configurable countdown. |
| UX08 | Scoring method | Entertainment score, not microphone-based assessment. |
| UX09 | Score reveal | Five seconds. |
| UX10 | Preview | No song preview. |
| UX11 | Identity display | Name and color; selection refined by UX17. |
| UX12 | Stop own song | Confirm and mark as stopped. |
| UX13 | Interrupted song | Host chooses restart or skip. |
| UX14 | History | Songs, singers and scores. |
| UX15 | TV connection | Open the short room display URL and wait for host approval (UX30). |
| UX16 | Palette | Violet and pink entertainment palette. |
| UX17 | Color assignment | Singer selects own color. |
| UX18 | Name uniqueness | Require unique singer names per room. |
| UX19 | Name editing | Locked after joining. |
| UX20 | Existing priority | Allow prioritizing own pending songs. |
| UX21 | Priority confirmation | Immediate with feedback (duplicate confirmation still applies to new duplicate reservations). |
| UX22 | Stop own song | Automatically advance to next song. |
| UX23 | Score range | 70–100 weighted random. |
| UX24 | Scoring setting | Host may enable or disable. |
| UX25 | Celebration sound | Optional host setting. |
| UX26 | Countdown range | 3–10 seconds. |
| UX27 | Notifications | In-app notification and highlighted next turn. |
| UX28 | Leaderboard | None; individual scores only. |
| UX29 | Room creation | Room name with default settings. |
| UX30 | TV connection | Owner update (2027-01-01) — Homepage **TV Display** accepts a room code and opens the existing display URL. Direct links remain supported. `/room/[code]/display` requests access. Host approves or declines every new TV, including the first. No pairing code. Approved TV connects automatically. |
| UX31 | Active rooms | One active room per host. |
| UX32 | Expiration | Close manually only. |
| UX33 | Host authentication | Email and password. |
| UX34 | Colors | Shared colors allowed. |
| UX35 | Name length | 2–24 characters. |
| UX36 | Default countdown | Five seconds. |
| UX37 | Default scoring | Enabled. |
| UX38 | Default sound | Enabled. |
| UX39 | Host disconnection | Continue automatic playback while display is connected. |
| UX40 | Display ownership | One display with confirmed ownership transfer. |
| UX41 | Host controls | Start, Pause, Resume, Restart, Skip, Stop. |
| UX42 | Host Stop | Return current song to front of pending queue. |
| UX43 | Host Skip | Confirm, then automatically advance. |
| UX44 | Host queue management | Reorder, prioritize and remove any pending song. |
| UX45 | Priority during countdown | Do not interrupt announced singer. |
| UX46 | Singer leaves | Remove all pending reservations. |
| UX47 | Host removes singer | Remove singer and cancel pending reservations. |
| UX48 | Distribution | Previously proposed weighted distribution approved; see table below. |
| UX49 | Settings | Reset to application defaults for each room. |
| UX50 | Closed rooms | Permanently closed, read-only. |

## Targeted business-rule decisions (approved)

| ID | Topic | Owner-selected behavior |
|---|---|---|
| BR01 | Temporary disconnection | Preserve singer identity and reservations. |
| BR02 | Leaves/removed while performing | Stop current song, cancel pending songs, advance. |
| BR03 | Repeated priority | Unlimited priority actions. |
| BR04 | Host absent on failure | Automatically skip after timeout. Exact timeout and presence rules TBD. |
| BR05 | Host Stop | Confirm, return song to front, restart from beginning when explicitly started later. |
| BR06 | Transfer display while playing | Enter recovery; host chooses restart or skip. |
| BR07 | Duplicate detection | Exact YouTube video ID only, not inferred title matches. |
| BR08 | Identity recovery | Restore identity on same browser and room. |
| BR09 | Host singer identity | Host chooses singer name and color before first reservation. |
| BR10 | Failure actions | Allow retry or confirmed skip. |
| BR11 | Close with pending songs | Cancel and retain reservation records. |

## Approved score distribution (UX48)

| Inclusive integer score band | Probability |
|---|---:|
| 70–79 | 3% |
| 80–84 | 7% |
| 85–89 | 20% |
| 90–94 | 35% |
| 95–99 | 33% |
| 100 | 2% |
| Total | 100% |

Uniform integer selection within the chosen band was part of the illustrated proposal (mean 91.585, approximately 91.6; P(score ≥ 90) = 70%). Record the result only once per completed performance is a proposed integrity rule; full eligibility and timing remain TBD-010. Scores are for entertainment only and are not claims about vocal ability.

## Reconciliation with older draft

| Earlier proposal | Controlling decision |
|---|---|
| 24-hour inactivity expiration | UX32: manual closure only. |
| Seven-day retention/deletion | D17, UX14, UX50, BR11: retain history, closed read-only, cancel and retain pending records. |
| Three pending songs per guest | D10: unlimited. |
| Host-only priority or ordinary FIFO only | UX05–06, UX20–21, BR03: everyone can prioritize own pending songs repeatedly, first pending position. |
| Phone mirroring/HDMI baseline | D06, UX30 select an independent TV browser with host approval. |
| Host/player/guest as three human roles | D05: only host and singer; display is an authorized executor. |
| Pairing-code flow | UX30 uses the short URL and host approval. |
| Automatically skip permanent errors unconditionally | D14, BR04, BR10: host may retry or confirm skip; absent host gets timeout exception. |
| Choose resume position after interruption | UX13, BR06: restart or skip. |
| No scoring | D19, UX08, UX23–25, UX48: entertainment scoring included. |
| Auto-assigned colors or editable name | UX17–19, UX34: select color, shared colors allowed, name unique and locked. |
| Light/dark toggle | UX02: dark only. |

No automatic failure skip is authorized while the host is present. Distinguish a song failure from display loss and autoplay blockage; avoid consuming the queue during systemic outages (proposed safeguards, TBD-012).

## Open decisions and technical parameters

No values in this table are approved by this document. Owners/agents must resolve the dependent decisions before implementing the affected behavior.

| ID | Open issue | Resolution document / gate |
|---|---|---|
| TBD-001 | Exact absent-host failure skip timeout; timer start/reset/cancel semantics | Playback lifecycle |
| TBD-002 | Host presence detection, grace period, multiple host clients and reconnect races | Realtime sync |
| TBD-003 | Display lease duration, heartbeat, expiry and stale-executor handling | Display ownership |
| TBD-004 | Resolved for local implementation. Five-minute requests, 256-bit private proof rotated on approval, one pending request per browser session and ten new requests per room per minute. Revalidate leases and ownership on every operation. | Security |
| TBD-005 | Current YouTube quota, permitted metadata caching TTL/refresh/deletion, retention and policy compliance | YouTube integration |
| TBD-006 | Room code length, alphabet, entropy, reuse and generation strategy | Room lifecycle |
| TBD-007 | Anonymous/room-scoped singer credential mechanism, persistence and revocation | Security |
| TBD-008 | Exact colors, typography, sizes, layout breakpoints, tokens and component states | UI/UX standards |
| TBD-009 | Active/committed performance and score reveal outcome on room closure | Domain/playback |
| TBD-010 | Scoring eligibility, timing of settings changes, one-time persistence and behavior during reveal interruption | Scoring rules |
| TBD-011 | Rejoin rules after explicit departure or host removal, name reuse and color changes | Room lifecycle |
| TBD-012 | Repeated failures, transient vs permanent classification, retry bounds, outage safeguards, autoplay recovery | Playback/integration |
| TBD-013 | Host email verification, password reset and recovery policies | Authentication |
| TBD-014 | Name normalization, case sensitivity, Unicode length/whitespace handling | Singer validation |
| TBD-015 | Duplicate warning scope (pending/current/history), concurrent confirmation recheck | Queue management |
| TBD-016 | Precise concurrent ordering/tie resolution, priority badge lifetime, reorder conflict handling | Queue management |
| TBD-017 | Playback controls allowed at each state, restart semantics, Stop during scoring/countdown/error; departure during countdown | Playback lifecycle |
| TBD-018 | Host controls while display disconnected; timer execution authority and reconnect behavior at countdown/reveal boundaries | Playback/realtime |
| TBD-019 | Phase 15 local approval (2026-12-30) grants closed history only to the owner. Former singers have no access. Privacy controls and provider refresh/deletion verification remain open. | Security/product |
| TBD-020 | Exact route names, screen specifications, final branding, celebration sound asset | UI/integrations |
| TBD-021 | Operational throttles and abuse prevention (must not become reservation-count cap) | Security/integration |

TBD-014–021 are additional explicit gaps identified during consolidation, not new approved features.

## Proposed technical conventions (not additional product approvals)

- PostgreSQL owns canonical state; transactional RPC, row locks, idempotency keys, revision checks, one active display lease/fencing, RLS and server-side validation. Realtime notifications prompt reconciliation/refetch.
- Supabase anonymous authentication or equivalent room-scoped authenticated identity; exact implementation TBD-007.
- Use separate committed performance and pending queue concepts. Exact enums, transition matrix and schema remain draft.
- Scores generated server-side; eligible natural completion only, no score for skipped/stopped/failed/cancelled/returned reservations; settings changes apply to subsequent songs. These are proposed pending TBD-010.
- Latest committed priority mutation moves song to first pending position; concurrent requests serialized by server; committed countdown protected. Formal tie and conflict handling TBD-016.
- Prefer simple React state; introduce TanStack Query, Zustand, Serwist or additional libraries only if justified and explicitly scoped.
- Dark palette exact tokens, Geist/Outfit typefaces, bottom navigation, persistent now-playing bar and 44px touch targets are proposed standards, not separately approved design values.

## Validation gates (not completed)

| Gate | Evidence required |
|---|---|
| G01 TV | Official embed renders on actual target Smart TV browser; remote navigation, layout and playback function. |
| G03 Playback | Initial user activation, autoplay between songs, confirmed end, failure events and recovery demonstrated on target hardware. |
| G04 Authorization | A short URL alone grants no access. Verify first approval, denial, expiry, simultaneous requests, transfer, revoked session rejection and stale-event handling. |
| G05 Realtime | Simultaneous mutations and duplicate/stale events cannot double-advance; reconnect reconciles full state. |
| G06 Policy/quota | Verify current official provider policies, API quota/cache restrictions, rights and hosting terms before dependent implementation/release. |
| G07 Identity | Same-browser recovery, leave/removal revocation and cross-room security tested. |
| G08 Presentation | Countdown, score reveal, local permitted celebration sound, accessibility and optional wake lock tested. |

No target-device tests or current provider policy verification have been performed in this documentation task.

## Change process

Record new owner decisions with ID, date, status, exact selection and affected documents. Do not overwrite earlier approved decisions without explicit revision; mark superseded rows and preserve history. Future specs must resolve TBDs before affected code, with a documented acceptance test. A spike may explore a gate without constituting production approval.

### Recorded approvals (2026-12-30)

- **Phase 1 (P08/TBD-008, P20/TBD-020):** Approved dark-only violet/pink semantic tokens, Geist/Outfit typography, 12-color singer palette, and working name `"Tinaoke App"`.
- **Phase 2 (G01, G03, G06, G08):** Explicitly deferred until target Smart TV hardware and official YouTube API credentials are available. No device/policy evidence claimed.
- **Phase 3:** Authorized existing Supabase test project connection (owner configures `.env.local` with URL and publishable key).
- **Phase 4 (P01–P21 & schema timings):** Approved P01–P21 as documented in [implementation_parameters.md](implementation_parameters.md) (including **P12** circuit breaker after 3 consecutive song-specific failures, max 2 manual retries per reservation chain, and `failed` terminal outcome for error skips, amending BR04), plus 30s playback command deadline, 2-minute duplicate challenge expiry, 5-minute legacy pending transfer window (new requests follow P04), and `text CHECK` constraints for local SQL migration files (no remote push).
