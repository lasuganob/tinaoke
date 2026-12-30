import "server-only";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { HostDashboardData, HostRoomDetail } from "./types";

interface RpcDashboardResponse {
  ok: boolean;
  error_code?: string;
  active_room?: HostDashboardData["active_room"];
  closed_rooms?: HostDashboardData["closed_rooms"];
}

interface RpcHostRoomResponse {
  ok: boolean;
  error_code?: string;
  room?: HostRoomDetail;
}

export type HostDashboardResult =
  | { status: "ok"; data: HostDashboardData }
  | { status: "error"; message: string };

export async function getHostDashboard(): Promise<HostDashboardResult> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("get_host_dashboard");

  if (error) {
    return {
      status: "error",
      message:
        "Unable to load host dashboard. Confirm the Phase 6 SQL migration has been applied to your Supabase project.",
    };
  }

  const payload = data as RpcDashboardResponse | null;
  if (!payload || !payload.ok) {
    return {
      status: "error",
      message: "Unable to load host dashboard right now.",
    };
  }

  return {
    status: "ok",
    data: {
      active_room: payload.active_room ?? null,
      closed_rooms: payload.closed_rooms ?? [],
    },
  };
}

export type HostRoomResult =
  | { status: "ok"; room: HostRoomDetail }
  | { status: "not_found" }
  | { status: "error"; message: string };

export async function getHostRoomByCode(code: string): Promise<HostRoomResult> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("get_host_room", {
    p_code: code,
  });

  if (error) {
    return {
      status: "error",
      message:
        "Unable to load room details. Confirm the Phase 6 SQL migration has been applied.",
    };
  }

  const payload = data as RpcHostRoomResponse | null;
  if (!payload || !payload.ok || !payload.room) {
    return { status: "not_found" };
  }

  return { status: "ok", room: payload.room };
}
