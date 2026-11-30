import { Suspense } from "react";
import Link from "next/link";
import { locale as rootLocale } from "next/root-params";
import { formatWeddingDate, localToInstant } from "@/lib/dates";
import { getTranslator, isLocale, type Locale } from "@/lib/i18n";
import { requireUser } from "@/modules/identity";
import { listWeddingsForUser } from "@/modules/wedding/service";
import { pendingCounts } from "@/modules/message/service";
import { weddingConfigSchema } from "@/modules/template/config";
import { LinkButton } from "@/components/ui/button";
import { TemplatePreview } from "@/components/template-preview";
import { isTemplateKey } from "@/templates/registry";
import { getMyVendor, listQuotesForVendor } from "@/modules/vendor/service";

export const metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const l = await rootLocale();
  const locale = isLocale(l) ? l : "en";
  return (
    <div className="mx-auto max-w-6xl px-5 py-10 sm:py-14">
      <Suspense fallback={<div className="h-64 animate-pulse rounded-[var(--radius-card)] bg-white" />}>
        <Weddings locale={locale} />
      </Suspense>
      <Suspense fallback={null}>
        <BusinessStrip locale={locale} />
      </Suspense>
    </div>
  );
}

async function Weddings({ locale }: { locale: Locale }) {
  const t = getTranslator(locale);
  const user = await requireUser(locale);
  const weddings = await listWeddingsForUser(user);
  const pending = await pendingCounts(weddings.map((w) => w.id));

  if (weddings.length === 0) {
    return (
      <section className="mx-auto max-w-xl rounded-[var(--radius-card)] border border-line bg-white px-8 py-14 text-center shadow-sm">
        <svg viewBox="0 0 64 64" className="mx-auto h-14 w-14" aria-hidden>
          <path d="M32 4 L60 32 L32 60 L4 32 Z" fill="none" stroke="#C6A46A" strokeWidth="2" />
          <path d="M32 18 L46 32 L32 46 L18 32 Z" fill="#641C35" />
          <path d="M32 25v14M25 32h14" stroke="#FAF7F2" strokeWidth="2.5" />
        </svg>
        <h1 className="mt-6 font-display text-3xl">{t("dashboard.welcomeTitle", { name: user.fullName.split(" ")[0] })}</h1>
        <p className="mt-3 text-muted">{t("dashboard.welcomeBody")}</p>
        <LinkButton href={`/${locale}/dashboard/weddings/new`} size="lg" className="mt-8">
          {t("dashboard.createFirst")}
        </LinkButton>
      </section>
    );
  }

  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-display text-3xl">{t("dashboard.title")}</h1>
        <LinkButton href={`/${locale}/dashboard/weddings/new`} variant="secondary" size="sm">
          + {t("dashboard.createAnother")}
        </LinkButton>
      </div>
      <ul className="mt-8 grid gap-6 md:grid-cols-2">
        {weddings.map((w) => {
          const config = weddingConfigSchema.parse(w.config);
          const date = formatWeddingDate(localToInstant(config.date, config.time), locale, config.calendar)[0];
          return (
            <li key={w.id} className="flex overflow-hidden rounded-[var(--radius-card)] border border-line bg-white shadow-sm">
              <div className="hidden shrink-0 border-r border-line bg-beige/50 p-3 sm:block">
                {isTemplateKey(w.templateKey) ? <TemplatePreview templateKey={w.templateKey} locale={locale} config={config} scale={0.3} height={600} /> : null}
              </div>
              <div className="flex flex-1 flex-col p-6">
                <span
                  className={`w-fit rounded-full px-2.5 py-0.5 text-xs font-medium ${
                    w.status === "published" ? "bg-success/10 text-success" : "bg-ink/5 text-muted"
                  }`}
                >
                  {w.status === "published" ? t("dashboard.statusPublished") : t("dashboard.statusDraft")}
                </span>
                <h2 className="mt-3 font-display text-2xl">
                  {config.brideName} &amp; {config.groomName}
                </h2>
                <p className="mt-1 text-sm text-muted">{date}</p>
                <p className="mt-3 text-sm">
                  {t("dashboard.responses", { count: w.responses })} · {t("dashboard.attending", { count: w.attending })}
                </p>
                <div className="mt-auto flex flex-wrap gap-2 pt-5">
                  <LinkButton href={`/${locale}/dashboard/weddings/${w.id}`} size="sm">
                    {t("dashboard.edit")}
                  </LinkButton>
                  <LinkButton href={`/${locale}/dashboard/weddings/${w.id}/guests`} size="sm" variant="secondary">
                    {t("dashboard.guests")}
                  </LinkButton>
                  <LinkButton href={`/${locale}/dashboard/weddings/${w.id}/messages`} size="sm" variant="secondary">
                    {t("inbox.tab")}
                    {pending[w.id] ? <span className="rounded-full bg-burgundy px-1.5 text-[11px] text-white">{pending[w.id]}</span> : null}
                  </LinkButton>
                  <LinkButton href={`/${locale}/dashboard/weddings/${w.id}/rsvps`} size="sm" variant="secondary">
                    {t("dashboard.rsvps")}
                  </LinkButton>
                  {w.status === "published" ? (
                    <Link href={`/w/${w.slug}`} className="inline-flex h-9 items-center px-2 text-sm text-burgundy underline-offset-4 hover:underline" target="_blank">
                      {t("dashboard.view")} ↗
                    </Link>
                  ) : null}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}

/** Entry point to the vendor side; also the only way to reach it from the phone header. */
async function BusinessStrip({ locale }: { locale: Locale }) {
  const t = getTranslator(locale);
  const user = await requireUser(locale);
  const mine = await getMyVendor(user);
  const newRequests = mine ? (await listQuotesForVendor(user)).filter((q) => q.status === "new").length : 0;
  return (
    <aside className="mt-12 flex flex-col gap-3 rounded-[var(--radius-card)] border border-line bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
      {mine ? (
        <p className="text-[15px]">
          <span className="text-muted">{t("vendors.navBusiness")}:</span> <span className="font-medium">{mine.vendor.name}</span>
          <span className="text-muted"> · {t(`vendors.status.${mine.vendor.status}`)}</span>
          {newRequests > 0 ? (
            <span className="ml-2 rounded-full bg-burgundy px-2 py-0.5 text-xs font-medium text-white">
              {newRequests} {t("vendors.reqStatus.new")}
            </span>
          ) : null}
        </p>
      ) : (
        <div>
          <p className="font-medium">{t("vendors.vendorCta")}</p>
          <p className="text-sm text-muted">{t("vendors.vendorCtaBody")}</p>
        </div>
      )}
      <LinkButton href={`/${locale}/dashboard/business${mine && newRequests ? "/requests" : ""}`} variant="secondary" size="sm" className="shrink-0">
        {mine ? t("vendors.navBusiness") : t("vendors.listBusiness")}
      </LinkButton>
    </aside>
  );
}
