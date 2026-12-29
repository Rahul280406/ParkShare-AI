"use client";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/display";
import { Chips, Field, Input, Select } from "@/components/ui/form";
import { api, messageOf } from "@/lib/client";
import { OWNER_TYPES, PREFERENCES, VEHICLES, type Preference } from "@/lib/constants";
import type { Profile } from "@/lib/types";
import { profileSchema } from "@/lib/validation";

type Values = z.input<typeof profileSchema>;
export function ProfileForm({ profile: p }: { profile: Profile }) {
  const router = useRouter();
  const driver = p.role === "driver";
  const form = useForm<Values, unknown, z.output<typeof profileSchema>>({
    resolver: zodResolver(profileSchema),
    defaultValues: { full_name: p.full_name, phone: p.phone ?? "", ...(driver ? { pref_profile: p.pref_profile, pref_vehicle: p.pref_vehicle, pref_max_price: p.pref_max_price } : { owner_type: p.owner_type }) },
  });
  const { errors, isSubmitting, isDirty } = form.formState;
  const pref = useWatch({ control: form.control, name: "pref_profile" });
  const submit = form.handleSubmit(async (v) => {
    try { await api("/api/profile", { method: "PATCH", body: v }); toast.success("Profile saved"); form.reset(form.getValues()); router.refresh(); } catch (e) { toast.error(messageOf(e)); }
  });
  return (
    <form onSubmit={submit} noValidate className="max-w-2xl space-y-5">
      <Card className="space-y-4.5 p-5 sm:p-6"><h2 className="text-lg font-semibold">About you</h2>
        <Field label="Full name" hint="Others see your first name and last initial." error={errors.full_name?.message}><Input autoComplete="name" {...form.register("full_name")} /></Field>
        <Field label="Email" hint="Used to log in. Never shown to other members."><Input value={p.email} disabled /></Field>
        <Field label="Phone" optional hint="Only administrators can see it." error={errors.phone?.message}><Input type="tel" autoComplete="tel" {...form.register("phone")} /></Field>
        {!driver && <Field label="You share parking as"><Select {...form.register("owner_type")}>{Object.entries(OWNER_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>}
      </Card>
      {driver && <Card className="space-y-5 p-5 sm:p-6"><div><h2 className="text-lg font-semibold">Search preferences</h2><p className="text-[15px] text-soft">Every new search starts with these. You can still change them each time.</p></div>
        <Chips single label="What matters most?" options={Object.fromEntries(Object.entries(PREFERENCES).map(([k, v]) => [k, v.label])) as Record<Preference, string>} value={[pref ?? "best"]} onChange={([v]) => form.setValue("pref_profile", v, { shouldDirty: true })} />
        <div className="grid gap-4.5 sm:grid-cols-2"><Field label="Usual vehicle"><Select {...form.register("pref_vehicle")}>{Object.entries(VEHICLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field><Field label="Maximum price per hour (₹)" optional error={errors.pref_max_price?.message}><Input type="number" inputMode="numeric" placeholder="No limit" {...form.register("pref_max_price")} /></Field></div></Card>}
      <Button type="submit" loading={isSubmitting} disabled={!isDirty}>Save changes</Button>
    </form>
  );
}
