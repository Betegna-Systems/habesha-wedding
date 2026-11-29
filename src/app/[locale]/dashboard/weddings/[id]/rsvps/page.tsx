import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { locale as rootLocale } from "next/root-params";
import { WEDDING_TIME_ZONE } from "@/lib/dates";
import { getTranslator, isLocale, type Locale } from "@/lib/i18n";
import { requireUser } from "@/modules/identity";
import { listRsvps } from "@/modules/rsvp/service";
import { WeddingNotFoundError, getWeddingForActor } from "@/modules/wedding/service";
import { WeddingTabs } from "@/components/dashboard/wedding-tabs";

export const metadata = { title: "RSVPs" };

export default async function RsvpsPage({ params }: PageProps<"/[locale]/dashboard/weddings/[id]/rsvps">) {
  const l = await rootLocale();
  const locale = isLocale(l) ? l : "en";
  return (
    <div className="mx-auto max-w-6xl px-5 py-10">
      <Suspense fallback={<div className="h-64 animate-pulse rounded-[var(--radius-card)] bg-white" />}>
        <Rsvps locale={locale} params={params} />
      </Suspense>
    </div>
  );
}

async function Rsvps({ locale, params }: { locale: Locale; params: PageProps<"/[locale]/dashboard/weddings/[id]/rsvps">["params"] }) {
  const t = getTranslator(locale);
  const user = await requireUser(locale);
  const { id } = await params;
  let wedding, data;
  try {
    wedding = await getWeddingForActor(user, id, "viewer");
    data = await listRsvps(user, id);
  } catch (e) {
    if (e instanceof WeddingNotFoundError) notFound();
    throw e;
  }
  const { rows, summary } = data;
  const statusLabel = { attending: t("rsvp.attending"), declined: t("rsvp.declined"), maybe: t("rsvp.maybe") };
  const fmt = new Intl.DateTimeFormat(locale === "am" ? "am-ET" : "en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: WEDDING_TIME_ZONE });

  const stats: Array<[string, number]> = [
    [t("rsvpAdmin.totalResponses"), summary.responses],
    [t("rsvpAdmin.attendingPeople"), summary.attendingPeople],
    [t("rsvpAdmin.declined"), summary.declined],
    [t("rsvpAdmin.maybe"), summary.maybe],
  ];

  return (
    <>
      <Link href={`/${locale}/dashboard`} className="text-sm text-muted hover:text-ink">
        ← {t("editor.back")}
      </Link>
      <h1 className="mt-4 font-display text-3xl">
        {wedding.config.brideName} &amp; {wedding.config.groomName}
      </h1>
      <div className="mt-6">
        <WeddingTabs locale={locale} weddingId={id} current="rsvps" t={t} />
      </div>
      <div className="mt-6 flex flex-wrap items-end justify-between gap-4">
        <h2 className="text-lg font-semibold">{t("rsvpAdmin.title")}</h2>
        {rows.length ? (
          <a href={`/api/v1/weddings/${id}/rsvps.csv?lang=${locale}`} className="inline-flex h-9 items-center rounded-[var(--radius-control)] border border-ink/15 bg-white px-3 text-sm font-medium hover:border-ink/30">
            {t("rsvpAdmin.download")}
          </a>
        ) : null}
      </div>

      <dl className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-4">
        {stats.map(([label, value]) => (
          <div key={label} className="rounded-[var(--radius-card)] border border-line bg-white p-5">
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="mt-1 font-display text-3xl tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      {rows.length === 0 ? (
        <p className="mt-10 rounded-[var(--radius-card)] border border-dashed border-ink/20 bg-white px-6 py-12 text-center text-muted">{t("rsvpAdmin.empty")}</p>
      ) : (
        <div className="mt-8 overflow-x-auto rounded-[var(--radius-card)] border border-line bg-white">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-line bg-ivory/60 text-muted">
              <tr>
                {[t("rsvpAdmin.colName"), t("rsvpAdmin.colStatus"), t("rsvpAdmin.colCount"), t("rsvpAdmin.colCompanions"), t("rsvpAdmin.colMessage"), t("rsvpAdmin.colPhone"), t("rsvpAdmin.colDate")].map((h) => (
                  <th key={h} scope="col" className="px-4 py-3 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((r) => (
                <tr key={r.id} className="align-top">
                  <td className="px-4 py-3 font-medium">{r.guestName}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                        r.status === "attending" ? "bg-success/10 text-success" : r.status === "declined" ? "bg-danger/10 text-danger" : "bg-gold/20 text-gold-ink"
                      }`}
                    >
                      {statusLabel[r.status]}
                    </span>
                  </td>
                  <td className="px-4 py-3 tabular-nums">{r.attendeeCount}</td>
                  <td className="px-4 py-3">{r.companionNames}</td>
                  <td className="max-w-xs px-4 py-3 text-muted">{r.message}</td>
                  <td className="px-4 py-3 tabular-nums">{r.phone}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-muted">{fmt.format(r.updatedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
