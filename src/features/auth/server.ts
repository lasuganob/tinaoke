import "server-only";

import { redirect } from "next/navigation";
import { getSupabasePublicEnv } from "@/lib/env/supabase";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export interface HostUserSummary {
  id: string;
  email: string;
  emailVerified: boolean;
  createdAt: string;
}

/**
 * Returns the authenticated permanent (non-anonymous) host user verified via
 * Supabase Auth, or null if signed out, anonymous, or unconfigured.
 */
export async function getCurrentHostUser(): Promise<HostUserSummary | null> {
  if (!getSupabasePublicEnv().configured) {
    return null;
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user || user.is_anonymous || !user.email) {
    return null;
  }

  return {
    id: user.id,
    email: user.email,
    emailVerified: Boolean(user.email_confirmed_at),
    createdAt: user.created_at,
  };
}

/**
 * Ensures the caller is an authenticated permanent host account; otherwise
 * redirects to /login.
 */
export async function requireHostUser(nextPath = "/dashboard"): Promise<HostUserSummary> {
  const host = await getCurrentHostUser();
  if (!host) {
    redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  }
  return host;
}

/**
 * Reusable P13 guard for later phases (e.g. Phase 6 room creation):
 * requires an authenticated permanent host with verified email.
 */
export async function requireVerifiedHostUser(): Promise<HostUserSummary> {
  const host = await requireHostUser("/dashboard");
  if (!host.emailVerified) {
    throw new Error("EMAIL_VERIFICATION_REQUIRED");
  }
  return host;
}
