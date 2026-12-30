import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { LoadingSkeleton } from "@/components/shared/state-panels";
import { AuthCard } from "@/features/auth/components/auth-card";
import { RegisterForm } from "@/features/auth/components/register-form";
import { getCurrentHostUser } from "@/features/auth/server";

export const metadata: Metadata = {
  title: "Create Host Account",
};

async function RegisterContent() {
  const existingHost = await getCurrentHostUser();
  if (existingHost) {
    redirect("/dashboard");
  }
  return <RegisterForm />;
}

export default function RegisterPage() {
  return (
    <AuthCard
      title="Create host account"
      description="Register with email and password. Singers do not need an account to join a room."
      footer={
        <>
          Already have an account?{" "}
          <Link href="/login" className="text-focus-ring hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <Suspense fallback={<LoadingSkeleton lines={4} label="Loading registration form" />}>
        <RegisterContent />
      </Suspense>
    </AuthCard>
  );
}
