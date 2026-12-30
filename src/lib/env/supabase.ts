import { z } from "zod";

const publicSupabaseEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z
    .string()
    .trim()
    .url("NEXT_PUBLIC_SUPABASE_URL must be a valid URL.")
    .refine(
      (value) => value.startsWith("https://") || value.startsWith("http://"),
      "NEXT_PUBLIC_SUPABASE_URL must use http or https.",
    ),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z
    .string()
    .trim()
    .min(1, "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY is required."),
});

export interface SupabasePublicConfig {
  url: string;
  publishableKey: string;
}

export type SupabaseEnvResult =
  | { configured: true; config: SupabasePublicConfig }
  | { configured: false; reason: string };

/**
 * Validates public Supabase environment variables without throwing during
 * unconfigured builds or exposing secret/service-role credentials.
 */
export function getSupabasePublicEnv(): SupabaseEnvResult {
  const parsed = publicSupabaseEnvSchema.safeParse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  });

  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return {
      configured: false,
      reason:
        firstIssue?.message ??
        "Supabase public environment variables are not configured.",
    };
  }

  return {
    configured: true,
    config: {
      url: parsed.data.NEXT_PUBLIC_SUPABASE_URL,
      publishableKey: parsed.data.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    },
  };
}

/**
 * Strict getter for runtime paths that require an active Supabase configuration.
 */
export function requireSupabasePublicEnv(): SupabasePublicConfig {
  const result = getSupabasePublicEnv();
  if (!result.configured) {
    throw new Error(`Supabase is not configured: ${result.reason}`);
  }
  return result.config;
}
