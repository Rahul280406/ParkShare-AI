import { route } from "@/lib/api";
import { createSpace, listOwnerSpaces } from "@/lib/services/spaces";
import { spaceSchema } from "@/lib/validation";

export const GET = route({ access: ["owner"] }, async ({ user }) => ({ spaces: await listOwnerSpaces(user.id) }));
export const POST = route({ access: ["owner"], body: spaceSchema, limit: { key: "create-space", max: 20, seconds: 3600 } },
  async ({ user, body }) => Response.json({ id: await createSpace(user.id, body) }, { status: 201 }));
