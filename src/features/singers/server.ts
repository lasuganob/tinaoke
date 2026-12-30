import "server-only";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import type {
  HostMemberRow,
  JoinContextData,
  RoomShellData,
} from "./types";

interface RpcJoinContextResponse {
  ok: boolean;
  error_code?: string;
  room?: JoinContextData["room"];
  is_owner?: boolean;
  is_removed?: boolean;
  existing_member?: JoinContextData["existing_member"];
}

export type JoinContextResult =
  | { status: "ok"; data: JoinContextData }
  | { status: "not_found" }
  | { status: "error"; message: string };

export async function getJoinContext(code: string): Promise<JoinContextResult> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("get_join_context", {
    p_code: code,
  });

  if (error) {
    return {
      status: "error",
      message:
        "Unable to check room code. Confirm migration 0005 is applied in Supabase.",
    };
  }

  const payload = data as RpcJoinContextResponse | null;
  if (!payload || !payload.ok || !payload.room) {
    return { status: "not_found" };
  }

  return {
    status: "ok",
    data: {
      room: payload.room,
      is_owner: Boolean(payload.is_owner),
      is_removed: Boolean(payload.is_removed),
      existing_member: payload.existing_member ?? null,
    },
  };
}

interface RpcRoomShellResponse {
  ok: boolean;
  error_code?: string;
  room?: RoomShellData["room"];
  is_owner?: boolean;
  member?: RoomShellData["member"];
}

export type RoomShellResult =
  | { status: "ok"; data: RoomShellData }
  | {
      status: "denied";
      reason:
        | "AUTH_REQUIRED"
        | "ROOM_NOT_FOUND"
        | "ROOM_CLOSED"
        | "MEMBERSHIP_REVOKED"
        | "FORBIDDEN";
    }
  | { status: "error"; message: string };

export async function getRoomShell(code: string): Promise<RoomShellResult> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("get_room_shell", {
    p_code: code,
  });

  if (error) {
    return {
      status: "error",
      message:
        "Unable to load room right now. Confirm migration 0005 is applied.",
    };
  }

  const payload = data as RpcRoomShellResponse | null;
  if (!payload || !payload.ok || !payload.room) {
    const codeValue = payload?.error_code;
    const reason =
      codeValue === "AUTH_REQUIRED" ||
      codeValue === "ROOM_NOT_FOUND" ||
      codeValue === "ROOM_CLOSED" ||
      codeValue === "MEMBERSHIP_REVOKED"
        ? codeValue
        : "FORBIDDEN";
    return { status: "denied", reason };
  }

  return {
    status: "ok",
    data: {
      room: payload.room,
      is_owner: Boolean(payload.is_owner),
      member: payload.member ?? null,
    },
  };
}

interface RpcHostMembersResponse {
  ok: boolean;
  members?: HostMemberRow[];
}

export async function getHostRoomMembers(
  roomId: string,
): Promise<HostMemberRow[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("get_host_room_members", {
    p_room_id: roomId,
  });

  if (error) return [];
  const payload = data as RpcHostMembersResponse | null;
  return payload?.ok ? (payload.members ?? []) : [];
}
