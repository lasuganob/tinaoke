import { z } from "zod";
import { SINGER_COLOR_KEYS } from "@/config/theme";

export const codeSchema = z.string().regex(/^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{6}$/);
export const capability = z.string().regex(/^[a-f0-9]{64}$/);
const context = z.object({
  epoch: z.string(), generation: z.string(), attempt: z.uuid().nullable(),
  command: z.uuid().nullable(),
  phase: z.enum(["IDLE", "COUNTDOWN", "LOADING", "BUFFERING", "PLAYING", "PAUSED",
    "ERROR", "BLOCKED", "CLEARING", "RECOVERY", "SCORING"]),
});
const song = z.object({
  title: z.string(), name: z.string(), color: z.enum(SINGER_COLOR_KEYS),
});
export const snapshot = z.object({
  room: z.string(), context, ready: z.boolean(), serverTime: z.iso.datetime({ offset: true }),
  leaseExpires: z.iso.datetime({ offset: true }), deadline: z.string().nullable(),
  video: z.string().regex(/^[\w-]{11}$/).nullable(),
  type: z.enum(["LOAD", "CLEAR", "PAUSE", "RESUME", "PRESENT"]).nullable(),
  soundEnabled: z.boolean().default(false),
  current: song.extend({ score: z.number().int().min(70).max(100).nullable() }).nullable(),
  next: song.nullable(), reason: z.string().nullable(),
});
export type Snapshot = z.infer<typeof snapshot>;
export const playerEvent = z.object({
  action: z.enum(["READY", "PLAYING", "PAUSED", "BUFFERING", "AUTOPLAY_BLOCKED", "ENDED", "ERROR", "CLEARED"]),
  context, request: z.uuid(),
  reason: z.enum(["VIDEO_UNAVAILABLE", "EMBED_DENIED", "PLAYER_FAILURE"]).optional(),
});
export type PlayerEvent = z.infer<typeof playerEvent>;
export const requestSchema = z.object({ code: codeSchema, instance: z.uuid() }).and(z.union([
  z.object({ action: z.literal("CLAIM"), token: capability }),
  z.object({ action: z.literal("POLL"), heartbeat: z.boolean() }),
  playerEvent,
]));
