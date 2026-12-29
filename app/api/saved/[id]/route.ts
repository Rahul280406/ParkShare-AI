import { route } from "@/lib/api";
import { setSaved } from "@/lib/services/spaces";

export const PUT = route({ access: ["driver"] }, ({ user, params }) => setSaved(user.id, params.id, true));
export const DELETE = route({ access: ["driver"] }, ({ user, params }) => setSaved(user.id, params.id, false));
