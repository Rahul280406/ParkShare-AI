import "server-only";
import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { env } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { supabaseServer } from "@/lib/auth/supabase";

const MAX_BYTES = 5 * 1024 * 1024;
const UPLOADS = () => path.resolve(/* turbopackIgnore: true */ process.cwd(), env.dataDir, "uploads");
const VALID_PATH = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.webp$/;

/**
 * Checks and stores one photo. The file is decoded and written again as WebP:
 * a file that is not really an image fails, and hidden data such as the GPS
 * position a phone adds to photos is removed.
 */
export async function savePhoto(ownerId: string, file: File): Promise<string> {
  if (file.size === 0) throw new AppError(400, "INVALID", "The file is empty.");
  if (file.size > MAX_BYTES) throw new AppError(413, "TOO_LARGE", "Photos can be at most 5 MB.");
  let image: Buffer;
  try {
    const input = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 40_000_000 });
    const { format } = await input.metadata();
    if (!["jpeg", "png", "webp"].includes(format ?? "")) throw new Error("format");
    image = await input.rotate().resize(1600, 1200, { fit: "inside", withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
  } catch {
    throw new AppError(400, "INVALID", "Upload a JPEG, PNG or WebP photo.");
  }
  const name = `${ownerId}/${randomUUID()}.webp`;
  if (env.supabase) {
    const { error } = await (await supabaseServer()).storage.from("parking-photos").upload(name, image, { contentType: "image/webp" });
    if (error) throw new AppError(502, "UPLOAD_FAILED", "The photo could not be stored. Please try again.");
  } else {
    await fs.mkdir(path.join(UPLOADS(), ownerId), { recursive: true });
    await fs.writeFile(path.join(UPLOADS(), name), image);
  }
  return name;
}

export async function removePhoto(name: string) {
  if (!VALID_PATH.test(name)) return;
  if (env.supabase) await (await supabaseServer()).storage.from("parking-photos").remove([name]);
  else await fs.rm(path.join(UPLOADS(), name), { force: true });
}

export async function readPhoto(name: string): Promise<Buffer | null> {
  if (env.supabase || !VALID_PATH.test(name)) return null; // also blocks "../" paths
  return fs.readFile(path.join(UPLOADS(), name)).catch(() => null);
}
