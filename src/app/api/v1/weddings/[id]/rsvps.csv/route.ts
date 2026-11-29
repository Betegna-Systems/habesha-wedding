import { cookies } from "next/headers";
import { getTranslator, isLocale } from "@/lib/i18n";
import { getSessionUser } from "@/modules/identity/service";
import { SESSION_COOKIE } from "@/modules/identity/session";
import { WeddingNotFoundError } from "@/modules/wedding/service";
import { listRsvps, rsvpsToCsv } from "@/modules/rsvp/service";

/** CSV export of a wedding's RSVPs for its members. GET only; reads nothing from the body. */
export async function GET(request: Request, { params }: RouteContext<"/api/v1/weddings/[id]/rsvps.csv">) {
  const user = await getSessionUser((await cookies()).get(SESSION_COOKIE)?.value);
  if (!user) return new Response("Unauthorized", { status: 401 });
  const { id } = await params;
  const lang = new URL(request.url).searchParams.get("lang");
  const t = getTranslator(isLocale(lang) ? lang : "en");
  try {
    const { rows } = await listRsvps(user, id);
    const csv = rsvpsToCsv(rows, [
      t("rsvpAdmin.colName"),
      t("rsvpAdmin.colStatus"),
      t("rsvpAdmin.colCount"),
      t("rsvpAdmin.colCompanions"),
      t("rsvpAdmin.colMessage"),
      t("rsvpAdmin.colPhone"),
      t("rsvpAdmin.colDate"),
    ]);
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="rsvps-${id.slice(0, 8)}.csv"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (e) {
    if (e instanceof WeddingNotFoundError) return new Response("Not found", { status: 404 });
    throw e;
  }
}
