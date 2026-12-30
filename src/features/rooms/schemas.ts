import { z } from "zod";
import {
  countdownSecondsSchema,
  requestIdSchema,
  roomNameSchema,
} from "@/lib/validation/common";

export const createRoomSchema = z.object({
  name: roomNameSchema,
  requestId: requestIdSchema,
});

export const updateRoomSettingsSchema = z.object({
  roomId: z.string().uuid(),
  countdownSeconds: countdownSecondsSchema,
  scoringEnabled: z.boolean(),
  celebrationSoundEnabled: z.boolean(),
  requestId: requestIdSchema,
});

export const closeRoomSchema = z.object({
  roomId: z.string().uuid(),
  confirmed: z.literal(true),
  requestId: requestIdSchema,
});
