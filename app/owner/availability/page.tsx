import type { Metadata } from "next";
import { CalendarClock } from "lucide-react";
import { AvailabilityManager } from "@/components/owner/availability-manager";
import { EmptyState, PageHeader } from "@/components/ui/display";
import { requirePage } from "@/lib/auth";
import { listOwnerSpaces } from "@/lib/services/spaces";

export const metadata: Metadata = { title: "Manage availability" };

export default async function ManageAvailability() {
  const user = await requirePage("owner");
  const spaces = (await listOwnerSpaces(user.id)).map(({ id, title, availability }) => ({ id, title, availability }));
  return <><PageHeader title="Manage availability">Set the hours when drivers can book, in Indian Standard Time.</PageHeader>{spaces.length ? <AvailabilityManager spaces={spaces} /> : <EmptyState icon={CalendarClock} title="Add a space first" action={{ href: "/owner/spaces/new", label: "Add a parking space" }} />}</>;
}
