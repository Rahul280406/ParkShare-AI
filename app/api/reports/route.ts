import { route } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { createReport } from "@/lib/services/members";
import { reportSchema } from "@/lib/validation";

export const POST = route({ access: "public", body: reportSchema, limit: { key: "report", max: 10, seconds: 3600 } }, async ({ user, body }) => {
  if (!user && !body.contact_email) throw new AppError(400, "INVALID", "Add your email so we can reply.", { contact_email: "Add your email so we can reply." });
  await createReport(user, body);
  return Response.json({ ok: true }, { status: 201 });
});
