import { Mic2, Settings } from "lucide-react";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { LoadingSkeleton } from "@/components/shared/state-panels";
import { APP_NAME } from "@/config/theme";
import { SignOutButton } from "@/features/auth/components/sign-out-button";
import { requireHostUser } from "@/features/auth/server";

async function HostHeader() {
  const host = await requireHostUser("/dashboard");

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-surface/95 backdrop-blur-xs">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-4">
          <Link
            href="/dashboard"
            className="inline-flex min-h-11 shrink-0 items-center gap-2.5 rounded-lg text-foreground hover:text-focus-ring"
          >
            <span
              aria-hidden="true"
              className="flex size-9 items-center justify-center rounded-lg bg-primary-action text-primary-foreground"
            >
              <Mic2 className="size-4" />
            </span>
            <span className="font-display text-base font-semibold tracking-tight sm:text-lg">
              {APP_NAME}
            </span>
          </Link>
          <span className="hidden truncate text-sm text-muted-foreground sm:inline">
            {host.email}
          </span>
        </div>

        <nav
          aria-label="Host account navigation"
          className="flex shrink-0 items-center gap-2"
        >
          <Link
            href="/settings"
            className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-lg border border-border bg-background px-3 text-sm font-medium text-foreground transition-colors hover:bg-surface-elevated"
          >
            <Settings aria-hidden="true" className="size-4" />
            <span className="hidden sm:inline">Settings</span>
          </Link>
          <SignOutButton />
        </nav>
      </div>
    </header>
  );
}

export default function HostLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-svh bg-background text-foreground">
      <Suspense
        fallback={
          <header className="border-b border-border bg-surface px-4 py-4 sm:px-6">
            <div className="mx-auto max-w-5xl">
              <LoadingSkeleton lines={1} label="Loading host navigation" />
            </div>
          </header>
        }
      >
        <HostHeader />
      </Suspense>
      <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6">
        {children}
      </main>
    </div>
  );
}
