"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentHostUser } from "@/features/auth/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  closeRoomSchema,
  createRoomSchema,
  updateRoomSettingsSchema,
} from "./schemas";
import type { RoomActionState, RoomSummary } from "./types";

interface RpcRoomResponse {
  ok: boolean;
  error_code?: string;
  reason?: string;
  room?: RoomSummary;
  existing_room?: RoomSummary;
}

export async function createRoomAction(
  _prevState: RoomActionState,
  formData: FormData,
): Promise<RoomActionState> {
  const host = await getCurrentHostUser();
  if (!host) {
    return { status: "error", message: "Please sign in to create a room." };
  }
  if (!host.emailVerified) {
    return {
      status: "error",
      message:
        "Verify your email address before creating a room (required by policy P13).",
    };
  }

  const rawName = String(formData.get("name") ?? "");
  const rawRequestId = String(formData.get("requestId") ?? "");

  const parsed = createRoomSchema.safeParse({
    name: rawName,
    requestId: rawRequestId || crypto.randomUUID(),
  });

  if (!parsed.success) {
    return {
      status: "error",
      name: rawName.trim(),
      fieldErrors: {
        name: parsed.error.issues[0]?.message ?? "Enter a valid room name.",
      },
      message: "Please fix the room name.",
    };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("create_room", {
    p_name: parsed.data.name,
    p_request_id: parsed.data.requestId,
  });

  if (error) {
    return {
      status: "error",
      name: rawName.trim(),
      message:
        "Unable to create room. Verify Phase 6 SQL migrations are applied in Supabase.",
    };
  }

  const payload = data as RpcRoomResponse | null;
  if (!payload || !payload.ok || !payload.room) {
    if (payload?.error_code === "ACTIVE_ROOM_EXISTS" && payload.existing_room) {
      return {
        status: "error",
        name: rawName.trim(),
        existingRoomCode: payload.existing_room.code,
        message: `You already have an active room (${payload.existing_room.name}). Close it before creating another.`,
      };
    }
    if (payload?.reason === "EMAIL_NOT_VERIFIED") {
      return {
        status: "error",
        name: rawName.trim(),
        message: "Verify your email address before creating a room.",
      };
    }
    return {
      status: "error",
      name: rawName.trim(),
      message: "Unable to create room right now. Please try again.",
    };
  }

  revalidatePath("/dashboard");
  redirect(`/room/${payload.room.code}/manage`);
}

export async function updateRoomSettingsAction(
  _prevState: RoomActionState,
  formData: FormData,
): Promise<RoomActionState> {
  const host = await getCurrentHostUser();
  if (!host) {
    return { status: "error", message: "Please sign in to update settings." };
  }

  const roomId = String(formData.get("roomId") ?? "");
  const roomCode = String(formData.get("roomCode") ?? "");
  const rawCountdown = Number(formData.get("countdownSeconds"));
  const scoringEnabled = formData.get("scoringEnabled") === "on";
  const celebrationSoundEnabled =
    formData.get("celebrationSoundEnabled") === "on";
  const rawRequestId = String(formData.get("requestId") ?? "");

  const parsed = updateRoomSettingsSchema.safeParse({
    roomId,
    countdownSeconds: rawCountdown,
    scoringEnabled,
    celebrationSoundEnabled,
    requestId: rawRequestId || crypto.randomUUID(),
  });

  if (!parsed.success) {
    return {
      status: "error",
      fieldErrors: {
        countdownSeconds: "Countdown must be a whole number from 3 to 10 seconds.",
      },
      message: "Please check the settings values.",
    };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("update_room_settings", {
    p_room_id: parsed.data.roomId,
    p_countdown_seconds: parsed.data.countdownSeconds,
    p_scoring_enabled: parsed.data.scoringEnabled,
    p_celebration_sound_enabled: parsed.data.celebrationSoundEnabled,
    p_request_id: parsed.data.requestId,
  });

  if (error) {
    return {
      status: "error",
      message: "Unable to save settings right now. Please try again.",
    };
  }

  const payload = data as RpcRoomResponse | null;
  if (!payload || !payload.ok || !payload.room) {
    if (payload?.error_code === "ROOM_CLOSED") {
      return {
        status: "error",
        message: "This room is permanently closed and settings cannot be edited.",
      };
    }
    return {
      status: "error",
      message: "Unable to save settings right now. Please try again.",
    };
  }

  revalidatePath("/dashboard");
  if (roomCode) {
    revalidatePath(`/room/${roomCode}/manage`);
  }

  return {
    status: "success",
    message: "Settings saved. Changes apply to the next committed song.",
    settings: {
      countdownSeconds: payload.room.countdown_seconds,
      scoringEnabled: payload.room.scoring_enabled,
      celebrationSoundEnabled: payload.room.celebration_sound_enabled,
    },
  };
}

export interface CloseRoomActionResult {
  status: "ok" | "error";
  message?: string;
}

export async function closeRoomAction(
  roomId: string,
  roomCode: string,
): Promise<CloseRoomActionResult> {
  const host = await getCurrentHostUser();
  if (!host) {
    return { status: "error", message: "Please sign in to close this room." };
  }

  const parsed = closeRoomSchema.safeParse({
    roomId,
    confirmed: true,
    requestId: crypto.randomUUID(),
  });

  if (!parsed.success) {
    return { status: "error", message: "Invalid close request." };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("close_room", {
    p_room_id: parsed.data.roomId,
    p_confirmed: true,
    p_request_id: parsed.data.requestId,
  });

  if (error) {
    return {
      status: "error",
      message: "Unable to close the room right now. Please try again.",
    };
  }

  const payload = data as RpcRoomResponse | null;
  if (!payload || !payload.ok) {
    return {
      status: "error",
      message:
        payload?.error_code === "ROOM_CLOSED"
          ? "This room is already closed."
          : "Unable to close the room right now. Please try again.",
    };
  }

  revalidatePath("/dashboard");
  if (roomCode) {
    revalidatePath(`/room/${roomCode}/manage`);
  }
  redirect("/dashboard");
}
