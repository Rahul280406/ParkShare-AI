import { readPhoto } from "@/lib/storage";

/** Serves photos in local mode. With Supabase they come from Supabase Storage. */
export async function GET(_: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const file = await readPhoto((await params).path.join("/"));
  if (!file) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(file), {
    headers: { "Content-Type": "image/webp", "X-Content-Type-Options": "nosniff", "Cache-Control": "public, max-age=31536000, immutable" },
  });
}
