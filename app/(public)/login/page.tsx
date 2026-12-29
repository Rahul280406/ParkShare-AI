import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth-forms";
import { DEMO_PASSWORD } from "@/db/seed/seed";
import { getProfile, HOME } from "@/lib/auth";
import { isLocalMode } from "@/lib/env";

export const metadata: Metadata = { title: "Log in" };

export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const profile = await getProfile();
  if (profile) redirect(HOME[profile.role]);
  const { next } = await searchParams;
  return (
    <div className="wrap-page max-w-[460px] py-12 lg:py-16">
      <h1 className="mb-6 text-center text-3xl font-semibold">Welcome back</h1>
      <LoginForm next={next} demoPassword={isLocalMode ? DEMO_PASSWORD : undefined} />
    </div>
  );
}
