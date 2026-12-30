import { NextResponse, type NextRequest } from "next/server";
import { sanitizeNextPath } from "@/lib/auth/redirects";
import { getSupabasePublicEnv } from "@/lib/env/supabase";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Handles Supabase PKCE email verification and password reset redirects.
 * Rejects unsafe redirect targets and never leaks provider error details.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const nextPath = sanitizeNextPath(searchParams.get("next"));

  if (!code || !getSupabasePublicEnv().configured) {
    return NextResponse.redirect(
      new URL("/login?error=auth_callback", origin),
    );
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    return NextResponse.redirect(
      new URL("/login?error=auth_callback", origin),
    );
  }

  return NextResponse.redirect(new URL(nextPath, origin));
}
