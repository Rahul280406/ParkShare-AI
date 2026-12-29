"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { FlaskConical } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/display";
import { Field, Input } from "@/components/ui/form";
import { api, ApiError, messageOf } from "@/lib/client";
import { rupees } from "@/lib/format";

export function Checkout({ booking, total, manual }: { booking: { space_id: string; date: string; start: string; end: string; vehicle: string }; total: number; manual: boolean }) {
  const router = useRouter();
  const [plate, setPlate] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ text: string; plate?: string; taken?: boolean } | null>(null);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!agreed) { setError({ text: "Tick the box to confirm you understand this is a simulated payment." }); return; }
    setBusy(true); setError(null);
    try {
      const { id } = await api<{ id: string }>("/api/bookings", { body: { ...booking, vehicle_number: plate, expected_total: total } });
      router.replace(`/driver/bookings/${id}?new=1`);
    } catch (err) {
      const e = err as ApiError;
      setError({ text: messageOf(err), plate: e.fields?.vehicle_number, taken: ["SLOT_TAKEN", "UNAVAILABLE", "PRICE_CHANGED"].includes(e.code) });
      setBusy(false);
      if (e.code === "PRICE_CHANGED") router.refresh();
    }
  }
  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <Card className="p-5 sm:p-6"><h2 className="mb-4 text-lg font-semibold">Your vehicle</h2><Field label="Number plate" hint="The owner uses it to recognise your vehicle." error={error?.plate}><Input value={plate} onChange={(e) => setPlate(e.target.value.toUpperCase())} placeholder="KA 01 AB 1234" autoComplete="off" maxLength={15} /></Field></Card>
      <Card className="p-5 sm:p-6">
        <h2 className="text-lg font-semibold">Payment</h2>
        <div className="mt-3 flex gap-3 rounded-xl bg-[#fbf0d9] p-4 text-[15px] text-[#6d4704]"><FlaskConical className="mt-0.5 size-5 shrink-0" aria-hidden /><p><span className="font-semibold">Demonstration checkout.</span> No money moves and no card or UPI details are collected. The booking itself is real inside ParkShare.</p></div>
        <label className="mt-4 flex cursor-pointer items-start gap-3 text-[15px]"><input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-1 size-4.5 accent-forest" /><span>I understand that this payment of {rupees(total)} is simulated, and I accept the cancellation policy.</span></label>
      </Card>
      {error && !error.plate && <div role="alert" className="rounded-xl bg-[#f9e6e3] px-4 py-3 text-[15px] text-danger">{error.text}{error.taken && <button type="button" onClick={() => router.back()} className="ml-1 font-medium underline">Choose another time</button>}</div>}
      <Button type="submit" size="lg" className="w-full" loading={busy}>{manual ? "Send booking request" : "Confirm booking"}</Button>
    </form>
  );
}
