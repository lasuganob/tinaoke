import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { requireSupabasePublicEnv } from "@/lib/env/supabase";

/**
 * Creates a request-scoped server Supabase client bound to Next.js cookies.
 * Uses only the public/publishable key so RLS and RPC actor checks apply.
 */
export async function createSupabaseServerClient() {
  const { url, publishableKey } = requireSupabasePublicEnv();
  const cookieStore = await cookies();

  return createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Called from a Server Component where mutating cookies is disallowed.
          // Route Handlers and middleware handle cookie refreshes when needed.
        }
      },
    },
  });
}
