import { Suspense } from "react";
import { redirect } from "next/navigation";
import { locale as rootLocale } from "next/root-params";
import { getTranslator, isLocale, type Locale } from "@/lib/i18n";
import { WEDDING_TIME_ZONE } from "@/lib/dates";
import { requireUser } from "@/modules/identity";
import { getMyVendor, listQuotesForVendor } from "@/modules/vendor/service";
import { BusinessTabs } from "@/components/vendors/business-tabs";
import { QuoteStatusButtons } from "@/components/vendors/listing-actions";
import { cityLabel } from "@/components/vendors/vendor-card";

export const metadata = { title: "Quote requests" };

export default async function RequestsPage() {
  const l = await rootLocale();
  const locale = isLocale(l) ? l : "en";
  return (
    <div className="mx-auto max-w-5xl px-5 py-10">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-[var(--radius-card)] bg-white" />}>
        <Requests locale={locale} />
      </Suspense>
    </div>
  );
}

async function Requests({ locale }: { locale: Locale }) {
  const t = getTranslator(locale);
  const user = await requireUser(locale);
  const mine = await getMyVendor(user);
  if (!mine) redirect(`/${locale}/dashboard/business`);
  const quotes = await listQuotesForVendor(user);
  const fmt = new Intl.DateTimeFormat(locale === "am" ? "am-ET" : "en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: WEDDING_TIME_ZONE });
  const day = new Intl.DateTimeFormat(locale === "am" ? "am-ET" : "en-GB", { weekday: "short", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

  return (
    <>
      <h1 className="font-display text-3xl">{mine.vendor.name}</h1>
      <div className="mt-6">
        <BusinessTabs locale={locale} current="requests" t={t} newRequests={quotes.filter((q) => q.status === "new").length} />
      </div>
      {quotes.length === 0 ? (
        <p className="mt-8 rounded-[var(--radius-card)] border border-dashed border-ink/20 bg-white px-6 py-12 text-center text-muted">{t("vendors.reqEmpty")}</p>
      ) : (
        <ul className="mt-8 space-y-4">
          {quotes.map((q) => (
            <li key={q.id} className="rounded-[var(--radius-card)] border border-line bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1">
                  <p className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-xl">{day.format(new Date(`${q.eventDate}T00:00:00Z`))}</span>
                    {q.status === "new" ? <span className="rounded-full bg-burgundy px-2 py-0.5 text-[11px] font-medium text-white">{t("vendors.reqStatus.new")}</span> : null}
                  </p>
                  <p className="text-[15px]">
                    {cityLabel(t, q.city)} · {t("vendors.people", { count: q.guestCount })}
                  </p>
                  <p className="text-[15px]">
                    {q.contactName} ·{" "}
                    <a href={`tel:${q.contactPhone}`} className="font-medium text-burgundy underline-offset-4 hover:underline">
                      {q.contactPhone}
                    </a>
                  </p>
                  {q.message ? <p className="mt-2 max-w-2xl whitespace-pre-line text-[15px] text-ink/85">“{q.message}”</p> : null}
                  <p className="pt-1 text-xs text-muted">{t("vendors.received", { date: fmt.format(q.createdAt) })}</p>
                </div>
                <QuoteStatusButtons quoteId={q.id} status={q.status} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
