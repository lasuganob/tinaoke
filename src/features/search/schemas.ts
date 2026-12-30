import { z } from "zod";
import { IMPLEMENTATION_PARAMETERS } from "@/config/parameters";
import { roomCodeSchema } from "@/lib/validation/common";

const CONTROL_CHAR_REGEX = /[\u0000-\u001F\u007F-\u009F]/;

export const searchQuerySchema = z.object({
  roomCode: roomCodeSchema,
  query: z
    .string()
    .transform((value) => value.normalize("NFC").replace(/\s+/g, " ").trim())
    .refine(
      (value) => !CONTROL_CHAR_REGEX.test(value),
      "Search query contains invalid characters.",
    )
    .refine((value) => {
      const len = Array.from(value).length;
      return (
        len >= 1 &&
        len <= IMPLEMENTATION_PARAMETERS.rateLimits.searchQueryMaxCodePoints
      );
    }, `Enter between 1 and ${IMPLEMENTATION_PARAMETERS.rateLimits.searchQueryMaxCodePoints} characters.`),
});

export const resolveUrlSchema = z.object({
  roomCode: roomCodeSchema,
  url: z
    .string()
    .trim()
    .min(1, "Paste a YouTube URL or 11-character video ID.")
    .max(500, "URL is too long."),
});
