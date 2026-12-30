import { z } from "zod";
import {
  requestIdSchema,
  roomCodeSchema,
  singerColorKeySchema,
  singerNameSchema,
} from "@/lib/validation/common";

export const joinRoomSchema = z.object({
  code: roomCodeSchema,
  displayName: singerNameSchema,
  colorKey: singerColorKeySchema,
  requestId: requestIdSchema,
});

export const leaveRoomSchema = z.object({
  roomId: z.string().uuid(),
  requestId: requestIdSchema,
});

export const removeSingerSchema = z.object({
  roomId: z.string().uuid(),
  memberId: z.string().uuid(),
  requestId: requestIdSchema,
});
