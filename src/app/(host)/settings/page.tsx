import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { LoadingSkeleton } from "@/components/shared/state-panels";
import { StatusPill } from "@/components/shared/status-pill";
import { SignOutButton } from "@/features/auth/components/sign-out-button";
import { requireHostUser } from "@/features/auth/server";

export const metadata: Metadata = {
  title: "Account Settings",
};

async function SettingsContent() {
  const host = await requireHostUser("/settings");

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <Link
          href="/dashboard"
          className="inline-flex min-h-9 items-center text-sm text-focus-ring hover:underline"
        >
          ← Back to dashboard
        </Link>
        <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          Account settings
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Host account details are separate from per-room Tinaoke settings.
        </p>
      </div>

      <section className="space-y-4 rounded-2xl border border-border bg-surface p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-medium text-foreground">
              Email address
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">{host.email}</p>
          </div>
          <StatusPill
            state={host.emailVerified ? "connected" : "reconnecting"}
            label={host.emailVerified ? "Verified" : "Unverified"}
          />
        </div>

        <div className="border-t border-border pt-4">
          <h2 className="font-display text-base font-medium text-foreground">
            Session
          </h2>
          <p className="mt-1 mb-4 text-sm leading-relaxed text-muted-foreground">
            Signing out ends this browser session only. It does not close any
            active room or remove your room-scoped singer participation.
          </p>
          <SignOutButton />
        </div>
      </section>
    </div>
  );
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<LoadingSkeleton lines={4} label="Loading account settings" />}>
      <SettingsContent />
    </Suspense>
  );
}
