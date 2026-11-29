import { Suspense } from "react";
import { locale as rootLocale } from "next/root-params";
import { getTranslator, isLocale, type Locale } from "@/lib/i18n";
import { requireUser } from "@/modules/identity";
import { confirmChapaPayment } from "@/modules/billing/service";
import { LinkButton } from "@/components/ui/button";
import { AutoRefresh } from "@/components/billing/auto-refresh";

export const metadata = { title: "Payment" };

/** Chapa sends the couple back here. We never trust the redirect: we ask Chapa ourselves. */
export default async function ReturnPage({ params, searchParams }: PageProps<"/[locale]/dashboard/weddings/[id]/checkout/return">) {
  const l = await rootLocale();
  const locale = isLocale(l) ? l : "en";
  return (
    <div className="mx-auto max-w-lg px-5 py-16 text-center">
      <Suspense fallback={<p className="text-muted">…</p>}>
        <Result locale={locale} params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Result({ locale, params, searchParams }: { locale: Locale } & Pick<PageProps<"/[locale]/dashboard/weddings/[id]/checkout/return">, "params" | "searchParams">) {
  const t = getTranslator(locale);
  await requireUser(locale);
  const { id } = await params;
  const { tx_ref } = await searchParams;
  const result = typeof tx_ref === "string" ? await confirmChapaPayment(tx_ref) : { status: "unknown" as const };
  const msg = result.status === "paid" ? "billing.returnPaid" : result.status === "failed" ? "billing.returnFailed" : "billing.returnPending";
  return (
    <>
      {result.status === "pending" ? <AutoRefresh /> : null}
      <p role="status" className={`font-display text-2xl ${result.status === "paid" ? "text-success" : result.status === "failed" ? "text-danger" : ""}`}>
        {t(msg)}
      </p>
      <LinkButton href={`/${locale}/dashboard/weddings/${id}`} className="mt-8">
        {t("billing.backToEditor")}
      </LinkButton>
    </>
  );
}
