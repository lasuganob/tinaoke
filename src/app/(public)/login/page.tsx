import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { LoadingSkeleton } from "@/components/shared/state-panels";
import { AuthCard } from "@/features/auth/components/auth-card";
import { LoginForm } from "@/features/auth/components/login-form";
import { getCurrentHostUser } from "@/features/auth/server";
import { sanitizeNextPath } from "@/lib/auth/redirects";

export const metadata: Metadata = {
  title: "Host Sign In",
};

interface LoginPageProps {
  searchParams: Promise<{ next?: string; error?: string }>;
}

async function LoginContent({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const nextPath = sanitizeNextPath(params.next);
  const existingHost = await getCurrentHostUser();

  if (existingHost) {
    redirect(nextPath);
  }

  const initialNotice =
    params.error === "auth_callback"
      ? "The verification or reset link is invalid or has expired. Please sign in or request a new link."
      : undefined;

  return <LoginForm nextPath={nextPath} initialNotice={initialNotice} />;
}

export default function LoginPage({ searchParams }: LoginPageProps) {
  return (
    <AuthCard
      title="Host sign in"
      description="Sign in with your registered email and password to manage your karaoke room."
      footer={
        <>
          Need a host account?{" "}
          <Link href="/register" className="text-focus-ring hover:underline">
            Create one
          </Link>
        </>
      }
    >
      <Suspense fallback={<LoadingSkeleton lines={4} label="Loading sign in form" />}>
        <LoginContent searchParams={searchParams} />
      </Suspense>
    </AuthCard>
  );
}
