import { ArrowRight, Mic2 } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { APP_NAME } from "@/config/theme";
import { getCurrentHostUser } from "@/features/auth/server";
import { TvDisplayDialog } from "@/features/display/tv-display-dialog";

async function HostActionLink() {
  const host = await getCurrentHostUser();
  const href = host ? "/dashboard" : "/login";
  const label = host ? "Open host dashboard" : "Host a session";

  return (
    <Link
      href={href}
      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary-action px-5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary"
    >
      {label}
      <ArrowRight aria-hidden="true" className="size-4" />
    </Link>
  );
}

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-svh w-full max-w-2xl flex-col justify-center px-4 py-12 sm:px-6">
      <section className="rounded-2xl border border-border bg-surface p-6 text-center sm:p-10">
        <div
          aria-hidden="true"
          className="mx-auto mb-5 flex size-14 items-center justify-center rounded-2xl bg-primary-action text-primary-foreground"
        >
          <Mic2 className="size-7" />
        </div>

        <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
          {APP_NAME}
        </h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-muted-foreground sm:text-base">
          Private-gathering Tinaoke powered by official YouTube playback. Host a session, join as a singer, or connect your TV with a room code.
        </p>

        <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row sm:flex-wrap">
          <Suspense
            fallback={
              <Link
                href="/login"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary-action px-5 text-sm font-medium text-primary-foreground"
              >
                Host a session
                <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
            }
          >
            <HostActionLink />
          </Suspense>
          <Link
            href="/join"
            className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border bg-background px-5 text-sm font-medium text-foreground transition-colors hover:bg-surface-elevated"
          >
            Join a room
          </Link>
          <TvDisplayDialog />
        </div>
      </section>
    </main>
  );
}
