# Entertainment Scoring Rules

Version: 0.3.0 | Status: Approved local Phase 13 scoring contract

Approved D19 UX08/09/23–25/28/37/38/48: entertainment-only weighted random 70–100, enabled by default, host toggle, 5-second reveal, celebration sound optional default enabled, no leaderboard. External microphone/speaker; no app captures microphone or measures singing. P10/P20 cover eligibility/settings and sound asset.

## Phase 13 local implementation

The owner approved P10 and P20 for local scoring with an original Web Audio sparkle. Migration 0011 preserves the existing one-time completion transaction and uses rejection sampling for the band and its integer. Active singers see their own completed scores newest first under My Songs. The TV uses the stored integer and absolute deadline. Only the executor that received a successful ENDED acknowledgment may play the effect after player teardown. Reload, transfer, a muted attempt, unavailable audio or insufficient reveal time leaves the reveal silent. A user gesture on the TV can enable audio. Physical presentation and accessibility checks remain pending under G08.

## Distribution

| Draw bucket (integer 0–99 inclusive) | Score range inclusive | Weight |
|---|---|---:|
| 0–2 | 70–79 | 3% |
| 3–9 | 80–84 | 7% |
| 10–29 | 85–89 | 20% |
| 30–64 | 90–94 | 35% |
| 65–97 | 95–99 | 33% |
| 98–99 | 100 | 2% |

Server uniformly draws integer 0–99, selects band, independently draws uniformly within inclusive integer range. Proposed server RNG with unbiased integer method; no user-provided score. Expected average 91.585, P(score>=90)=70%, perfect=2%. Random outcomes not assessment.

## Eligibility (P10)
An attempt must have confirmed PLAYING and accepted matching ENDED before any terminal action. Capture scoring/sound/countdown at commitment (not live-changing); apply settings to subsequent commitment, not retry/restart of same committed reservation. Returned/recommitted reservation captures new settings. No score for cancelled/stopped/skipped/failed/returned, duplicate end, disabled scoring, or uncertain completion. Prior completed score remains on close, during transfer or after interruption. Restarted/retried reservation can score only after eventual valid natural end.

Atomic transaction accepts completion, sets reservation completed, inserts score row unique on reservation ID, marks attempt completed and sets phase SCORING, deadline now + 5s, unless disabled. No score row when disabled. If idempotent event replay, return prior result, never new draw. If transaction rolls back no published result. Store integer, distribution version (v1), attempt ID, created timestamp. No ranking API/UI, no comparative performance claim.

## Reveal
Authoritative deadline, TV number and name/song label "Entertainment score", optional permitted short celebration sound only between songs, never overlap official video/ad. Display receives stored score; reconnect shows remaining time or proceeds after deadline, never rerolls. If host stops during score, keep score and end sequence (P17). If display unavailable, do not start next song until valid executor safe; deadline does not reset (P18). The optional effect is locally synthesized. Respect reduced motion and accessible contrast.

## Verification
Boundary unit tests injected draws 0,2,3,9,10,29,30,64,65,97,98,99; lower/upper of band; 100 only 2% bucket. Statistical check proposed 100,000 draws with 5-sigma band tolerance (avoid flaky test; validate exact deterministic mapping separately). Test duplicate ENDED, skip/end race, stop/retry, disabled, toggling after commitment, reconnect during reveal, closed room. Verify no microphone permission requests, no leaderboard and honest score label. Actual sound/device tests outstanding.
