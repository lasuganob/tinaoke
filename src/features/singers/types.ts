import type { SingerColorKey } from "@/config/theme";
import type { PlaybackPhase, RoomMemberStatus, RoomStatus } from "@/types/domain";

export interface SingerMemberSummary {
  id: string;
  display_name: string;
  color_key: SingerColorKey;
  status: RoomMemberStatus;
}

export interface HostMemberRow {
  id: string;
  display_name: string;
  color_key: SingerColorKey;
  is_owner: boolean;
  joined_at: string;
  pending_count: number;
}

export interface JoinContextData {
  room: {
    code: string;
    name: string;
    status: RoomStatus;
  };
  is_owner: boolean;
  is_removed: boolean;
  existing_member: {
    id: string;
    display_name: string;
    color_key: SingerColorKey;
  } | null;
}

export interface RoomShellData {
  room: {
    id: string;
    code: string;
    name: string;
    status: RoomStatus;
    room_revision: number;
    queue_version: number;
    playback_phase: PlaybackPhase;
  };
  is_owner: boolean;
  member: SingerMemberSummary | null;
}

export interface SingerActionState {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Partial<Record<"code" | "displayName" | "colorKey", string>>;
  code?: string;
  displayName?: string;
  colorKey?: SingerColorKey;
}

export const INITIAL_SINGER_ACTION_STATE: SingerActionState = {
  status: "idle",
};
