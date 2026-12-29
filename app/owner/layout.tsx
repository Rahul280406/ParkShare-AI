import type { Metadata } from "next";
import { DashboardShell } from "@/components/shell/dashboard-shell";
import { requirePage } from "@/lib/auth";

export const metadata: Metadata = { title: "Owner dashboard" };

export default async function Layout({ children }: { children: React.ReactNode }) {
  const profile = await requirePage("owner");
  return <DashboardShell role="owner" name={profile.full_name} demo={profile.is_demo}>{children}</DashboardShell>;
}
