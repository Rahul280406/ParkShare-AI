"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Field, Textarea } from "@/components/ui/form";
import { api, messageOf } from "@/lib/client";

/**
 * A button that asks for confirmation, calls the API, then refreshes the page.
 * Used for every action that is hard to undo: cancel, delete, suspend, reject.
 */
export function ActionDialog({ trigger, variant = "outline", size = "sm", title, description, confirm, url, method = "POST", body, reasonLabel, reasonKey = "reason", reasonRequired, success, goTo, danger }: {
  trigger: React.ReactNode; variant?: React.ComponentProps<typeof Button>["variant"]; size?: "sm" | "md";
  title: string; description: React.ReactNode; confirm: string; url: string; method?: string; body?: Record<string, unknown>;
  reasonLabel?: string; reasonKey?: string; reasonRequired?: boolean; success: string; goTo?: string; danger?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");

  async function run() {
    if (reasonRequired && reason.trim().length < 5) { setError("Write a short reason, at least 5 characters."); return; }
    setBusy(true); setError("");
    try {
      await api(url, { method, body: method === "DELETE" ? undefined : { ...body, ...(reasonLabel ? { [reasonKey]: reason } : {}) } });
      toast.success(success);
      setOpen(false); setReason("");
      if (goTo) router.push(goTo);
      router.refresh();
    } catch (e) { setError(messageOf(e)); } finally { setBusy(false); }
  }
  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); setError(""); }}>
      <DialogTrigger asChild><Button variant={variant} size={size}>{trigger}</Button></DialogTrigger>
      <DialogContent title={title} description={description}>
        {reasonLabel && <Field label={reasonLabel} optional={!reasonRequired}><Textarea value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} /></Field>}
        {error && <p role="alert" className="mt-3 rounded-lg bg-[#f9e6e3] px-3 py-2 text-sm text-danger">{error}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <DialogClose asChild><Button variant="ghost">Go back</Button></DialogClose>
          <Button variant={danger ? "danger" : "primary"} loading={busy} onClick={run}>{confirm}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
