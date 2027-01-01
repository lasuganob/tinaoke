# Tinaoke Application — Route and Navigation Specification

Version: 0.2.0 | Status: Proposed route contract for owner review | Date: 2026-12-30

## 1. Authority

This document translates approved product behavior into a proposed Next.js App Router structure. It does not finalize TBD-020 (exact route names, screens, branding and sound). The approved four singer destinations are Home, Search, Queue and My Songs (UX04). UX15/30 approve the short TV URL with mandatory host approval. TBD-004 covers remaining security details. Host and singer are human roles; display is not a human account.

Dependencies: [requirements](../product/requirements.md), [feature scope](../product/feature_scope.md), [decision register](../product/decision_register.md), [UI/UX standards](../../UI_UX_STANDARDS.md). Companion documents: [screen specifications](screen_specifications.md), [user flows](user_flows.md). If a later domain/security contract conflicts with an implementation detail here, stop and reconcile; do not silently change approved behavior.

## 2. Access terminology

| Context | Description |
|---|---|
| Public | Not required to have a host account or room membership. |
| Host account | Authenticated registered user. May own one active room; no authority over another host's room. |
| Room singer | Valid room-scoped identity bound to the request; name and code alone do not establish authority. |
| Room owner | Authenticated host who owns the particular room. May manage without first becoming a singer. |
| Host singer | Room owner with a selected singer name/color in that room; personal actions use that identity. |
| Display | Authorized active playback executor for that room. Not a singer/host role. |
| Former member | Explicitly left/removed or room closed; no live room mutation access. Historical guest access TBD-019. |

Authentication and authorization MUST be independently validated server-side. Client route guards and hidden buttons are presentation aids only. Room code, route parameter, QR code and matching display name do not grant playback authority.

## 3. Proposed routes

| Route ID | Path | Shell | Access | Screen ID | Entry / purpose |
|---|---|---|---|---|---|
| R01 | / | Public | Public | PUB-01 | Landing, host, join or TV Display entry |
| R02 | /login | Public | Public | PUB-02 | Host email/password sign in |
| R03 | /register | Public | Public | PUB-03 | Create host account (registration policy TBD-013) |
| R04 | /forgot-password | Public | Public | PUB-04 | Recovery request (TBD-013) |
| R05 | /join | Public | Public | PUB-05 | Enter code or follow QR join link, choose name/color |
| R06 | /dashboard | Host | Host account | HST-01 | Resume active room or create one; recent sessions |
| R07 | /history | Host | Host account | HST-06 | Owner's previous sessions |
| R08 | /history/[id] | Host | Owner of closed room | HST-07 | Read-only session details |
| R09 | /settings | Host | Host account | HST-08 | Account settings (fields/recovery TBD-013) |
| R10 | /room/[code]/home | Room | Valid singer; owner may view | SNG-01 | Room overview and next turn |
| R11 | /room/[code]/search | Room | Valid singer; owner may browse | SNG-02 | Explicit search and URL fallback |
| R12 | /room/[code]/queue | Room | Valid singer or owner | SNG-03 | Shared queue, announced/current separate |
| R13 | /room/[code]/my-songs | Room | Valid singer; owner prompted for identity if needed | SNG-04 | Personal reservations and scores |
| R14 | /room/[code]/manage | Host room | Room owner | HST-03 | Host playback controls and moderation |
| R15 | /room/[code]/display | TV | Public connection screen, host-approved session for playback | TV-01–TV-12 | Pending approval, then independent TV presentation |

Proposed ancillary views (not independent routes initially): HST-02 Create room, HST-04 Connect display, HST-05 room settings/invite/singers, SNG-05 host singer identity gate, SH-01–SH-08 dialogs/status. Prefer sheet/modal/inline region as appropriate to viewport. Exact presentation is TBD-020; do not invent extra routes. A password reset completion route may be required by the chosen provider; define it with TBD-013 rather than guessing.

## 4. Navigation model

### Public

- Landing primary actions: Host a session (authenticated host → dashboard; otherwise sign in), Join a room → join and TV Display → room code dialog → `/room/[code]/display`.
- QR proposed form: /join?code=ROOMCODE. QR points to public join entry only, never to a privileged display URL or credential. Query parameter naming and code format remain proposed (TBD-006/020).
- Sign-in success returns host to dashboard or a previously authorized intended host destination. Never accept unsafe arbitrary redirect URLs.
- Registration/verification/recovery follow authentication design once approved. Do not implement unapproved identity recovery mechanics.

### Host dashboard

- No active room: create room action (HST-02) → manage after successful creation.
- Active room: resume → manage. Show why another room cannot be created.
- History opens session details; return to history or dashboard.
- Host account settings are distinct from per-room settings.
- Closing room returns owner to a closed-room summary/history or dashboard (proposed destination); never open live manage for closed room.

### Shared singer shell

- Primary navigation order: Home, Search, Queue, My Songs.
- Proposed bottom navigation for phones, adapt to desktop/tablet; keep labels and current page state visible.
- Persistent room context, connection indicator and now-playing bar; preserve playback display independence.
- Host can navigate same destinations; personal reservation actions trigger SNG-05 if no singer identity yet. Do not require identity for administrative controls.
- Host-only Manage entry outside the four singer destinations; singer sees no host-only actions.
- Explicit Leave Room action is distinct from back navigation, tab closing, logout or connection loss. Consequences and identity rejoin TBD-011.

### Host room management

- Manage includes current/committed performance, pending queue, playback controls, setup status and entry points to room settings/singers/invite.
- Connect display can open connection sheet; no pairing-code screen specified.
- Transfer displays is a confirmed host action; during interruption show recovery controls.
- Switch to singer view without changing role/account or stopping playback.

### Display

- Independent shell, no public/host/singer navigation or search.
- Open `/room/[code]/display` without credentials in the URL. The connection screen can request access. Only a verified host-approved browser session may load the protected display.
- Local user-activation action where autoplay requires it, not unrestricted remote administration.
- State transitions replace display content without requiring route changes, not separate URL per performance state.
- When unauthorized, disconnected or closed, never execute a new song from stale local state.

## 5. Guard and fallback matrix (proposed)

| Condition | Public/host response | Room singer/owner response | Display response |
|---|---|---|---|
| Initial loading | Stable skeleton | Skeleton, no stale authoritative control | Waiting/loading |
| Unauthenticated host | Sign-in on protected route | Public join if seeking singer access; host management requires login | Not implicitly authorized |
| Authenticated non-owner | Deny host room/history access | Join as singer only if valid room policy permits | Deny ownership |
| Invalid room code | Inline generic error | No room access | Deny; do not reveal privileged details |
| Valid active room, missing singer identity | Join/identity prompt as appropriate | Resolve identity or request onboarding; owner can manage | Credential still separately required |
| Recoverable same-browser membership | Not applicable | Restore identity/reservations and current state | Not a singer credential |
| Transient network loss | Reconnecting/retry | Preserve state as stale, block unverifiable actions | Recovery, no double advancement |
| Explicit leave or removal | Return to join/ended message | Revoke live access; rejoin policy TBD-011 | Not applicable |
| Closed room | Owner read-only history | Session ended; former guests denied | Closed screen, stop playback |
| Stale/invalid display authorization | No ownership status until verified | No playback authority | Stop/deny execution, no stale callbacks |
| Unsupported TV browser | Show truthful unsupported state | No display authority | Error/instructions; never report ready falsely |

Use generic, non-leaking errors for unauthorized or unknown resources. Do not fetch another room's content before validating access. Exact expired token and redirect mechanics remain TBD-004/007/013.

## 6. Proposed App Router organization

This structure illustrates future route organization, not a required Phase 0 directory change.

```text
src/app/
  (public)/
    page.tsx
    login/page.tsx
    register/page.tsx
    forgot-password/page.tsx
    join/page.tsx
  (host)/
    dashboard/page.tsx
    history/page.tsx
    history/[id]/page.tsx
    settings/page.tsx
  room/[code]/
    (singer)/
      layout.tsx
      home/page.tsx
      search/page.tsx
      queue/page.tsx
      my-songs/page.tsx
    manage/page.tsx
    display/page.tsx
```

Route groups are organizational only. Own feature components outside routing concerns, default to server components where suitable and isolate browser/player/realtime controls in client components. Server handlers, API endpoints and RPC signatures are future architecture/schema contracts, not part of this route specification.

## 7. Acceptance and review

- Every proposed route maps to one screen or state group; every primary destination has an access rule.
- Direct deep links work only with verified auth/membership/ownership as appropriate.
- QR joins prefill public room code, not display credential.
- Host remains able to manage and sing without separate registered identities.
- No new route or navigation exposes another room's data, enables unauthorized controls, or changes playback.
- Closed room cannot reopen; history is owner-only until TBD-019 resolved otherwise.
- Browser back/refresh does not mean leave; valid identity recovers.
- No route from this document is built until the corresponding phase is explicitly authorized.

Owner review: confirm route names and shell placement (TBD-020). Confirm auth, credentials, join code, expired/removed identity and guest history rules in related specifications. TV gates G01/G03/G04 remain untested.
