import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyPanel, LoadingSkeleton } from "@/components/shared/state-panels";
import { AuthCard } from "@/features/auth/components/auth-card";
import { ResetPasswordForm } from "@/features/auth/components/reset-password-form";
import { getCurrentHostUser } from "@/features/auth/server";

export const metadata: Metadata = {
  title: "Choose New Password",
};

async function ResetPasswordContent() {
  const host = await getCurrentHostUser();
  if (!host) {
    return (
      <EmptyPanel
        title="Reset link required"
        description="Open the password reset link from your email to continue."
        action={
          <Link
            href="/forgot-password"
            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary-action px-4 text-sm font-medium text-primary-foreground hover:bg-primary"
          >
            Request reset link
          </Link>
        }
      />
    );
  }
  return <ResetPasswordForm />;
}

export default function ResetPasswordPage() {
  return (
    <AuthCard
      title="Choose a new password"
      description="Set a new password for your host account."
      footer={
        <Link href="/login" className="text-focus-ring hover:underline">
          Back to sign in
        </Link>
      }
    >
      <Suspense fallback={<LoadingSkeleton lines={3} label="Checking reset session" />}>
        <ResetPasswordContent />
      </Suspense>
    </AuthCard>
  );
}
