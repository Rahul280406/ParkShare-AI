import type { Metadata } from "next";
import { ActionDialog } from "@/components/action-dialog";
import { AdminTable } from "@/components/admin/table";
import { Badge, DemoBadge, PageHeader } from "@/components/ui/display";
import { requirePage } from "@/lib/auth";
import { adminUsers } from "@/lib/services/admin";
import { formatDate } from "@/lib/time";

export const metadata: Metadata = { title: "Users" };

export default async function Users() {
  const user = await requirePage("admin");
  const users = await adminUsers(user.id);
  return (
    <><PageHeader title="Users">Suspending someone signs them out of every action, hides their listings and refunds their upcoming bookings.</PageHeader>
      <AdminTable noun="user" placeholder="Search by name or email" groups={{ driver: "Drivers", owner: "Owners", admin: "Administrators", suspended: "Suspended", reported: "Has open reports" }} head={["Member", "Role", "Activity", "Joined", "Status", ""]} rows={users.map((u) => ({
        id: u.id, text: `${u.full_name} ${u.email}`, group: `${u.role} ${u.status} ${u.reports ? "reported" : ""}`,
        cells: [
          <div key="n"><p className="flex items-center gap-2 font-medium">{u.full_name}{u.is_demo && <DemoBadge />}</p><p className="text-sm text-soft">{u.email}{u.phone && `, ${u.phone}`}</p></div>,
          <span key="r" className="capitalize">{u.role}</span>,
          <div key="a" className="text-sm">{u.role === "owner" ? `${u.spaces} spaces` : u.role === "driver" ? `${u.bookings} bookings` : "–"}{u.reports > 0 && <p className="text-danger">{u.reports} open reports</p>}</div>,
          formatDate(u.created_at),
          <div key="s"><Badge tone={u.status === "active" ? "green" : "red"}>{u.status === "active" ? "Active" : "Suspended"}</Badge>{u.status_reason && <p className="mt-1 max-w-48 text-sm text-soft">{u.status_reason}</p>}</div>,
          u.role === "admin" ? null : u.status === "active"
            ? <ActionDialog key="x" trigger="Suspend" variant="dangerOutline" danger title={`Suspend ${u.full_name}?`} description="Upcoming bookings are cancelled with a full simulated refund." reasonLabel="Reason" reasonRequired confirm="Suspend account" url={`/api/admin/users/${u.id}`} method="PATCH" body={{ status: "suspended" }} success="Account suspended" />
            : <ActionDialog key="x" trigger="Reactivate" title={`Reactivate ${u.full_name}?`} description="They can log in and use ParkShare again." confirm="Reactivate" url={`/api/admin/users/${u.id}`} method="PATCH" body={{ status: "active" }} success="Account reactivated" />,
        ],
      }))} /></>
  );
}
