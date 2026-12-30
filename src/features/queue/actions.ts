"use server";

import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { SINGER_COLOR_KEYS } from "@/config/theme";

const room = z.string().toUpperCase().regex(/^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{6}$/);
const input = z.object({
  code: room,
  action: z.enum(["normal", "priority", "move", "cancel", "reorder"]),
  request: z.uuid(),
  video: z.string().regex(/^[\w-]{11}$/).optional(),
  challenge: z.uuid().optional(),
  target: z.uuid().optional(),
  order: z.array(z.uuid()).optional(),
  version: z.string().regex(/^\d+$/).optional(),
});
const snapshot = z.object({
  version: z.string(),
  host: z.boolean(),
  songs: z.array(z.object({
    id: z.uuid(), title: z.string(), name: z.string(), color: z.enum(SINGER_COLOR_KEYS),
    mine: z.boolean(), priority: z.boolean(), position: z.number().nullable(),
    status: z.enum(["pending", "committed", "playing"]),
  })),
});
const response = z.union([
  z.object({ error: z.string() }),
  z.object({ challenge: z.uuid(), match: z.string() }),
  z.object({ ok: z.literal(true), position: z.number().nullable() }),
]);

export async function readQueue(code: string) {
  const client = await createSupabaseServerClient();
  const { data } = await client.rpc("room_queue", { p_code: room.parse(code), p_action: "read" });
  return snapshot.safeParse(data).data;
}

export async function changeQueue(raw: z.input<typeof input>) {
  const q = input.parse(raw);
  const client = await createSupabaseServerClient();
  const { data } = await client.rpc("room_queue", {
    p_code: q.code, p_action: q.action, p_request: q.request,
    p_video: q.video, p_challenge: q.challenge, p_target: q.target,
    p_order: q.order, p_version: q.version,
  });
  return response.parse(data);
}
