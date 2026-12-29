"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/display";
import { Field, Select } from "@/components/ui/form";
import { api, messageOf } from "@/lib/client";
import type { Availability } from "@/lib/types";
import { availabilitySchema } from "@/lib/validation";
import { WeekEditor } from "./week-editor";

export function AvailabilityManager({ spaces }: { spaces: { id: string; title: string; availability: Availability[] }[] }) {
  const router = useRouter();
  const [id, setId] = useState(spaces[0].id);
  const [week, setWeek] = useState(spaces[0].availability);
  const [busy, setBusy] = useState(false);
  const saved = spaces.find((s) => s.id === id)!.availability;
  const dirty = JSON.stringify(saved) !== JSON.stringify(week);
  async function save() {
    const check = availabilitySchema.safeParse(week);
    if (!check.success) { toast.error(check.error.issues[0].message); return; }
    setBusy(true);
    try { await api(`/api/spaces/${id}/availability`, { method: "PUT", body: { availability: week } }); toast.success("Opening hours saved"); router.refresh(); } catch (e) { toast.error(messageOf(e)); } finally { setBusy(false); }
  }
  return (
    <Card className="max-w-4xl space-y-5 p-5 sm:p-6">
      <Field label="Parking space"><Select value={id} onChange={(e) => { setId(e.target.value); setWeek(spaces.find((s) => s.id === e.target.value)!.availability); }}>{spaces.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}</Select></Field>
      <WeekEditor value={week} onChange={setWeek} />
      <div className="flex flex-wrap items-center gap-3"><Button onClick={save} loading={busy} disabled={!dirty}>Save hours</Button>{dirty && <Button variant="ghost" onClick={() => setWeek(saved)}>Undo changes</Button>}<p className="text-sm text-soft">Bookings already made are not affected.</p></div>
    </Card>
  );
}
