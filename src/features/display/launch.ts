"use server";

import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { capability } from "./protocol";

export async function issueDisplay(room: string) {
  if (!process.env.SUPABASE_SECRET_KEY) return null;
  const db = await createSupabaseServerClient();
  const { data } = await db.rpc("playback_control", {
    p_room: z.uuid().parse(room), p_action: "ISSUE", p_input: {},
  });
  return capability.safeParse(data?.token).data ?? null;
}
