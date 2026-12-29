import { route } from "@/lib/api";
import { listNotifications, markNotificationsRead } from "@/lib/services/members";

export const GET = route({ access: "member" }, async ({ user }) => ({ notifications: await listNotifications(user.id) }));
/** Marks everything as read. */
export const PATCH = route({ access: "member" }, async ({ user }) => { await markNotificationsRead(user.id); });
