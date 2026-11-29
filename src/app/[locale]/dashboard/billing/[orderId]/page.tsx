import { Suspense } from "react";
import { notFound } from "next/navigation";
import { locale as rootLocale } from "next/root-params";
import { getTranslator, isLocale, type Locale } from "@/lib/i18n";
import { WEDDING_TIME_ZONE } from "@/lib/dates";
import { requireUser } from "@/modules/identity";
import { formatEtb, getOrderForOwner } from "@/modules/billing/service";
import { Logo } from "@/components/site/logo";
import { PrintButton } from "@/components/billing/print-button";

export const metadata = { title: "Receipt" };

export default async function ReceiptPage({ params }: PageProps<"/[locale]/dashboard/billing/[orderId]">) {
  const l = await rootLocale();
  const locale = isLocale(l) ? l : "en";
  return (
    <div className="mx-auto max-w-xl px-5 py-10">
      <Suspense fallback={null}>
        <Receipt locale={locale} params={params} />
      </Suspense>
    </div>
  );
}

async function Receipt({ locale, params }: { locale: Locale; params: PageProps<"/[locale]/dashboard/billing/[orderId]">["params"] }) {
  const t = getTranslator(locale);
  const user = await requireUser(locale);
  const { orderId } = await params;
  const data = await getOrderForOwner(user, orderId).catch(() => null);
  if (!data || data.order.status !== "paid" || !data.payment) notFound();
  const { order, plan, payment } = data;
  const fmt = new Intl.DateTimeFormat(locale === "am" ? "am-ET" : "en-GB", { dateStyle: "long", timeStyle: "short", timeZone: WEDDING_TIME_ZONE });
  const rows: Array<[string, string]> = [
    [t("billing.reference"), order.txRef],
    [t("billing.date"), fmt.format(payment.verifiedAt)],
    [t("billing.package"), locale === "am" ? plan.nameAm : plan.nameEn],
    [t("billing.method"), order.provider === "chapa" ? "Chapa" : `Telebirr · ${order.manualReference}`],
    [t("billing.amount"), formatEtb(payment.amountSantim, locale)],
    [t("billing.status"), t("billing.statusPaid")],
  ];
  return (
    <article className="rounded-[var(--radius-card)] border border-line bg-white p-8 print:border-0 print:p-0">
      <Logo href={`/${locale}`} name={t("brand.name")} />
      <h1 className="mt-6 font-display text-3xl">{t("billing.receiptTitle")}</h1>
      <dl className="mt-6 divide-y divide-line">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-4 py-3 text-[15px]">
            <dt className="text-muted">{k}</dt>
            <dd className="text-right font-medium tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-8 print:hidden">
        <PrintButton label={t("billing.print")} />
      </div>
    </article>
  );
}
