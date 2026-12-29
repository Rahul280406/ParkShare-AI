"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CircleCheck, Flag } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { api, ApiError, messageOf } from "@/lib/client";
import { REPORT_CATEGORIES } from "@/lib/constants";
import { reportSchema } from "@/lib/validation";
import type { z } from "zod";

type Values = z.input<typeof reportSchema>;

/** Contact form, complaint form and "report this listing" all create a report for the administrators. */
export function ReportForm({ signedIn, category = "support", spaceId, bookingId, fixedCategory, onDone }: {
  signedIn: boolean; category?: Values["category"]; spaceId?: string; bookingId?: string; fixedCategory?: boolean; onDone?: () => void;
}) {
  const router = useRouter();
  const [sent, setSent] = useState(false);
  const form = useForm<Values, unknown, z.output<typeof reportSchema>>({
    resolver: zodResolver(reportSchema),
    defaultValues: { category, space_id: spaceId, booking_id: bookingId, contact_name: "", contact_email: "", subject: "", details: "" },
  });
  const { errors, isSubmitting } = form.formState;
  const submit = form.handleSubmit(async (v) => {
    try {
      await api("/api/reports", { body: v });
      if (onDone) { toast.success("Report sent. An administrator will look at it."); onDone(); } else setSent(true);
      form.reset(); router.refresh();
    } catch (e) {
      if (e instanceof ApiError) for (const [k, m] of Object.entries(e.fields)) form.setError(k as keyof Values, { message: m });
      toast.error(messageOf(e));
    }
  });
  if (sent) return <div role="status" className="py-6 text-center"><CircleCheck className="mx-auto size-9 text-leaf" aria-hidden /><p className="mt-3 text-lg font-semibold">Message sent</p><p className="mt-1 text-soft">It is now in the administrators&apos; queue.</p><Button variant="outline" size="sm" className="mt-4" onClick={() => setSent(false)}>Send another</Button></div>;
  return (
    <form onSubmit={submit} noValidate className="space-y-4.5">
      {!fixedCategory && <Field label="What is it about?"><Select {...form.register("category")}>{Object.entries(REPORT_CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>}
      {!signedIn && <div className="grid gap-4.5 sm:grid-cols-2"><Field label="Name" optional error={errors.contact_name?.message}><Input autoComplete="name" {...form.register("contact_name")} /></Field><Field label="Email" error={errors.contact_email?.message}><Input type="email" autoComplete="email" {...form.register("contact_email")} /></Field></div>}
      <Field label="Subject" error={errors.subject?.message}><Input {...form.register("subject")} /></Field>
      <Field label="Message" error={errors.details?.message}><Textarea rows={5} {...form.register("details")} /></Field>
      <Button type="submit" loading={isSubmitting}>{fixedCategory ? "Send report" : "Send message"}</Button>
    </form>
  );
}
export function ReportDialog({ signedIn, spaceId, bookingId, label = "Report this listing", category = "listing" }: { signedIn: boolean; spaceId?: string; bookingId?: string; label?: string; category?: Values["category"] }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button variant="ghost" size="sm" className="text-soft"><Flag className="size-4" aria-hidden />{label}</Button></DialogTrigger>
      <DialogContent title={label} description="Tell us what is wrong. An administrator reviews every report."><ReportForm signedIn={signedIn} category={category} spaceId={spaceId} bookingId={bookingId} fixedCategory onDone={() => setOpen(false)} /></DialogContent>
    </Dialog>
  );
}
