import "server-only";

import { getSupabasePublicEnv } from "@/lib/env/supabase";

export type SupabaseHealthStatus =
  | { status: "unconfigured"; message: string }
  | { status: "reachable"; httpStatus: number }
  | { status: "error"; message: string };

/**
 * Checks connectivity to the configured Supabase Auth health endpoint without
 * querying any application schema or leaking credentials/URLs.
 */
export async function checkSupabaseConnection(
  timeoutMs = 5000,
): Promise<SupabaseHealthStatus> {
  const env = getSupabasePublicEnv();
  if (!env.configured) {
    return {
      status: "unconfigured",
      message: "Supabase environment variables are not set.",
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const endpoint = new URL("/auth/v1/health", env.config.url);
    const response = await fetch(endpoint, {
      method: "GET",
      headers: {
        apikey: env.config.publishableKey,
      },
      cache: "no-store",
      signal: controller.signal,
    });

    if (!response.ok) {
      return {
        status: "error",
        message: `Supabase health check returned HTTP ${response.status}.`,
      };
    }

    return { status: "reachable", httpStatus: response.status };
  } catch (error) {
    const isAbort = error instanceof Error && error.name === "AbortError";
    return {
      status: "error",
      message: isAbort
        ? "Supabase health check timed out."
        : "Unable to reach Supabase health endpoint.",
    };
  } finally {
    clearTimeout(timer);
  }
}
