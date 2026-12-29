import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SpaceForm } from "@/components/owner/space-form";
import { PageHeader } from "@/components/ui/display";
import { requirePage } from "@/lib/auth";
import { exactLocation, getSpace } from "@/lib/services/spaces";
import { uuid } from "@/lib/validation";

export const metadata: Metadata = { title: "Edit parking space" };

export default async function EditSpace({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePage("owner");
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();
  const [details, place] = await Promise.all([getSpace(user.id, id), exactLocation(user.id, id)]);
  if (!details || !place || details.space.owner_id !== user.id || details.space.status === "archived") notFound();
  const s = details.space;
  return (
    <><PageHeader title="Edit parking space">{s.title}. New prices apply to new bookings only.</PageHeader>
      <SpaceForm id={id} photos={details.photos} initial={{
        title: s.title, description: s.description, area: s.area, city: s.city, address: place.address, lat: place.lat, lng: place.lng,
        access_instructions: place.access_instructions ?? "", parking_type: s.parking_type, vehicle_types: s.vehicle_types, is_covered: s.is_covered,
        security_features: s.security_features, amenities: s.amenities, price_hourly: s.price_hourly, price_daily: s.price_daily,
        manual_approval: s.manual_approval, restrictions: s.restrictions ?? "", availability: details.availability,
      }} /></>
  );
}
