import type { Metadata } from "next";
import Link from "next/link";
import { ActionDialog } from "@/components/action-dialog";
import { AdminTable } from "@/components/admin/table";
import { Badge, DemoBadge, PageHeader } from "@/components/ui/display";
import { requirePage } from "@/lib/auth";
import { PARKING_TYPES } from "@/lib/constants";
import { rupees } from "@/lib/format";
import { adminSpaces } from "@/lib/services/admin";

export const metadata: Metadata = { title: "Parking listings" };
const TONE = { active: "green", inactive: "neutral", suspended: "red", archived: "outline" } as const;
const LABEL = { active: "Active", inactive: "Hidden by owner", suspended: "Suspended", archived: "Deleted" };

export default async function Listings() {
  const user = await requirePage("admin");
  const spaces = await adminSpaces(user.id);
  return (
    <><PageHeader title="Parking listings">Reported listings come first.</PageHeader>
      <AdminTable noun="listing" placeholder="Search by title, locality or owner" groups={{ active: "Active", inactive: "Hidden by owner", suspended: "Suspended", archived: "Deleted", reported: "Has open reports" }} head={["Listing", "Owner", "Price", "Bookings", "Status", ""]} rows={spaces.map((s) => ({
        id: s.id, text: `${s.title} ${s.area} ${s.owner_name}`, group: `${s.status} ${s.reports ? "reported" : ""}`,
        cells: [
          <div key="t"><p className="flex items-center gap-2 font-medium"><Link href={`/spaces/${s.id}`} className="rounded hover:underline">{s.title}</Link>{s.is_demo && <DemoBadge />}</p><p className="text-sm text-soft">{s.area}, {PARKING_TYPES[s.parking_type].toLowerCase()}</p>{s.reports > 0 && <Link href="/admin/reports" className="text-sm font-medium text-danger hover:underline">{s.reports} open reports</Link>}</div>,
          <div key="o">{s.owner_name}<p className="text-sm text-soft">{s.owner_verified ? "Verified" : "Not verified"}</p></div>,
          `${rupees(s.price_hourly)} / hour`, s.bookings,
          <div key="s"><Badge tone={TONE[s.status]}>{LABEL[s.status]}</Badge>{s.status_reason && <p className="mt-1 max-w-48 text-sm text-soft">{s.status_reason}</p>}</div>,
          s.status === "archived" ? null : s.status === "suspended"
            ? <ActionDialog key="x" trigger="Restore" title={`Restore ${s.title}?`} description="It becomes visible in search again." confirm="Restore listing" url={`/api/admin/spaces/${s.id}`} method="PATCH" body={{ status: "active" }} success="Listing restored" />
            : <ActionDialog key="x" trigger="Suspend" variant="dangerOutline" danger title={`Suspend ${s.title}?`} description="It leaves search and its upcoming bookings are refunded. The owner sees your reason." reasonLabel="Reason" reasonRequired confirm="Suspend listing" url={`/api/admin/spaces/${s.id}`} method="PATCH" body={{ status: "suspended" }} success="Listing suspended" />,
        ],
      }))} /></>
  );
}
