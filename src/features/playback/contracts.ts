import { z } from "zod";

const context = z.object({
  epoch: z.string().regex(/^\d+$/),
  generation: z.string().regex(/^\d+$/),
  attempt: z.uuid().nullable(),
  command: z.uuid().nullable(),
  phase: z.enum(["IDLE", "COUNTDOWN", "LOADING", "PLAYING", "BUFFERING", "PAUSED",
    "BLOCKED", "ERROR", "RECOVERY", "SCORING", "CLEARING"]),
});

export const playbackView = z.object({
  context,
  owner: z.boolean(),
  ready: z.boolean(),
  started: z.boolean(),
  title: z.string().nullable(),
  hasQueue: z.boolean(),
  canStop: z.boolean(),
  retries: z.number().int(),
  reason: z.string().nullable(),
  continuation: z.enum(["idle", "advance"]).nullable(),
  displayLabel: z.string().max(80).nullable().default(null),
  occupied: z.boolean().default(false),
  claims: z.array(z.object({ id: z.uuid(), created: z.string(), label: z.string(), expiresIn: z.number().int().positive() })),
});

export const command = z.object({
  room: z.uuid(),
  action: z.enum(["START", "PAUSE", "RESUME", "RESTART", "SKIP", "STOP", "STOP_MINE",
    "RETRY", "CONTINUE", "APPROVE", "TRANSFER", "DECLINE"]),
  context,
  request: z.uuid(),
  claim: z.uuid().optional(),
});

export type PlaybackView = z.infer<typeof playbackView>;
export type Command = z.infer<typeof command>;
