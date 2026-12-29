import type { Metadata } from "next";
import { ProfileForm } from "@/components/profile-form";
import { PageHeader } from "@/components/ui/display";
import { requirePage } from "@/lib/auth";

export const metadata: Metadata = { title: "Profile and preferences" };

export default async function Page() {
  return <><PageHeader title="Profile and preferences" /><ProfileForm profile={await requirePage("driver")} /></>;
}
