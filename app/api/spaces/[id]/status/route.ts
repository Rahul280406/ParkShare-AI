import { z } from "zod";
import { route } from "@/lib/api";
import { setSpaceStatus } from "@/lib/services/spaces";

export const PATCH = route({ access: ["owner"], body: z.object({ status: z.enum(["active", "inactive"]) }) },
  ({ user, params, body }) => setSpaceStatus(user.id, params.id, body.status));
