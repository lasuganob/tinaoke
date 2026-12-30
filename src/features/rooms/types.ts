import type { PlaybackPhase, RoomStatus } from "@/types/domain";

export interface RoomSummary {
  id: string;
  code: string;
  name: string;
  status: RoomStatus;
  countdown_seconds: number;
  scoring_enabled: boolean;
  celebration_sound_enabled: boolean;
  room_revision: number;
  queue_version: number;
  created_at: string;
  updated_at: string;
  closed_at: string | null;
}

export interface ActiveRoomCardData extends RoomSummary {
  active_member_count: number;
  pending_count: number;
}

export interface ClosedRoomSummary extends RoomSummary {
  completed_count: number;
  cancelled_count: number;
}

export interface HostRoomDetail extends RoomSummary {
  playback_phase: PlaybackPhase;
  active_member_count: number;
  pending_count: number;
  completed_count: number;
  cancelled_count: number;
  has_active_display: boolean;
}

export interface HostDashboardData {
  active_room: ActiveRoomCardData | null;
  closed_rooms: ClosedRoomSummary[];
}

export interface RoomActionState {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Partial<Record<"name" | "countdownSeconds", string>>;
  name?: string;
  existingRoomCode?: string;
  settings?: {
    countdownSeconds: number;
    scoringEnabled: boolean;
    celebrationSoundEnabled: boolean;
  };
}

export const INITIAL_ROOM_ACTION_STATE: RoomActionState = {
  status: "idle",
};
