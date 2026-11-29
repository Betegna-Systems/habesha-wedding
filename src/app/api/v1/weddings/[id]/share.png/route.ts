import { cookies } from "next/headers";
import { isLocale } from "@/lib/i18n";
import { getSessionUser } from "@/modules/identity/service";
import { SESSION_COOKIE } from "@/modules/identity/session";
import { WeddingNotFoundError, getWeddingForActor } from "@/modules/wedding/service";
import { renderShareImage } from "@/modules/print/render";

/** 1080×1350 invitation image for social apps. Members only. */
export async function GET(request: Request, { params }: RouteContext<"/api/v1/weddings/[id]/share.png">) {
  const user = await getSessionUser((await cookies()).get(SESSION_COOKIE)?.value);
  if (!user) return new Response("Unauthorized", { status: 401 });
  const { id } = await params;
  try {
    const w = await getWeddingForActor(user, id, "viewer");
    const lang = new URL(request.url).searchParams.get("lang");
    const locale = isLocale(lang) ? lang : isLocale(w.defaultLocale) ? w.defaultLocale : "en";
    const img = await renderShareImage({ config: w.config, locale, url: "", viewer: user });
    const body = new Uint8Array(await img.arrayBuffer());
    return new Response(body, {
      headers: {
        "Content-Type": "image/png",
        "Content-Disposition": `attachment; filename="invitation-${w.slug}.png"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (e) {
    if (e instanceof WeddingNotFoundError) return new Response("Not found", { status: 404 });
    throw e;
  }
}
