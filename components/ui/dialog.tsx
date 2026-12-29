"use client";
import { Dialog as D } from "radix-ui";
import { X } from "lucide-react";
import { cn } from "@/lib/format";

export const Dialog = D.Root;
export const DialogTrigger = D.Trigger;
export const DialogClose = D.Close;

export function DialogContent({ title, description, children, className }: { title: string; description?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <D.Portal>
      <D.Overlay className="fixed inset-0 z-50 animate-[fade-in_.15s] bg-ink/45" />
      <D.Content className={cn("fixed top-1/2 left-1/2 z-50 max-h-[88dvh] w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 animate-[dialog-in_.18s_ease-out] overflow-y-auto rounded-2xl bg-surface p-6 shadow-float", className)}
        {...(description ? {} : { "aria-describedby": undefined })}>
        <D.Title className="pr-8 text-lg font-semibold">{title}</D.Title>
        {description && <D.Description className="mt-1.5 text-[15px] text-soft">{description}</D.Description>}
        <div className="mt-5">{children}</div>
        <D.Close className="absolute top-4 right-4 grid size-9 place-items-center rounded-lg text-soft hover:bg-mint" aria-label="Close"><X className="size-4.5" /></D.Close>
      </D.Content>
    </D.Portal>
  );
}
