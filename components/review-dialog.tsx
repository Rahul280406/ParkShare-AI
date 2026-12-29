"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Field, RatingInput, Textarea } from "@/components/ui/form";
import { api, messageOf } from "@/lib/client";

export function ReviewDialog({ bookingId, title }: { bookingId: string; title: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function send() {
    if (!rating) { setError("Choose a rating from 1 to 5."); return; }
    setBusy(true); setError("");
    try { await api("/api/reviews", { body: { booking_id: bookingId, rating, comment } }); toast.success("Thank you for your review"); setOpen(false); router.refresh(); }
    catch (e) { setError(messageOf(e)); } finally { setBusy(false); }
  }
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button variant="outline" size="sm">Write a review</Button></DialogTrigger>
      <DialogContent title={`How was ${title}?`}>
        <div className="space-y-4"><RatingInput value={rating} onChange={setRating} /><Field label="Comment" optional hint="Shown publicly with your first name."><Textarea maxLength={1000} value={comment} onChange={(e) => setComment(e.target.value)} /></Field>{error && <p role="alert" className="text-sm text-danger">{error}</p>}<Button className="w-full" loading={busy} onClick={send}>Post review</Button></div>
      </DialogContent>
    </Dialog>
  );
}
