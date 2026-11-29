import { isSameOrigin } from "@/lib/same-origin";
import { rateLimit } from "@/lib/rate-limit";
import { clientIp } from "@/lib/request";
import { reportMessage, reportSchema } from "@/modules/message/service";

/** Flag a message on a public wishes wall. JSON: { reason }. */
export async function POST(request: Request, { params }: RouteContext<"/api/v1/messages/[id]/report">) {
  if (!isSameOrigin(request)) return Response.json({ error: "forbidden" }, { status: 403 });
  if (!(await rateLimit(`report:${await clientIp()}`, 10, 3600))) return Response.json({ error: "rateLimited" }, { status: 429 });
  const parsed = reportSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "invalid" }, { status: 400 });
  const { id } = await params;
  const ok = await reportMessage(id, parsed.data.reason);
  return ok ? Response.json({ ok: true }) : Response.json({ error: "notFound" }, { status: 404 });
}
