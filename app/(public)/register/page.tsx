import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { RegisterForm } from "@/components/auth-forms";
import { getProfile, HOME } from "@/lib/auth";

export const metadata: Metadata = { title: "Create an account" };

export default async function Register({ searchParams }: { searchParams: Promise<{ role?: string; next?: string }> }) {
  const profile = await getProfile();
  if (profile) redirect(HOME[profile.role]);
  const { role, next } = await searchParams;
  return (
    <div className="wrap-page max-w-[480px] py-12 lg:py-16">
      <h1 className="mb-6 text-center text-3xl font-semibold">Create your account</h1>
      <RegisterForm role={role === "owner" ? "owner" : "driver"} next={next} />
    </div>
  );
}
