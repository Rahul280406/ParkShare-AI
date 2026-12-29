import type { Metadata } from "next";
import Link from "next/link";
import { CirclePlus, SquareParking } from "lucide-react";
import { SpaceRow } from "@/components/owner/space-row";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader } from "@/components/ui/display";
import { requirePage } from "@/lib/auth";
import { listOwnerSpaces } from "@/lib/services/spaces";

export const metadata: Metadata = { title: "My parking spaces" };

export default async function MySpaces() {
  const user = await requirePage("owner");
  const spaces = await listOwnerSpaces(user.id);
  return (
    <><PageHeader title="My parking spaces" action={<Button asChild><Link href="/owner/spaces/new"><CirclePlus className="size-4" aria-hidden />Add a space</Link></Button>}>Edit details, hide a space for a while, or remove it.</PageHeader>
      {spaces.length ? <div className="space-y-4">{spaces.map((s) => <SpaceRow key={s.id} s={s} />)}</div> : <EmptyState icon={SquareParking} title="No spaces yet" action={{ href: "/owner/spaces/new", label: "Add a parking space" }}>List a bay you do not use all day.</EmptyState>}</>
  );
}
