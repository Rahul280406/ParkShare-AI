"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ActionDialog } from "@/components/action-dialog";
import { SpaceImage } from "@/components/space-art";
import { Button } from "@/components/ui/button";
import { Badge, Card, DemoBadge, Rating } from "@/components/ui/display";
import { Switch } from "@/components/ui/form";
import { api, messageOf } from "@/lib/client";
import { WEEKDAYS } from "@/lib/constants";
import { plural, rupees } from "@/lib/format";
import { clock12 } from "@/lib/time";
import type { OwnerSpace } from "@/lib/services/spaces";

export function SpaceRow({ s }: { s: OwnerSpace }) {
  const router = useRouter();
  const [active, setActive] = useState(s.status === "active");
  const [busy, setBusy] = useState(false);
  async function toggle(on: boolean) {
    setActive(on); setBusy(true);
    try { await api(`/api/spaces/${s.id}/status`, { method: "PATCH", body: { status: on ? "active" : "inactive" } }); toast.success(on ? "Your space is visible again" : "Hidden from search. Existing bookings stay."); router.refresh(); }
    catch (e) { setActive(!on); toast.error(messageOf(e)); } finally { setBusy(false); }
  }
  const same = new Set(s.availability.map((a) => a.start_time + a.end_time)).size === 1;
  const hours = !s.availability.length ? "No opening hours set" : `${s.availability.length === 7 ? "Every day" : s.availability.map((a) => WEEKDAYS[a.weekday].slice(0, 3)).join(", ")}${same ? `, ${clock12(s.availability[0].start_time)} to ${clock12(s.availability[0].end_time)}` : ", hours vary"}`;
  return (
    <Card className="grid overflow-hidden sm:grid-cols-[200px_1fr]">
      <SpaceImage photo={s.photo} type={s.parking_type} covered={s.is_covered} title={s.title} className="min-h-36" />
      <div className="p-4.5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><div className="flex flex-wrap items-center gap-2"><h2 className="text-lg font-semibold"><Link href={`/spaces/${s.id}`} className="rounded hover:underline">{s.title}</Link></h2>{s.is_demo && <DemoBadge />}{s.status === "suspended" && <Badge tone="red">Suspended</Badge>}</div>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-[15px] text-soft">{s.area}<Rating avg={s.rating_avg} count={s.rating_count} /></p></div>
          <p className="nums text-right"><span className="text-lg font-semibold">{rupees(s.price_hourly)}</span><span className="text-sm text-soft"> / hour<br />{rupees(s.price_daily)} / day</span></p>
        </div>
        <p className="mt-2 text-[15px]">{hours}</p>
        <p className="text-sm text-soft">{s.manual_approval ? "You approve each request" : "Confirms automatically"}. {plural(s.upcoming, "upcoming booking")}.</p>
        {s.status === "suspended" && <p className="mt-2 rounded-lg bg-[#f9e6e3] px-3 py-2 text-sm text-danger">An administrator suspended this listing{s.status_reason ? `: ${s.status_reason}` : ""}. Contact support to discuss it.</p>}
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4">
          <Button asChild variant="outline" size="sm"><Link href={`/owner/spaces/${s.id}`}><Pencil className="size-4" aria-hidden />Edit</Link></Button>
          <ActionDialog variant="ghost" trigger={<><Trash2 className="size-4" aria-hidden />Delete</>} danger title="Delete this space?" confirm="Delete space" url={`/api/spaces/${s.id}`} method="DELETE" success="Space deleted" description={s.upcoming ? `It has ${plural(s.upcoming, "upcoming booking")}, so it cannot be deleted yet. Hide it, or finish those first.` : "It disappears from ParkShare. Past bookings and reviews stay on record."} />
          {s.status !== "suspended" && <div className="ml-auto"><Switch label={active ? "Visible" : "Hidden"} checked={active} disabled={busy} onChange={toggle} /></div>}
        </div>
      </div>
    </Card>
  );
}
