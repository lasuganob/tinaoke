/**
 * Shared domain literal unions aligned with docs/database/schema.md and
 * owner-approved P01-P21 (2026-12-30).
 */

export type RoomStatus = "active" | "closed";

export type RoomMemberStatus = "active" | "left" | "removed";

export type MediaAvailability = "unknown" | "available" | "unavailable";

export type ReservationStatus =
  | "pending"
  | "committed"
  | "playing"
  | "completed"
  | "stopped"
  | "skipped"
  | "failed"
  | "cancelled";

export type PerformanceAttemptStatus =
  | "created"
  | "started"
  | "completed"
  | "stopped"
  | "skipped"
  | "failed"
  | "cancelled"
  | "returned"
  | "interrupted"
  | "restarted"
  | "retried";

export type PlaybackPhase =
  | "IDLE"
  | "COUNTDOWN"
  | "LOADING"
  | "PLAYING"
  | "PAUSED"
  | "BUFFERING"
  | "BLOCKED"
  | "ERROR"
  | "RECOVERY"
  | "SCORING"
  | "CLEARING"
  | "CLOSED";

export type PlaybackContinuation = "idle" | "advance" | null;

export type DisplayMethod = "tv_browser" | "cast";

export type DisplaySessionStatus = "pending" | "active" | "revoked" | "expired";

export type PlaybackCommandType = "LOAD" | "PAUSE" | "RESUME" | "CLEAR" | "PRESENT";

export type PlaybackCommandStatus =
  | "pending"
  | "acknowledged"
  | "failed"
  | "superseded"
  | "expired";

export type PlaybackEventKind =
  | "READY"
  | "PLAYING"
  | "PAUSED"
  | "BUFFERING"
  | "ENDED"
  | "ERROR"
  | "AUTOPLAY_BLOCKED"
  | "CLEARED"
  | "ACK";

export type DomainErrorCode =
  | "AUTH_REQUIRED"
  | "FORBIDDEN"
  | "ROOM_NOT_FOUND"
  | "ROOM_CLOSED"
  | "ACTIVE_ROOM_EXISTS"
  | "INVALID_INPUT"
  | "NAME_TAKEN"
  | "MEMBERSHIP_REVOKED"
  | "IDENTITY_REQUIRED"
  | "DUPLICATE_CONFIRM_REQUIRED"
  | "STALE_QUEUE"
  | "STALE_PERFORMANCE"
  | "STALE_DISPLAY"
  | "INVALID_STATE"
  | "DISPLAY_REQUIRED"
  | "DISPLAY_TRANSFER_REQUIRED"
  | "QUOTA_EXHAUSTED"
  | "MEDIA_UNAVAILABLE"
  | "RATE_LIMITED"
  | "COMMAND_PENDING"
  | "PLAYBACK_BLOCKED"
  | "RECOVERY_REQUIRED"
  | "INTERNAL_ERROR";
