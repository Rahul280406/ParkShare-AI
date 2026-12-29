import type { Metadata } from "next";
import { BadgeCheck } from "lucide-react";
import { ActionDialog } from "@/components/action-dialog";
import { Badge, Card, DemoBadge, EmptyState, PageHeader } from "@/components/ui/display";
import { requirePage } from "@/lib/auth";
import { OWNER_TYPES } from "@/lib/constants";
import { adminUsers, type AdminUser } from "@/lib/services/admin";
import { formatDate } from "@/lib/time";

export const metadata: Metadata = { title: "Owner verification" };

export default async function Verification() {
  const user = await requirePage("admin");
  const owners = (await adminUsers(user.id)).filter((u) => u.role === "owner");
  const pending = owners.filter((o) => o.verification_status === "pending"), rest = owners.filter((o) => o.verification_status !== "pending");
  const url = (o: AdminUser) => `/api/admin/users/${o.id}`;
  return (
    <><PageHeader title="Owner verification">Check that the owner has a right to share the property before approving.</PageHeader>
      <h2 className="mb-3 text-lg font-semibold">Waiting for review</h2>
      {pending.length ? <div className="space-y-3">{pending.map((o) => <Card key={o.id} className="flex flex-wrap items-center justify-between gap-4 p-5"><div className="min-w-0 flex-1 basis-72"><p className="flex items-center gap-2 text-lg font-semibold">{o.full_name}{o.is_demo && <DemoBadge />}</p><p className="text-sm text-soft">{OWNER_TYPES[o.owner_type]}, {o.email}, {o.spaces} listings, joined {formatDate(o.created_at)}</p>{o.verification_note && <blockquote className="mt-3 rounded-lg bg-mint px-3.5 py-2.5 text-[15px]">{o.verification_note}</blockquote>}</div>
        <div className="flex gap-2"><ActionDialog trigger="Approve" variant="primary" title={`Verify ${o.full_name}?`} description="All their listings will show the verified owner badge." confirm="Verify owner" url={url(o)} method="PATCH" body={{ verified: true }} success="Owner verified" /><ActionDialog trigger="Reject" title={`Reject ${o.full_name}'s request?`} description="They can add detail and ask again." confirm="Reject request" danger reasonLabel="What is missing" reasonRequired url={url(o)} method="PATCH" body={{ verified: false }} success="Request rejected" /></div></Card>)}</div>
        : <EmptyState icon={BadgeCheck} title="No requests waiting">New requests from owners appear here.</EmptyState>}
      <h2 className="mt-9 mb-3 text-lg font-semibold">All other owners</h2>
      <Card className="divide-y divide-line">{rest.map((o) => <div key={o.id} className="flex flex-wrap items-center justify-between gap-3 p-4"><div><p className="flex items-center gap-2 font-medium">{o.full_name}{o.is_demo && <DemoBadge />}</p><p className="text-sm text-soft">{OWNER_TYPES[o.owner_type]}</p></div><div className="flex items-center gap-3"><Badge tone={o.verification_status === "verified" ? "green" : o.verification_status === "rejected" ? "red" : "neutral"}>{{ verified: "Verified", rejected: "Rejected", unverified: "Not requested", pending: "" }[o.verification_status]}</Badge>{o.verification_status === "verified" && <ActionDialog trigger="Remove badge" title={`Remove ${o.full_name}'s badge?`} description="Their listings stay online without the badge." confirm="Remove badge" danger reasonLabel="Reason" reasonRequired url={url(o)} method="PATCH" body={{ verified: false }} success="Badge removed" />}</div></div>)}</Card></>
  );
}
