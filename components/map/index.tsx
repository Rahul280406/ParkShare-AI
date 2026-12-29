"use client";
import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/display";

/** MapLibre needs a browser, so the map is loaded only there. */
export const ParkingMap = dynamic(() => import("./parking-map").then((m) => m.ParkingMap), {
  ssr: false, loading: () => <Skeleton className="size-full min-h-60 rounded-none" />,
});
