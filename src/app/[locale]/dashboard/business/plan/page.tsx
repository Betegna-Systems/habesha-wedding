import { Suspense } from "react";
import { notFound } from "next/navigation";
import { locale as rootLocale } from "next/root-params";
import { getTranslator, isLocale, type Locale } from "@/lib/i18n";
import { requireUser } from "@/modules/identity";
import { billingConfig, formatEtb, getOrderForOwner, listPlans } from "@/modules/billing/service";
import { vendorPlanStatus } from "@/modules/vendor/service";
import { BusinessShell } from "@/components/vendors/business-shell";
import { CheckoutForm } from "@/components/billing/checkout-form";
import { ManualPaymentForm } from "@/components/billing/manual-form";

export const metadata = { title: "Plan" };

export default async function PlanPage({ searchParams }: PageProps<"/[locale]/dashboard/business/plan">) {
  const l = await rootLocale();
  const locale = isLocale(l) ? l : "en";
  return (
    <div className="mx-auto max-w-5xl px-5 py-10">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-[var(--radius-card)] bg-white" />}>
        <Plan locale={locale} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Plan({ locale, searchParams }: { locale: Locale; searchParams: PageProps<"/[locale]/dashboard/business/plan">["searchParams"] }) {
  const t = getTranslator(locale);
  const user = await requireUser(locale);
  const { order: orderId } = await searchParams;
  const cfg = billingConfig();
  const day = new Intl.DateTimeFormat(locale === "am" ? "am-ET" : "en-GB", { dateStyle: "long", timeZone: "Africa/Addis_Ababa" });

  return (
    <BusinessShell locale={locale} t={t} user={user} current="plan">
      {async () => {
        // A Telebirr order in progress: instructions + the transaction ID form.
        if (typeof orderId === "string") {
          const { order } = await getOrderForOwner(user, orderId).catch(() => notFound());
          if (!order.vendorId) notFound();
          return (
            <div className="mx-auto mt-8 max-w-lg rounded-[var(--radius-card)] border border-line bg-white p-8">
              <h2 className="font-display text-3xl">{t("billing.manualTitle")}</h2>
              {order.status === "awaiting_verification" ? (
                <p role="status" className="mt-4 text-success">{t("vendors.planPending")}</p>
              ) : order.status === "paid" ? (
                <p role="status" className="mt-4 text-success">{t("vendors.planPaid")}</p>
              ) : (
                <>
                  <ol className="mt-5 list-decimal space-y-2 pl-5">
                    <li>{t("billing.manualStep1", { amount: formatEtb(order.amountSantim, locale), number: cfg.manualTelebirr ?? "—" })}</li>
                    <li>{t("billing.manualStep2")}</li>
                  </ol>
                  <p className="mt-3 text-sm text-muted">
                    {t("billing.reference")}: <span className="font-mono">{order.txRef}</span>
                  </p>
                  <div className="mt-6">
                    <ManualPaymentForm orderId={order.id} />
                  </div>
                </>
              )}
            </div>
          );
        }

        const s = await vendorPlanStatus(user);
        const plans = await listPlans({ audience: "vendor" });
        const days = plans[0]?.durationDays ?? 30;
        return (
          <>
            <section className="mt-8 space-y-1 rounded-[var(--radius-card)] border border-line bg-white p-6">
              <h2 className="mb-2 text-lg font-semibold">{t("vendors.planTitle")}</h2>
              {s.status !== "approved" ? (
                <p className="text-[15px] text-muted">{t("vendors.planNotApproved")}</p>
              ) : (
                <>
                  {!s.listed ? <p className="text-[15px] font-medium text-danger">{t("vendors.planNotListed")}</p> : null}
                  {s.listed && s.listedUntil ? (
                    <p className="text-[15px]">{t(s.founding && !s.featured ? "vendors.planFounding" : "vendors.planListedUntil", { date: day.format(s.listedUntil) })}</p>
                  ) : null}
                  {s.featured && s.featuredUntil ? <p className="text-[15px]">★ {t("vendors.planFeaturedUntil", { date: day.format(s.featuredUntil) })}</p> : null}
                  {!s.required ? <p className="pt-1 text-sm text-muted">{t("vendors.planNotRequired")}</p> : null}
                </>
              )}
            </section>
            {s.status === "approved" && !s.isSample ? (
              <section className="mt-8">
                <CheckoutForm
                  plans={plans.map((p) => ({
                    code: p.code,
                    name: locale === "am" ? p.nameAm : p.nameEn,
                    price: (
                      <>
                        {formatEtb(p.priceSantim, locale)}{" "}
                        <span className="text-base font-normal text-muted">{t("vendors.perDaysSuffix", { days: p.durationDays ?? 30 })}</span>
                      </>
                    ),
                    popular: !!p.features.featured,
                    features: (
                      <ul className="space-y-1.5 text-sm">
                        <li>✓ {t("vendors.planFeatureListed")}</li>
                        <li>✓ {t("vendors.planFeatureQuotes")}</li>
                        {p.features.featured ? (
                          <>
                            <li>✓ {t("vendors.planFeatureTop")}</li>
                            <li>✓ {t("vendors.planFeatureBadge")}</li>
                          </>
                        ) : null}
                      </ul>
                    ),
                  }))}
                  methods={{ chapa: !!cfg.chapa, manual: !!cfg.manualTelebirr }}
                  initialPlan={plans.find((p) => p.features.featured)?.code ?? plans[0]?.code ?? ""}
                />
                <p className="mt-4 text-sm text-muted">{t("vendors.planAddsDays", { days })}</p>
              </section>
            ) : null}
          </>
        );
      }}
    </BusinessShell>
  );
}
