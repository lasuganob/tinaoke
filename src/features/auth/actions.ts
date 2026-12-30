"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { sanitizeNextPath } from "@/lib/auth/redirects";
import { getSupabasePublicEnv } from "@/lib/env/supabase";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from "./schemas";
import type { AuthActionState, AuthFieldErrors } from "./types";

function extractFieldErrors(
  issues: ReadonlyArray<{ path: PropertyKey[]; message: string }>,
): AuthFieldErrors {
  const errors: AuthFieldErrors = {};
  for (const issue of issues) {
    const field = issue.path[0];
    if (
      (field === "email" ||
        field === "password" ||
        field === "confirmPassword") &&
      !errors[field]
    ) {
      errors[field] = issue.message;
    }
  }
  return errors;
}

async function getRequestOrigin(): Promise<string> {
  const headerList = await headers();
  const origin = headerList.get("origin");
  if (origin && (origin.startsWith("https://") || origin.startsWith("http://"))) {
    return origin;
  }
  const host = headerList.get("x-forwarded-host") ?? headerList.get("host");
  const proto = headerList.get("x-forwarded-proto") ?? "http";
  if (host) {
    return `${proto}://${host}`;
  }
  return "http://localhost:3000";
}

function mapSupabaseNotConfigured(): AuthActionState {
  return {
    status: "error",
    message: "Authentication service is not configured. Check environment setup.",
  };
}

export async function signInHostAction(
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  if (!getSupabasePublicEnv().configured) {
    return mapSupabaseNotConfigured();
  }

  const rawEmail = String(formData.get("email") ?? "");
  const rawPassword = String(formData.get("password") ?? "");
  const rawNext = String(formData.get("next") ?? "");

  const parsed = loginSchema.safeParse({
    email: rawEmail,
    password: rawPassword,
    next: rawNext,
  });

  if (!parsed.success) {
    return {
      status: "error",
      email: rawEmail.trim(),
      fieldErrors: extractFieldErrors(parsed.error.issues),
      message: "Please fix the highlighted fields.",
    };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error || !data.user) {
    // Non-enumerating safe error message (PUB-02, security.md).
    const code = error?.code ?? "";
    if (code === "email_not_confirmed") {
      return {
        status: "error",
        email: parsed.data.email,
        message:
          "Please verify your email address using the link sent to your inbox before signing in.",
      };
    }
    return {
      status: "error",
      email: parsed.data.email,
      message: "Invalid email or password. Please try again.",
    };
  }

  if (data.user.is_anonymous) {
    await supabase.auth.signOut();
    return {
      status: "error",
      email: parsed.data.email,
      message: "A registered host account is required to sign in here.",
    };
  }

  redirect(sanitizeNextPath(parsed.data.next));
}

export async function signUpHostAction(
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  if (!getSupabasePublicEnv().configured) {
    return mapSupabaseNotConfigured();
  }

  const rawEmail = String(formData.get("email") ?? "");
  const rawPassword = String(formData.get("password") ?? "");
  const rawConfirm = String(formData.get("confirmPassword") ?? "");

  const parsed = registerSchema.safeParse({
    email: rawEmail,
    password: rawPassword,
    confirmPassword: rawConfirm,
  });

  if (!parsed.success) {
    return {
      status: "error",
      email: rawEmail.trim(),
      fieldErrors: extractFieldErrors(parsed.error.issues),
      message: "Please fix the highlighted fields.",
    };
  }

  const origin = await getRequestOrigin();
  const emailRedirectTo = new URL("/auth/callback?next=/dashboard", origin).toString();

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo,
    },
  });

  if (error) {
    if (error.status === 429) {
      return {
        status: "error",
        email: parsed.data.email,
        message: "Too many attempts. Please wait a moment and try again.",
      };
    }
    return {
      status: "error",
      email: parsed.data.email,
      message: "Unable to create account right now. Please try again.",
    };
  }

  // If the provider created an immediate verified session (email confirm disabled on test project).
  if (data.session && data.user?.email_confirmed_at) {
    redirect("/dashboard");
  }

  // Non-enumerating instruction message (PUB-03, P13).
  return {
    status: "success",
    message:
      "If this email can be registered, a verification link has been sent. Verify your email before creating a room.",
  };
}

export async function requestPasswordResetAction(
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  if (!getSupabasePublicEnv().configured) {
    return mapSupabaseNotConfigured();
  }

  const rawEmail = String(formData.get("email") ?? "");
  const parsed = forgotPasswordSchema.safeParse({ email: rawEmail });

  if (!parsed.success) {
    return {
      status: "error",
      email: rawEmail.trim(),
      fieldErrors: extractFieldErrors(parsed.error.issues),
      message: "Please enter a valid email address.",
    };
  }

  const origin = await getRequestOrigin();
  const redirectTo = new URL(
    "/auth/callback?next=/reset-password",
    origin,
  ).toString();

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.resetPasswordForEmail(
    parsed.data.email,
    { redirectTo },
  );

  if (error?.status === 429) {
    return {
      status: "error",
      email: parsed.data.email,
      message: "Too many requests. Please wait a moment and try again.",
    };
  }

  // Always return a non-enumerating success message (PUB-04, security.md).
  return {
    status: "success",
    message:
      "If an account exists for that email, a password reset link has been sent.",
  };
}

export async function updatePasswordAction(
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  if (!getSupabasePublicEnv().configured) {
    return mapSupabaseNotConfigured();
  }

  const rawPassword = String(formData.get("password") ?? "");
  const rawConfirm = String(formData.get("confirmPassword") ?? "");

  const parsed = resetPasswordSchema.safeParse({
    password: rawPassword,
    confirmPassword: rawConfirm,
  });

  if (!parsed.success) {
    return {
      status: "error",
      fieldErrors: extractFieldErrors(parsed.error.issues),
      message: "Please fix the highlighted fields.",
    };
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || user.is_anonymous) {
    return {
      status: "error",
      message:
        "Your reset session has expired or is invalid. Please request a new password reset link.",
    };
  }

  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });

  if (error) {
    return {
      status: "error",
      message: "Unable to update your password. Please try again or request a new link.",
    };
  }

  redirect("/dashboard");
}

/**
 * Signs out the current host session without closing any active room or
 * leaving any room-scoped singer membership (approved P13).
 */
export async function signOutHostAction(): Promise<void> {
  if (getSupabasePublicEnv().configured) {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut();
  }
  redirect("/login");
}
