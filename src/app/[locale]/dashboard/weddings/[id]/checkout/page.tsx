import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { locale as rootLocale } from "next/root-params";
import { getTranslator, isLocale, type Locale } from "@/lib/i18n";
import { requireUser } from "@/modules/identity";
import { WeddingNotFoundError, getWeddingForActor } from "@/modules/wedding/service";
import { billingConfig, formatEtb, getOrderForOwner, listPlans } from "@/modules/billing/service";
import { CheckoutForm } from "@/components/billing/checkout-form";
import { ManualPaymentForm } from "@/components/billing/manual-form";
import { PlanFeatures } from "@/components/billing/plan-features";
import { templateMeta, isTemplateKey } from "@/templates/registry";

export const metadata = { title: "Checkout" };

export default async function CheckoutPage({ params, searchParams }: PageProps<"/[locale]/dashboard/weddings/[id]/checkout">) {
  const l = await rootLocale();
  const locale = isLocale(l) ? l : "en";
  return (
    <div className="mx-auto max-w-5xl px-5 py-10 sm:py-14">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-[var(--radius-card)] bg-white" />}>
        <Checkout locale={locale} params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Checkout({ locale, params, searchParams }: { locale: Locale } & Pick<PageProps<"/[locale]/dashboard/weddings/[id]/checkout">, "params" | "searchParams">) {
  const t = getTranslator(locale);
  const user = await requireUser(locale);
  const { id } = await params;
  const { order: orderId } = await searchParams;
  let wedding;
  try {
    wedding = await getWeddingForActor(user, id, "owner");
  } catch (e) {
    if (e instanceof WeddingNotFoundError) notFound();
    throw e;
  }
  const cfg = billingConfig();
  const back = (
    <Link href={`/${locale}/dashboard/weddings/${id}`} className="text-sm text-muted hover:text-ink">
      ← {t("billing.backToEditor")}
    </Link>
  );

  // Manual Telebirr order in progress
  if (typeof orderId === "string") {
    const { order } = await getOrderForOwner(user, orderId).catch(() => notFound());
    const amount = formatEtb(order.amountSantim, locale);
    return (
      <>
        {back}
        <div className="mx-auto mt-6 max-w-lg rounded-[var(--radius-card)] border border-line bg-white p-8">
          <h1 className="font-display text-3xl">{t("billing.manualTitle")}</h1>
          {order.status === "awaiting_verification" ? (
            <p role="status" className="mt-4 text-success">{t("billing.manualPending")}</p>
          ) : order.status === "paid" ? (
            <p role="status" className="mt-4 text-success">{t("billing.returnPaid")}</p>
          ) : (
            <>
              <ol className="mt-5 list-decimal space-y-2 pl-5">
                <li>{t("billing.manualStep1", { amount, number: cfg.manualTelebirr ?? "—" })}</li>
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
      </>
    );
  }

  const plans = await listPlans();
  const premium = isTemplateKey(wedding.templateKey) && templateMeta[wedding.templateKey].tier === "premium";
  return (
    <>
      {back}
      <h1 className="mt-4 font-display text-3xl sm:text-4xl">{t("billing.title")}</h1>
      <p className="mt-2 text-muted">{t("billing.body")}</p>
      {!cfg.required ? <p className="mt-4 rounded-md bg-gold/10 px-4 py-3 text-sm text-gold-ink">{t("billing.paymentsOff")}</p> : null}
      {premium ? <p className="mt-4 text-sm text-gold-ink">{t("billing.needPremium")}</p> : null}
      <div className="mt-8">
        <CheckoutForm
          weddingId={id}
          initialPlan={premium ? "celebration" : "celebration"}
          methods={{ chapa: !!cfg.chapa, manual: !!cfg.manualTelebirr }}
          plans={plans.map((p) => ({
            code: p.code,
            name: locale === "am" ? p.nameAm : p.nameEn,
            price: formatEtb(p.priceSantim, locale),
            popular: p.code === "celebration",
            features: <PlanFeatures code={p.code} features={p.features} t={t} />,
          }))}
        />
      </div>
    </>
  );
}
