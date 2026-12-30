/**
 * Owner-approved implementation parameters (P01-P21 and additional schema timings).
 * Approved: 2026-12-30. See docs/product/implementation_parameters.md.
 */
export const IMPLEMENTATION_PARAMETERS = {
  // P01: Absent-host failure auto-skip timeout
  absentHostFailureTimeoutSeconds: 30,

  // P02: Host presence heartbeat & timeout
  hostHeartbeatIntervalSeconds: 10,
  hostPresenceTimeoutSeconds: 30,

  // P03: Display ownership lease
  displayHeartbeatIntervalSeconds: 10,
  displayLeaseTimeoutSeconds: 30,

  // P04: Direct display launch token & pending claim window
  displayLaunchTokenTtlSeconds: 300,
  displayPendingClaimTtlSeconds: 300,

  // P05: YouTube provider data cache/refresh ceilings
  searchCacheTtlHours: 24,
  mediaRefreshTargetDays: 24,
  mediaExpiryMaxDays: 30,

  // P06: Room code specification
  roomCodeLength: 6,
  roomCodeAlphabet: "23456789ABCDEFGHJKLMNPQRSTUVWXYZ",
  roomCodeMaxCollisionRetries: 10,

  // P12: Failure safeguards (modifies BR04, owner-approved 2026-12-30)
  maxConsecutiveSongFailures: 3,
  maxManualRetriesPerReservation: 2,

  // P15: Duplicate challenge expiry (additional schema timing)
  duplicateChallengeTtlSeconds: 120,

  // P17/P18: Playback command deadline/expiry (additional schema timing)
  playbackCommandDeadlineSeconds: 30,

  // P21: Operational sliding-window rate limits (not reservation caps)
  rateLimits: {
    createRoomPerHour: 3,
    joinAttemptsPerMinute: 10,
    searchPerMinute: 6,
    searchPerDay: 60,
    searchQueryMaxCodePoints: 200,
    queueMutationsPerMinute: 30,
    displayClaimsPerMinute: 5,
  },
} as const;
