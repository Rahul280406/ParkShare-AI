import type { Metadata } from "next";
import { ParkingFinder } from "@/components/search/finder";
import { requirePage } from "@/lib/auth";
import { readQuery, type Params } from "@/lib/query";
import { savedIds } from "@/lib/services/spaces";

export const metadata: Metadata = { title: "Find parking" };

export default async function Page({ searchParams }: { searchParams: Promise<Params> }) {
  const user = await requirePage("driver");
  return <><h1 className="sr-only">Find parking</h1><ParkingFinder inDashboard layout="split" canSave initial={readQuery(await searchParams, user)} savedIds={await savedIds(user.id)} /></>;
}
