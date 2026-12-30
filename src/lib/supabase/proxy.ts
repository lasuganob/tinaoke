import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabasePublicEnv } from "@/lib/env/supabase";

const PROTECTED_HOST_PREFIXES = ["/dashboard", "/settings"] as const;

function isProtectedHostPath(pathname: string): boolean {
  if (
    PROTECTED_HOST_PREFIXES.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
    )
  ) {
    return true;
  }
  return /^\/room\/[^/]+\/manage(?:\/|$)/.test(pathname);
}

/**
 * Refreshes Supabase Auth session cookies and redirects unauthenticated or
 * anonymous callers away from protected host routes.
 *
 * NOTE: Proxy redirects are a UX guard only; every protected Server Component,
 * Server Action, and Route Handler must independently verify the user.
 */
export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const env = getSupabasePublicEnv();
  if (!env.configured) {
    return supabaseResponse;
  }

  const supabase = createServerClient(
    env.config.url,
    env.config.publishableKey,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value);
          }
          supabaseResponse = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) {
            supabaseResponse.cookies.set(name, value, options);
          }
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const pathname = request.nextUrl.pathname;
  const isPermanentHost = Boolean(user && !user.is_anonymous);

  if (isProtectedHostPath(pathname) && !isPermanentHost) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.searchParams.set("next", pathname);
    const redirectResponse = NextResponse.redirect(loginUrl);
    for (const cookie of supabaseResponse.cookies.getAll()) {
      redirectResponse.cookies.set(cookie);
    }
    return redirectResponse;
  }

  return supabaseResponse;
}
