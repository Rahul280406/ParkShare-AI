"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Popover } from "radix-ui";
import { Bell, LogOut } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { api, messageOf } from "@/lib/client";
import { ago } from "@/lib/time";
import type { Notification } from "@/lib/types";

const panel = "z-50 w-[min(22rem,calc(100vw-2rem))] rounded-xl border border-line bg-surface shadow-float";

export function LogoutButton({ className, label = true }: { className?: string; label?: boolean }) {
  const router = useRouter();
  return (
    <Button variant="ghost" size={label ? "sm" : "icon"} className={className} aria-label={label ? undefined : "Log out"} onClick={async () => {
      try { await api("/api/auth/logout", { method: "POST" }); router.push("/"); router.refresh(); } catch (e) { toast.error(messageOf(e)); }
    }}><LogOut className="size-4" aria-hidden />{label && "Log out"}</Button>
  );
}

export function NotificationBell() {
  const [items, setItems] = useState<Notification[] | null>(null);
  const unread = items?.filter((n) => !n.read_at).length ?? 0;
  useEffect(() => {
    const load = () => { if (!document.hidden) api<{ notifications: Notification[] }>("/api/notifications").then((r) => setItems(r.notifications)).catch(() => {}); };
    load();
    const timer = setInterval(load, 60000);
    return () => clearInterval(timer);
  }, []);
  return (
    <Popover.Root onOpenChange={(open) => {
      if (open && unread) api("/api/notifications", { method: "PATCH" }).catch(() => {});
      if (!open) setItems((l) => l?.map((n) => ({ ...n, read_at: n.read_at ?? new Date().toISOString() })) ?? null);
    }}>
      <Popover.Trigger asChild>
        <button className="relative grid size-10 place-items-center rounded-[10px] hover:bg-mint" aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}>
          <Bell className="size-5" aria-hidden />
          {unread > 0 && <span className="nums absolute top-1 right-1 grid h-4.5 min-w-4.5 place-items-center rounded-full bg-forest px-1 text-[11px] font-semibold text-white">{unread}</span>}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="end" sideOffset={8} className={panel}>
          <p className="border-b border-line px-4 py-3 font-semibold">Notifications</p>
          <ul className="max-h-96 overflow-y-auto">
            {!items?.length && <li className="px-4 py-8 text-center text-sm text-soft">Nothing new. Booking updates appear here.</li>}
            {items?.map((n) => {
              const body = <><span className="flex justify-between gap-3"><span className="font-medium">{n.title}</span><span className="shrink-0 text-xs text-soft">{ago(n.created_at)}</span></span><span className="mt-0.5 block text-sm text-soft">{n.body}</span></>;
              const cls = `block border-b border-line px-4 py-3 text-sm last:border-0 ${n.read_at ? "" : "bg-mint/60"}`;
              return <li key={n.id}>{n.link ? <Popover.Close asChild><Link href={n.link} className={`${cls} hover:bg-mint`}>{body}</Link></Popover.Close> : <div className={cls}>{body}</div>}</li>;
            })}
          </ul>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
