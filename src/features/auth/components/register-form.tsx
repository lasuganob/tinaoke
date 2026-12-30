"use client";

import { CheckCircle2, Loader2 } from "lucide-react";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { signUpHostAction } from "../actions";
import { INITIAL_AUTH_ACTION_STATE } from "../types";
import { AuthField } from "./auth-field";

export function RegisterForm() {
  const [state, formAction, pending] = useActionState(
    signUpHostAction,
    INITIAL_AUTH_ACTION_STATE,
  );

  if (state.status === "success") {
    return (
      <div
        role="status"
        className="rounded-xl border border-success/40 bg-success/10 p-4 text-sm text-foreground"
      >
        <div className="flex items-start gap-2.5">
          <CheckCircle2
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0 text-success"
          />
          <p className="leading-relaxed">{state.message}</p>
        </div>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-4" noValidate>
      {state.status === "error" && state.message ? (
        <div
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive"
        >
          {state.message}
        </div>
      ) : null}

      <AuthField
        id="register-email"
        name="email"
        label="Email"
        type="email"
        autoComplete="email"
        defaultValue={state.email}
        error={state.fieldErrors?.email}
        disabled={pending}
      />

      <AuthField
        id="register-password"
        name="password"
        label="Password"
        type="password"
        autoComplete="new-password"
        hint="At least 8 characters."
        error={state.fieldErrors?.password}
        disabled={pending}
      />

      <AuthField
        id="register-confirm-password"
        name="confirmPassword"
        label="Confirm password"
        type="password"
        autoComplete="new-password"
        error={state.fieldErrors?.confirmPassword}
        disabled={pending}
      />

      <Button
        type="submit"
        disabled={pending}
        className="min-h-11 w-full bg-primary-action text-sm font-medium text-primary-foreground hover:bg-primary"
      >
        {pending ? (
          <Loader2 aria-hidden="true" className="size-4 animate-spin" />
        ) : null}
        {pending ? "Creating account..." : "Create host account"}
      </Button>
    </form>
  );
}
