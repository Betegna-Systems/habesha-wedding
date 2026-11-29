import { cookies } from "next/headers";
import { getSessionUser } from "@/modules/identity/service";
import { SESSION_COOKIE } from "@/modules/identity/session";
import { getMessageForActor } from "@/modules/message/service";
import { renderCardPng } from "@/modules/message/render";
import { WeddingNotFoundError, getWeddingForActor } from "@/modules/wedding/service";

/** Download one card as a PNG. Members of the wedding only. */
export async function GET(_: Request, { params }: RouteContext<"/api/v1/messages/[id]/card.png">) {
  const user = await getSessionUser((await cookies()).get(SESSION_COOKIE)?.value);
  if (!user) return new Response("Unauthorized", { status: 401 });
  const { id } = await params;
  try {
    const m = await getMessageForActor(user, id);
    const w = await getWeddingForActor(user, m.weddingId);
    const img = await renderCardPng(m, `${w.config.brideName} & ${w.config.groomName}`, user);
    return new Response(new Uint8Array(await img.arrayBuffer()), {
      headers: {
        "Content-Type": "image/png",
        "Content-Disposition": `attachment; filename="card-${m.senderName.replace(/[^\p{L}\p{N}]+/gu, "-").slice(0, 40) || "guest"}.png"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (e) {
    if (e instanceof WeddingNotFoundError) return new Response("Not found", { status: 404 });
    throw e;
  }
}
