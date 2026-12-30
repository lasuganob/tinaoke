"use client";

import { createBrowserClient } from "@supabase/ssr";
import { requireSupabasePublicEnv } from "@/lib/env/supabase";

/**
 * Creates a browser-scoped Supabase client using the public/publishable key only.
 * Never pass a service-role key to client code (docs/architecture/security.md).
 */
export function createSupabaseBrowserClient() {
  const { url, publishableKey } = requireSupabasePublicEnv();
  return createBrowserClient(url, publishableKey);
}
