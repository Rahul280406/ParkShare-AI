"use client";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Controller, useForm, useWatch, type FieldErrors } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ImagePlus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ParkingMap } from "@/components/map";
import { PlaceInput } from "@/components/search/place-input";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/display";
import { Chips, Field, Input, Select, Switch, Textarea } from "@/components/ui/form";
import { api, ApiError, messageOf } from "@/lib/client";
import { AMENITIES, CITY, MAX_PHOTOS, PARKING_TYPES, SECURITY, VEHICLES } from "@/lib/constants";
import { photoUrl } from "@/lib/format";
import type { Photo } from "@/lib/types";
import { spaceSchema, type SpaceForm as Values, type SpaceInput } from "@/lib/validation";
import { WeekEditor } from "./week-editor";

const EMPTY: Values = {
  title: "", description: "", address: "", area: "", city: CITY.name, lat: "" as unknown as number, lng: "" as unknown as number, access_instructions: "",
  parking_type: "apartment", vehicle_types: ["car"], is_covered: false, security_features: [], amenities: [], price_hourly: "" as unknown as number, price_daily: "" as unknown as number,
  manual_approval: false, restrictions: "", availability: [1, 2, 3, 4, 5].map((weekday) => ({ weekday, start_time: "09:00", end_time: "18:00" })),
};

/** Create and edit form for a listing. The same schema runs again on the server. */
export function SpaceForm({ id, initial, photos: savedPhotos = [] }: { id?: string; initial?: Values; photos?: Photo[] }) {
  const router = useRouter();
  const form = useForm<Values, unknown, SpaceInput>({ resolver: zodResolver(spaceSchema), defaultValues: initial ?? EMPTY });
  const { register, control, setValue, formState: { errors, isSubmitting } } = form;
  const [files, setFiles] = useState<File[]>([]);
  const [photos, setPhotos] = useState(savedPhotos);
  const [step, setStep] = useState("");
  const [lat, lng] = useWatch({ control, name: ["lat", "lng"] });
  const point = useMemo(() => (lat !== "" && lng !== "" && lat != null && lng != null && Number.isFinite(Number(lat)) && Number.isFinite(Number(lng)) && Math.abs(Number(lat)) <= 90 && Math.abs(Number(lng)) <= 180 ? { lat: Number(lat), lng: Number(lng) } : null), [lat, lng]);
  const place = (p: { lat: number; lng: number }) => { setValue("lat", p.lat, { shouldValidate: true, shouldDirty: true }); setValue("lng", p.lng, { shouldValidate: true, shouldDirty: true }); };

  const previews = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files]);
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews]);

  function addFiles(list: FileList | null) {
    const picked = Array.from(list ?? []);
    const good = picked.filter((f) => ["image/jpeg", "image/png", "image/webp"].includes(f.type) && f.size <= 5 * 1024 * 1024);
    if (good.length < picked.length) toast.error("Use JPEG, PNG or WebP photos up to 5 MB each.");
    setFiles((f) => [...f, ...good].slice(0, MAX_PHOTOS - photos.length));
  }
  async function removeSaved(p: Photo) {
    try { await api(`/api/spaces/${id}/photos`, { method: "DELETE", body: { photo_id: p.id } }); setPhotos((l) => l.filter((x) => x.id !== p.id)); toast.success("Photo removed"); } catch (e) { toast.error(messageOf(e)); }
  }

  const submit = form.handleSubmit(async (values) => {
    try {
      setStep("Saving");
      const spaceId = id ?? (await api<{ id: string }>("/api/spaces", { body: values })).id;
      if (id) await api(`/api/spaces/${id}`, { method: "PUT", body: values });
      let failed = 0;
      for (const [i, file] of files.entries()) {
        setStep(`Uploading photo ${i + 1} of ${files.length}`);
        const body = new FormData(); body.append("photo", file);
        await api(`/api/spaces/${spaceId}/photos`, { body }).catch((e) => { failed++; toast.error(`${file.name}: ${messageOf(e)}`); });
      }
      toast.success(id ? "Changes saved" : failed ? "Your space is live. Add the missing photos from Edit." : "Your space is live");
      router.push("/owner/spaces"); router.refresh();
    } catch (e) {
      setStep("");
      if (e instanceof ApiError) for (const [k, m] of Object.entries(e.fields)) form.setError(k as keyof Values, { message: m });
      toast.error(messageOf(e));
    }
  }, (e: FieldErrors<Values>) => { toast.error(`Check ${Object.keys(e).length === 1 ? "the highlighted field" : "the highlighted fields"} and save again.`); });
  const weekError = errors.availability && (errors.availability.message ?? errors.availability.root?.message ?? "Check the opening hours.");

  return (
    <form onSubmit={submit} noValidate className="max-w-4xl space-y-5">
      <Section title="The space">
        <Field label="Title" hint="For example: Covered bay near Indiranagar metro" error={errors.title?.message}><Input maxLength={90} {...register("title")} /></Field>
        <Field label="Description" hint="How to enter, how tight it is, what is nearby." error={errors.description?.message}><Textarea rows={4} {...register("description")} /></Field>
        <div className="grid gap-4.5 sm:grid-cols-2"><Field label="Parking type"><Select {...register("parking_type")}>{Object.entries(PARKING_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field></div>
        <Controller control={control} name="vehicle_types" render={({ field }) => <Chips label="Vehicles that fit" options={VEHICLES} value={field.value} onChange={field.onChange} error={errors.vehicle_types?.message} />} />
        <Controller control={control} name="is_covered" render={({ field }) => <Switch label="Covered parking" description="There is a roof over the bay." checked={field.value} onChange={field.onChange} />} />
      </Section>

      <Section title="Location" note="Drivers see an approximate pin. The address and exact pin are shared only after a confirmed booking.">
        <Field label="Full address" error={errors.address?.message}><Input autoComplete="street-address" placeholder="House or building, street, locality, PIN code" {...register("address")} /></Field>
        <div className="grid gap-4.5 sm:grid-cols-2"><Field label="Locality" hint="Shown publicly." error={errors.area?.message}><Input placeholder="Koramangala" {...register("area")} /></Field><Field label="City" error={errors.city?.message}><Input {...register("city")} /></Field></div>
        <div><Field label="Find it on the map" hint="Search a landmark, then tap the map or drag the marker to the entrance."><PlaceInput value="" onChange={place} /></Field>
          <ParkingMap className="mt-3 h-80 rounded-xl border border-line" destination={point} onPick={place} zoom={point ? 16 : 11.5} label="Tap to place your parking space" /></div>
        <div className="grid gap-4.5 sm:grid-cols-2"><Field label="Latitude" error={errors.lat?.message}><Input inputMode="decimal" {...register("lat")} /></Field><Field label="Longitude" error={errors.lng?.message}><Input inputMode="decimal" {...register("lng")} /></Field></div>
        <Field label="Entry instructions" optional hint="Private. Shown with the address after booking." error={errors.access_instructions?.message}><Textarea rows={2} {...register("access_instructions")} /></Field>
      </Section>

      <Section title="Photos" note={`Up to ${MAX_PHOTOS}. JPEG, PNG or WebP, 5 MB each. Location data inside photos is removed.`}>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {photos.map((p) => <PhotoTile key={p.id} src={photoUrl(p.path)} onRemove={() => removeSaved(p)} />)}
          {files.map((f, i) => <PhotoTile key={previews[i]} src={previews[i]} onRemove={() => setFiles((l) => l.filter((x) => x !== f))} />)}
          {photos.length + files.length < MAX_PHOTOS && <li><label className="grid aspect-[4/3] cursor-pointer place-items-center rounded-xl border border-dashed border-[#b9c9bf] bg-canvas text-sm text-soft hover:bg-mint has-focus-visible:outline-2 has-focus-visible:outline-leaf"><span className="flex flex-col items-center gap-1.5"><ImagePlus className="size-5.5" aria-hidden />Add photos</span><input type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} /></label></li>}
        </ul>
      </Section>

      <Section title="Security and facilities">
        <Controller control={control} name="security_features" render={({ field }) => <Chips label="Security" options={SECURITY} value={field.value} onChange={field.onChange} />} />
        <Controller control={control} name="amenities" render={({ field }) => <Chips label="Facilities" options={AMENITIES} value={field.value} onChange={field.onChange} />} />
        <Field label="Special restrictions" optional hint="For example: height limit 1.9 m, no parking across the gate." error={errors.restrictions?.message}><Textarea rows={2} {...register("restrictions")} /></Field>
      </Section>

      <Section title="Price and hours">
        <div className="grid gap-4.5 sm:grid-cols-2"><Field label="Price per hour (₹)" error={errors.price_hourly?.message}><Input inputMode="decimal" {...register("price_hourly")} /></Field><Field label="Price per day (₹)" hint="The most a driver pays for one day." error={errors.price_daily?.message}><Input inputMode="decimal" {...register("price_daily")} /></Field></div>
        <div><p className="mb-2 text-sm font-medium">Opening hours</p><Controller control={control} name="availability" render={({ field }) => <WeekEditor value={field.value} onChange={field.onChange} />} />{weekError && <p className="mt-2 text-sm text-danger">{weekError}</p>}</div>
        <Controller control={control} name="manual_approval" render={({ field }) => <Switch label="Approve each booking myself" description="Off: free time is confirmed at once. On: you accept or decline every request." checked={field.value} onChange={field.onChange} />} />
      </Section>
      <div className="flex flex-wrap items-center gap-3"><Button type="submit" size="lg" loading={isSubmitting}>{isSubmitting && step ? step : id ? "Save changes" : "Publish space"}</Button><Button variant="ghost" size="lg" onClick={() => router.back()}>Cancel</Button></div>
    </form>
  );
}

const Section = ({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) => (
  <Card className="p-5 sm:p-6"><h2 className="text-lg font-semibold">{title}</h2>{note && <p className="mt-0.5 text-[15px] text-soft">{note}</p>}<div className="mt-4.5 space-y-5">{children}</div></Card>
);
const PhotoTile = ({ src, onRemove }: { src: string; onRemove: () => void }) => (
  <li className="relative aspect-[4/3] overflow-hidden rounded-xl border border-line"><Image src={src} alt="" fill unoptimized sizes="200px" className="object-cover" /><button type="button" onClick={onRemove} aria-label="Remove photo" className="absolute top-1.5 right-1.5 grid size-8 place-items-center rounded-lg bg-surface/95 text-danger hover:bg-surface"><Trash2 className="size-4" /></button></li>
);
