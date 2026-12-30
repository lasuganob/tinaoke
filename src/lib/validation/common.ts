import { z } from "zod";
import { IMPLEMENTATION_PARAMETERS } from "@/config/parameters";
import { ROOM_DEFAULTS, SINGER_COLOR_KEYS } from "@/config/theme";

const CONTROL_CHAR_REGEX = /[\u0000-\u001F\u007F-\u009F]/;

/**
 * Normalizes and validates a room code (approved P06).
 */
export const roomCodeSchema = z
  .string()
  .transform((value) => value.trim().toUpperCase())
  .pipe(
    z
      .string()
      .length(
        IMPLEMENTATION_PARAMETERS.roomCodeLength,
        `Room code must be ${IMPLEMENTATION_PARAMETERS.roomCodeLength} characters.`,
      )
      .regex(
        new RegExp(`^[${IMPLEMENTATION_PARAMETERS.roomCodeAlphabet}]+$`),
        "Room code contains invalid characters.",
      ),
  );

function buildNormalizedTextSchema(
  label: string,
  minLength: number,
  maxLength: number,
) {
  return z
    .string()
    .transform((value) => value.normalize("NFC").trim())
    .refine(
      (value) => !CONTROL_CHAR_REGEX.test(value),
      `${label} cannot contain control characters or line breaks.`,
    )
    .refine((value) => {
      const count = Array.from(value).length;
      return count >= minLength && count <= maxLength;
    }, `${label} must be between ${minLength} and ${maxLength} characters.`);
}

/**
 * Singer display name (approved UX18/19/35, P14).
 * Uses Unicode NFC normalization and code point counting.
 */
export const singerNameSchema = buildNormalizedTextSchema(
  "Singer name",
  ROOM_DEFAULTS.singerNameMinLength,
  ROOM_DEFAULTS.singerNameMaxLength,
);

/**
 * Room name (approved P14).
 */
export const roomNameSchema = buildNormalizedTextSchema(
  "Room name",
  ROOM_DEFAULTS.roomNameMinLength,
  ROOM_DEFAULTS.roomNameMaxLength,
);

export const singerColorKeySchema = z.enum(SINGER_COLOR_KEYS);

export const countdownSecondsSchema = z
  .number()
  .int()
  .min(ROOM_DEFAULTS.countdownMinSeconds)
  .max(ROOM_DEFAULTS.countdownMaxSeconds);

export const requestIdSchema = z.string().uuid();

/**
 * Computes the case-folded comparison key matching P14 semantics.
 */
export function normalizeNameKey(raw: string): string {
  return raw.normalize("NFC").trim().toLowerCase();
}
