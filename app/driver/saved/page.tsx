import type { Metadata } from "next";
import { Heart } from "lucide-react";
import { FeaturedCard } from "@/components/featured-card";
import { SaveButton } from "@/components/save-button";
import { EmptyState, PageHeader } from "@/components/ui/display";
import { requirePage } from "@/lib/auth";
import { listSaved } from "@/lib/services/spaces";

export const metadata: Metadata = { title: "Saved parking" };

export default async function Saved() {
  const user = await requirePage("driver");
  const saved = await listSaved(user.id);
  return (
    <><PageHeader title="Saved parking">Spaces you want to find again quickly.</PageHeader>
      {saved.length ? <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{saved.map((s) => <FeaturedCard key={s.id} s={s}><SaveButton id={s.id} saved canSave refresh /></FeaturedCard>)}</div>
        : <EmptyState icon={Heart} title="No saved spaces" action={{ href: "/driver/find", label: "Find parking" }}>Tap the heart on a parking space to keep it here.</EmptyState>}</>
  );
}
