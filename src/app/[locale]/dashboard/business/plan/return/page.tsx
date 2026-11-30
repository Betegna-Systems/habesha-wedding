import { Suspense } from "react";
import { locale as rootLocale } from "next/root-params";
import { getTranslator, isLocale, type Locale } from "@/lib/i18n";
import { requireUser } from "@/modules/identity";
import { confirmChapaPayment } from "@/modules/billing/service";
import { LinkButton } from "@/components/ui/button";
import { AutoRefresh } from "@/components/billing/auto-refresh";

export const metadata = { title: "Payment" };

/** Chapa sends the vendor back here. As for weddings, we ask Chapa ourselves before trusting it. */
export default async function VendorReturnPage({ searchParams }: PageProps<"/[locale]/dashboard/business/plan/return">) {
  const l = await rootLocale();
  const locale = isLocale(l) ? l : "en";
  return (
    <div className="mx-auto max-w-lg px-5 py-16 text-center">
      <Suspense fallback={<p className="text-muted">…</p>}>
        <Result locale={locale} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Result({ locale, searchParams }: { locale: Locale; searchParams: PageProps<"/[locale]/dashboard/business/plan/return">["searchParams"] }) {
  const t = getTranslator(locale);
  await requireUser(locale);
  const { tx_ref } = await searchParams;
  const result = typeof tx_ref === "string" ? await confirmChapaPayment(tx_ref) : { status: "unknown" as const };
  const msg = result.status === "paid" ? "vendors.planPaid" : result.status === "failed" ? "billing.returnFailed" : "billing.returnPending";
  return (
    <>
      {result.status === "pending" ? <AutoRefresh /> : null}
      <p role="status" className={`font-display text-2xl ${result.status === "paid" ? "text-success" : result.status === "failed" ? "text-danger" : ""}`}>
        {t(msg)}
      </p>
      <LinkButton href={`/${locale}/dashboard/business/plan`} className="mt-8">
        {t("vendors.tabPlan")}
      </LinkButton>
    </>
  );
}
