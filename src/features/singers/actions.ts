"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { SINGER_COLOR_KEYS, type SingerColorKey } from "@/config/theme";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  joinRoomSchema,
  leaveRoomSchema,
  removeSingerSchema,
} from "./schemas";
import type { SingerActionState } from "./types";

interface RpcJoinResponse {
  ok: boolean;
  error_code?: string;
  reason?: string;
  room?: { code: string };
}

interface RpcSimpleResponse {
  ok: boolean;
  error_code?: string;
}

function asColorKey(raw: string): SingerColorKey | undefined {
  return (SINGER_COLOR_KEYS as readonly string[]).includes(raw)
    ? (raw as SingerColorKey)
    : undefined;
}

export async function joinRoomAction(
  _prevState: SingerActionState,
  formData: FormData,
): Promise<SingerActionState> {
  const rawCode = String(formData.get("code") ?? "");
  const rawName = String(formData.get("displayName") ?? "");
  const rawColor = String(formData.get("colorKey") ?? "");
  const rawRequestId = String(formData.get("requestId") ?? "");

  const parsed = joinRoomSchema.safeParse({
    code: rawCode,
    displayName: rawName,
    colorKey: rawColor,
    requestId: rawRequestId || crypto.randomUUID(),
  });

  if (!parsed.success) {
    const fieldErrors: SingerActionState["fieldErrors"] = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (
        (key === "code" || key === "displayName" || key === "colorKey") &&
        !fieldErrors[key]
      ) {
        fieldErrors[key] = issue.message;
      }
    }
    return {
      status: "error",
      code: rawCode.trim().toUpperCase(),
      displayName: rawName.trim(),
      colorKey: asColorKey(rawColor),
      fieldErrors,
      message: "Please fix the highlighted fields.",
    };
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // P07: establish an anonymous Supabase Auth session for guests without accounts.
  if (!user) {
    const { error: anonError } = await supabase.auth.signInAnonymously();
    if (anonError) {
      return {
        status: "error",
        code: parsed.data.code,
        displayName: parsed.data.displayName,
        colorKey: parsed.data.colorKey,
        message:
          "Guest sign-in is unavailable. Ensure Anonymous Sign-Ins are enabled in Supabase Auth.",
      };
    }
  }

  const { data, error } = await supabase.rpc("join_room", {
    p_code: parsed.data.code,
    p_display_name: parsed.data.displayName,
    p_color_key: parsed.data.colorKey,
    p_request_id: parsed.data.requestId,
  });

  if (error) {
    return {
      status: "error",
      code: parsed.data.code,
      displayName: parsed.data.displayName,
      colorKey: parsed.data.colorKey,
      message: "Unable to join room right now. Confirm migration 0005 is applied.",
    };
  }

  const payload = data as RpcJoinResponse | null;
  if (!payload || !payload.ok || !payload.room) {
    const errorCode = payload?.error_code;
    const message =
      errorCode === "ROOM_NOT_FOUND"
        ? "No room matched that code. Check the 6-character room code."
        : errorCode === "ROOM_CLOSED"
          ? "This room has been permanently closed."
          : errorCode === "NAME_TAKEN"
            ? "That singer name is already taken in this room. Choose a different name."
            : errorCode === "MEMBERSHIP_REVOKED"
              ? "You were removed from this room and cannot rejoin."
              : "Unable to join this room right now. Please try again.";

    return {
      status: "error",
      code: parsed.data.code,
      displayName: parsed.data.displayName,
      colorKey: parsed.data.colorKey,
      fieldErrors:
        errorCode === "NAME_TAKEN" ? { displayName: message } : undefined,
      message,
    };
  }

  revalidatePath(`/room/${payload.room.code}/home`);
  revalidatePath(`/room/${payload.room.code}/manage`);
  redirect(`/room/${payload.room.code}/home`);
}

export async function setupHostSingerAction(
  _prevState: SingerActionState,
  formData: FormData,
): Promise<SingerActionState> {
  const rawCode = String(formData.get("code") ?? "");
  const rawName = String(formData.get("displayName") ?? "");
  const rawColor = String(formData.get("colorKey") ?? "");
  const rawRequestId = String(formData.get("requestId") ?? "");

  const parsed = joinRoomSchema.safeParse({
    code: rawCode,
    displayName: rawName,
    colorKey: rawColor,
    requestId: rawRequestId || crypto.randomUUID(),
  });

  if (!parsed.success) {
    return {
      status: "error",
      code: rawCode.trim().toUpperCase(),
      displayName: rawName.trim(),
      colorKey: asColorKey(rawColor),
      message: parsed.error.issues[0]?.message ?? "Check your singer name and color.",
    };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("join_room", {
    p_code: parsed.data.code,
    p_display_name: parsed.data.displayName,
    p_color_key: parsed.data.colorKey,
    p_request_id: parsed.data.requestId,
  });

  if (error) {
    return {
      status: "error",
      displayName: parsed.data.displayName,
      colorKey: parsed.data.colorKey,
      message: "Unable to save singer identity right now.",
    };
  }

  const payload = data as RpcJoinResponse | null;
  if (!payload || !payload.ok) {
    return {
      status: "error",
      displayName: parsed.data.displayName,
      colorKey: parsed.data.colorKey,
      message:
        payload?.error_code === "NAME_TAKEN"
          ? "That singer name is already taken in this room."
          : "Unable to save singer identity right now.",
    };
  }

  revalidatePath(`/room/${parsed.data.code}/manage`);
  revalidatePath(`/room/${parsed.data.code}/home`);
  revalidatePath(`/room/${parsed.data.code}/my-songs`);

  return {
    status: "success",
    message: "Singer identity locked for this room.",
  };
}

export async function leaveRoomAction(
  roomId: string,
  roomCode: string,
  isOwner: boolean,
): Promise<{ status: "ok" | "error"; message?: string }> {
  const parsed = leaveRoomSchema.safeParse({
    roomId,
    requestId: crypto.randomUUID(),
  });
  if (!parsed.success) {
    return { status: "error", message: "Invalid leave request." };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("leave_room", {
    p_room_id: parsed.data.roomId,
    p_request_id: parsed.data.requestId,
  });

  if (error) {
    return { status: "error", message: "Unable to leave room right now." };
  }

  const payload = data as RpcSimpleResponse | null;
  if (!payload || !payload.ok) {
    return { status: "error", message: "Unable to leave room right now." };
  }

  revalidatePath(`/room/${roomCode}/home`);
  revalidatePath(`/room/${roomCode}/manage`);
  if (isOwner) {
    redirect(`/room/${roomCode}/manage`);
  }
  redirect(`/join?code=${encodeURIComponent(roomCode)}&left=1`);
}

export async function removeSingerAction(
  roomId: string,
  memberId: string,
  roomCode: string,
): Promise<{ status: "ok" | "error"; message?: string }> {
  const parsed = removeSingerSchema.safeParse({
    roomId,
    memberId,
    requestId: crypto.randomUUID(),
  });
  if (!parsed.success) {
    return { status: "error", message: "Invalid remove request." };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("remove_singer", {
    p_room_id: parsed.data.roomId,
    p_member_id: parsed.data.memberId,
    p_request_id: parsed.data.requestId,
  });

  if (error) {
    return { status: "error", message: "Unable to remove singer right now." };
  }

  const payload = data as RpcSimpleResponse | null;
  if (!payload || !payload.ok) {
    return { status: "error", message: "Unable to remove singer right now." };
  }

  revalidatePath(`/room/${roomCode}/manage`);
  revalidatePath(`/room/${roomCode}/home`);
  return { status: "ok" };
}
