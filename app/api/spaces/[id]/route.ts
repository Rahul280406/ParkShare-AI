import { route } from "@/lib/api";
import { asUser } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { deleteSpace, getSpace, updateSpace } from "@/lib/services/spaces";
import { removePhoto } from "@/lib/storage";
import { spaceSchema } from "@/lib/validation";

export const GET = route({ access: "public" }, async ({ user, params }) => {
  const details = await getSpace(user?.id ?? null, params.id);
  if (!details) throw new AppError(404, "NOT_FOUND", "Parking space not found.");
  return details;
});
export const PUT = route({ access: ["owner"], body: spaceSchema }, ({ user, params, body }) => updateSpace(user.id, params.id, body));
export const DELETE = route({ access: ["owner"] }, async ({ user, params }) => {
  const photos = await asUser(user.id, (q) => q.query<{ path: string }>(
    "select p.path from parking_photos p join parking_spaces s on s.id = p.space_id where s.id = $1 and s.owner_id = $2", [params.id, user.id]));
  const result = await deleteSpace(user.id, params.id);
  if (result === "deleted") for (const p of photos) await removePhoto(p.path);
  return { result };
});
