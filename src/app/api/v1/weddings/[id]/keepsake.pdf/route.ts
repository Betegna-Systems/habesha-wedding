import { cookies } from "next/headers";
import { rateLimit } from "@/lib/rate-limit";
import { getSessionUser } from "@/modules/identity/service";
import { SESSION_COOKIE } from "@/modules/identity/session";
import { listMessages } from "@/modules/message/service";
import { renderKeepsakePdf } from "@/modules/message/render";
import { WeddingNotFoundError, getWeddingForActor } from "@/modules/wedding/service";

/** All approved cards and wishes (public and private) as one PDF keepsake. Members only. */
export async function GET(_: Request, { params }: RouteContext<"/api/v1/weddings/[id]/keepsake.pdf">) {
  const user = await getSessionUser((await cookies()).get(SESSION_COOKIE)?.value);
  if (!user) return new Response("Unauthorized", { status: 401 });
  if (!(await rateLimit(`keepsake:${user.id}`, 10, 3600))) return new Response("Too many requests", { status: 429 });
  const { id } = await params;
  try {
    const w = await getWeddingForActor(user, id);
    const msgs = (await listMessages(user, id)).filter((m) => m.status === "approved").slice(0, 300).reverse();
    if (msgs.length === 0) return new Response("No approved messages yet", { status: 404 });
    const pdf = await renderKeepsakePdf(msgs, `${w.config.brideName} & ${w.config.groomName}`, user);
    return new Response(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="wishes-${w.slug}.pdf"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (e) {
    if (e instanceof WeddingNotFoundError) return new Response("Not found", { status: 404 });
    throw e;
  }
}
