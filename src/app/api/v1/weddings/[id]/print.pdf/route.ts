import { cookies } from "next/headers";
import { isLocale } from "@/lib/i18n";
import { rateLimit } from "@/lib/rate-limit";
import { getSessionUser } from "@/modules/identity/service";
import { SESSION_COOKIE } from "@/modules/identity/session";
import { WeddingNotFoundError, getWeddingForActor } from "@/modules/wedding/service";
import { listGuests } from "@/modules/guest/service";
import { renderPrintPdf } from "@/modules/print/render";

const MAX_CARDS = 200;

/**
 * GET ?lang=en|am                → one general card, QR to the wedding page
 * GET ?guest=<id>                → one personal card, QR to that guest's link
 * GET ?guests=all                → one personal card per guest (max 200)
 */
export async function GET(request: Request, { params }: RouteContext<"/api/v1/weddings/[id]/print.pdf">) {
  const user = await getSessionUser((await cookies()).get(SESSION_COOKIE)?.value);
  if (!user) return new Response("Unauthorized", { status: 401 });
  if (!(await rateLimit(`print:${user.id}`, 30, 3600))) return new Response("Too many requests", { status: 429 });
  const { id } = await params;
  const q = new URL(request.url).searchParams;
  try {
    const w = await getWeddingForActor(user, id, "viewer");
    const lang = q.get("lang");
    const locale = isLocale(lang) ? lang : isLocale(w.defaultLocale) ? w.defaultLocale : "en";
    const base = process.env.APP_URL ?? "http://localhost:3000";
    let cards = [{ config: w.config, locale, url: `${base}/w/${w.slug}`, viewer: user }] as Parameters<typeof renderPrintPdf>[0];
    const one = q.get("guest");
    if (one || q.get("guests") === "all") {
      const guests = (await listGuests(user, id)).filter((g) => g.token && (!one || g.id === one));
      if (guests.length === 0) return new Response("Not found", { status: 404 });
      if (guests.length > MAX_CARDS) return new Response("Too many cards; print in batches", { status: 413 });
      cards = guests.map((g) => ({ config: w.config, locale, url: `${base}/i/${g.token}`, guestName: g.name, viewer: user }));
    }
    const pdf = await renderPrintPdf(cards);
    return new Response(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="invitation-${w.slug}${one ? "-guest" : q.get("guests") ? "-all" : ""}.pdf"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (e) {
    if (e instanceof WeddingNotFoundError) return new Response("Not found", { status: 404 });
    throw e;
  }
}
