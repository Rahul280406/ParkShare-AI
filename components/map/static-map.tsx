"use client";
import type { LatLng } from "@/lib/geo";
import { ParkingMap } from ".";

/** A map with one marked position: approximate (circle) or exact. */
export function LocationMap({ at, approximate, className }: { at: LatLng; approximate?: boolean; className?: string }) {
  return <ParkingMap className={className} destination={at} radiusKm={approximate ? 0.15 : undefined} center={at} zoom={15} label={approximate ? "Approximate location" : "Exact location"} />;
}
