import { route } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { geocode } from "@/lib/geocode";

export const GET = route({ access: "public", limit: { key: "geocode", max: 20, seconds: 60 } }, async ({ request }) => {
  const q = new URL(request.url).searchParams.get("q")?.trim() ?? "";
  if (q.length < 3 || q.length > 120) throw new AppError(400, "INVALID", "Type at least 3 characters.");
  return { places: await geocode(q) };
});
