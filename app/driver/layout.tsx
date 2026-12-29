import type { Metadata } from "next";
import { DashboardShell } from "@/components/shell/dashboard-shell";
import { requirePage } from "@/lib/auth";

export const metadata: Metadata = { title: "Driver dashboard" };

export default async function Layout({ children }: { children: React.ReactNode }) {
  const profile = await requirePage("driver");
  return <DashboardShell role="driver" name={profile.full_name} demo={profile.is_demo}>{children}</DashboardShell>;
}
