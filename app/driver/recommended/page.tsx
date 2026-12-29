import type { Metadata } from "next";
import { Recommender } from "@/components/search/recommender";
import { PageHeader } from "@/components/ui/display";
import { requirePage } from "@/lib/auth";
import { readQuery, type Params } from "@/lib/query";

export const metadata: Metadata = { title: "Recommended parking" };

export default async function Page({ searchParams }: { searchParams: Promise<Params> }) {
  const user = await requirePage("driver");
  return <><PageHeader title="Recommended parking">Spaces that cover your whole time, ranked by what matters to you, with the reasons.</PageHeader><Recommender initial={readQuery(await searchParams, user)} /></>;
}
