"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Heart } from "lucide-react";
import { toast } from "sonner";
import { api, messageOf } from "@/lib/client";
import { cn } from "@/lib/format";
import { Button } from "./ui/button";

export function SaveButton({ id, saved: initial, canSave, withLabel, refresh, className }: { id: string; saved: boolean; canSave: boolean; withLabel?: boolean; refresh?: boolean; className?: string }) {
  const router = useRouter();
  const [saved, setSaved] = useState(initial);
  if (!canSave) return null;
  async function toggle() {
    const next = !saved;
    setSaved(next); // show the change at once, undo it if saving fails
    try {
      await api(`/api/saved/${id}`, { method: next ? "PUT" : "DELETE" });
      toast.success(next ? "Saved to your list" : "Removed from saved parking");
      if (refresh) router.refresh();
    } catch (e) { setSaved(!next); toast.error(messageOf(e)); }
  }
  return (
    <Button variant="outline" size={withLabel ? "md" : "icon"} aria-pressed={saved} aria-label={withLabel ? undefined : saved ? "Remove from saved parking" : "Save this parking space"} onClick={toggle} className={className}>
      <Heart className={cn("size-4.5", saved ? "fill-danger text-danger" : "text-soft")} aria-hidden />{withLabel && (saved ? "Saved" : "Save")}
    </Button>
  );
}
