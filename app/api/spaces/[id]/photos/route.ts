import { z } from "zod";
import { route } from "@/lib/api";
import { asUser } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { MAX_PHOTOS } from "@/lib/constants";
import { assertOwner } from "@/lib/services/spaces";
import { removePhoto, savePhoto } from "@/lib/storage";
import { uuid } from "@/lib/validation";

export const POST = route({ access: ["owner"], limit: { key: "photo", max: 60, seconds: 3600 } }, async ({ user, params, request }) => {
  const file = (await request.formData().catch(() => null))?.get("photo");
  if (!(file instanceof File)) throw new AppError(400, "INVALID", "Choose a photo to upload.");
  const count = await asUser(user.id, async (q) => {
    await assertOwner(q, user.id, params.id);
    return (await q.query<{ n: number }>("select count(*) as n from parking_photos where space_id = $1", [params.id]))[0].n;
  });
  if (count >= MAX_PHOTOS) throw new AppError(400, "TOO_MANY", `A listing can have at most ${MAX_PHOTOS} photos.`);
  const path = await savePhoto(user.id, file);
  try {
    const [photo] = await asUser(user.id, (q) => q.query("insert into parking_photos (space_id, path, position) values ($1, $2, $3) returning id, path", [params.id, path, count]));
    return Response.json({ photo }, { status: 201 });
  } catch (error) { await removePhoto(path); throw error; }
});

export const DELETE = route({ access: ["owner"], body: z.object({ photo_id: uuid }) }, async ({ user, params, body }) => {
  const [photo] = await asUser(user.id, (q) => q.query<{ path: string }>(
    "delete from parking_photos where id = $1 and space_id = $2 returning path", [body.photo_id, params.id]));
  if (!photo) throw new AppError(404, "NOT_FOUND", "Photo not found.");
  await removePhoto(photo.path);
});
