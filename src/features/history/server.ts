import "server-only";
import { z } from "zod";
import { SINGER_COLOR_KEYS } from "@/config/theme";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const summary = z.object({
  name: z.string(),
  code: z.string(),
  closed_at: z.string().datetime({ offset: true }),
});

const detail = summary.extend({
  songs: z.array(z.object({
    id: z.string().uuid(),
    reserved_at: z.string().datetime({ offset: true }),
    status: z.enum(["completed", "stopped", "skipped", "failed", "cancelled"]),
    singer: z.string(),
    color: z.enum(SINGER_COLOR_KEYS),
    title: z.string().nullable(),
    channel: z.string().nullable(),
    score: z.number().int().min(70).max(100).nullable(),
  })),
});

export async function listSessions() {
  const db = await createSupabaseServerClient();
  const { data, error } = await db.rpc("list_session_history");
  if (error) return undefined;
  return z.array(summary.extend({ id: z.string().uuid() })).safeParse(data).data;
}

export async function getSession(id: string) {
  if (!z.string().uuid().safeParse(id).success) return null;
  const db = await createSupabaseServerClient();
  const { data, error } = await db.rpc("get_session_history", { p_room_id: id });
  if (error) return undefined;
  return detail.nullable().safeParse(data).data;
}

export function historyDate(iso: string) {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium", timeStyle: "short", timeZone: "UTC",
  }).format(new Date(iso)) + " UTC";
}
