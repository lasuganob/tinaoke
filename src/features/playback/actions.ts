"use server";

import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { command, type Command } from "./contracts";

const reply = z.union([z.object({ ok: z.literal(true) }), z.object({ error: z.string() })]);

export async function submitControl(input: Command) {
  const { room, action, ...payload } = command.parse(input);
  const client = await createSupabaseServerClient();
  const { data } = await client.rpc("playback_control", {
    p_room: room, p_action: action, p_input: payload,
  });
  return reply.parse(data);
}
