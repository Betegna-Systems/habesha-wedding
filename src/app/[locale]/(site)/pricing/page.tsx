import { Suspense } from "react";
import { locale as rootLocale } from "next/root-params";
import { connection } from "next/server";
import { getTranslator, isLocale, type Locale } from "@/lib/i18n";
import { formatEtb, listPlans } from "@/modules/billing/service";
import { PlanFeatures } from "@/components/billing/plan-features";
import { LinkButton } from "@/components/ui/button";

export const metadata = { title: "Pricing" };

export default async function PricingPage() {
  const l = await rootLocale();
  const locale = isLocale(l) ? l : "en";
  const t = getTranslator(locale);
  return (
    <div className="mx-auto max-w-6xl px-5 py-14 text-center">
      <h1 className="font-display text-4xl sm:text-5xl">{t("pricing.title")}</h1>
      <p className="mx-auto mt-3 max-w-xl text-muted">{t("pricing.body")}</p>
      <Suspense fallback={<div className="mt-12 h-80" />}>
        <Plans locale={locale} />
      </Suspense>
      <p className="mt-8 text-sm text-muted">{t("pricing.note")}</p>
    </div>
  );
}

/** Prices are admin-editable, so read them at request time. */
async function Plans({ locale }: { locale: Locale }) {
  await connection();
  const t = getTranslator(locale);
  const plans = await listPlans();
  return (
    <ul className="mt-12 grid gap-6 text-left md:grid-cols-3">
      {plans.map((p) => (
        <li
          key={p.id}
          className={`relative flex flex-col rounded-[var(--radius-card)] border bg-white p-7 ${p.code === "celebration" ? "border-burgundy shadow-lg" : "border-line"}`}
        >
          {p.code === "celebration" ? <span className="absolute -top-3 left-7 rounded-full bg-gold px-3 py-0.5 text-xs font-medium">{t("plans.mostPopular")}</span> : null}
          <h2 className="font-display text-2xl">{locale === "am" ? p.nameAm : p.nameEn}</h2>
          <p className="mt-2 text-4xl font-semibold tabular-nums">{formatEtb(p.priceSantim, locale)}</p>
          <div className="mt-6 flex-1">
            <PlanFeatures code={p.code} features={p.features} t={t} />
          </div>
          <LinkButton href={`/${locale}/register`} variant={p.code === "celebration" ? "primary" : "secondary"} className="mt-8">
            {t("landing.ctaPrimary")}
          </LinkButton>
        </li>
      ))}
    </ul>
  );
}
