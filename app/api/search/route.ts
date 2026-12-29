import { route } from "@/lib/api";
import { searchSpaces } from "@/lib/services/spaces";
import { searchSchema } from "@/lib/validation";

/** Finds, filters, ranks and explains parking spaces. POST because the filter is a structured body. */
export const POST = route({ access: "public", body: searchSchema, limit: { key: "search", max: 120, seconds: 60 } },
  ({ user, body }) => searchSpaces(user?.id ?? null, body));
