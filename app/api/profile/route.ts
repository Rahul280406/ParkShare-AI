import { route } from "@/lib/api";
import { updateProfile } from "@/lib/services/members";
import { profileSchema } from "@/lib/validation";

export const GET = route({ access: "member" }, async ({ user }) => user);
export const PATCH = route({ access: "member", body: profileSchema }, ({ user, body }) => updateProfile(user.id, body));
