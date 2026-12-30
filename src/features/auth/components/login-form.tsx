"use client";

import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { signInHostAction } from "../actions";
import { INITIAL_AUTH_ACTION_STATE } from "../types";
import { AuthField } from "./auth-field";

export interface LoginFormProps {
  nextPath: string;
  initialNotice?: string;
}

export function LoginForm({ nextPath, initialNotice }: LoginFormProps) {
  const [state, formAction, pending] = useActionState(
    signInHostAction,
    INITIAL_AUTH_ACTION_STATE,
  );

  return (
    <form action={formAction} className="space-y-4" noValidate>
      <input type="hidden" name="next" value={nextPath} />

      {initialNotice && state.status === "idle" ? (
        <div
          role="alert"
          className="rounded-lg border border-warning/40 bg-warning/10 px-3.5 py-2.5 text-sm text-warning"
        >
          {initialNotice}
        </div>
      ) : null}

      {state.status === "error" && state.message ? (
        <div
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive"
        >
          {state.message}
        </div>
      ) : null}

      <AuthField
        id="login-email"
        name="email"
        label="Email"
        type="email"
        autoComplete="email"
        defaultValue={state.email}
        error={state.fieldErrors?.email}
        disabled={pending}
      />

      <AuthField
        id="login-password"
        name="password"
        label="Password"
        type="password"
        autoComplete="current-password"
        error={state.fieldErrors?.password}
        disabled={pending}
      />

      <div className="flex justify-end">
        <Link
          href="/forgot-password"
          className="inline-flex min-h-9 items-center text-sm text-focus-ring hover:underline"
        >
          Forgot password?
        </Link>
      </div>

      <Button
        type="submit"
        disabled={pending}
        className="min-h-11 w-full bg-primary-action text-sm font-medium text-primary-foreground hover:bg-primary"
      >
        {pending ? (
          <Loader2 aria-hidden="true" className="size-4 animate-spin" />
        ) : null}
        {pending ? "Signing in..." : "Sign in"}
      </Button>
    </form>
  );
}
