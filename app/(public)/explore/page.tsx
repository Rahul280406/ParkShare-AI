import type { Metadata } from "next";
import { ParkingFinder } from "@/components/search/finder";
import { getProfile } from "@/lib/auth";
import { readQuery, type Params } from "@/lib/query";
import { savedIds } from "@/lib/services/spaces";

export const metadata: Metadata = { title: "Explore parking" };

export default async function Explore({ searchParams }: { searchParams: Promise<Params> }) {
  const profile = await getProfile();
  const driver = profile?.role === "driver";
  return (
    <>
      <h1 className="sr-only">Explore parking in Bengaluru</h1>
      <ParkingFinder initial={readQuery(await searchParams, profile)} canSave={driver} savedIds={driver ? await savedIds(profile.id) : []} />
    </>
  );
}
