import { Suspense } from "react";
import Link from "next/link";
import { locale as rootLocale } from "next/root-params";
import { getTranslator, isLocale, type Locale } from "@/lib/i18n";
import { requireUser } from "@/modules/identity";
import { formatEtb, listOrdersForUser } from "@/modules/billing/service";
import { WEDDING_TIME_ZONE } from "@/lib/dates";

export const metadata = { title: "Payments" };
const statusKey = { pending: "billing.statusPending", awaiting_verification: "billing.statusAwaiting", paid: "billing.statusPaid", failed: "billing.statusFailed", cancelled: "billing.statusCancelled" } as const;

export default async function BillingPage() {
  const l = await rootLocale();
  const locale = isLocale(l) ? l : "en";
  return (
    <div className="mx-auto max-w-4xl px-5 py-10">
      <Suspense fallback={<div className="h-40 animate-pulse rounded-[var(--radius-card)] bg-white" />}>
        <Orders locale={locale} />
      </Suspense>
    </div>
  );
}

async function Orders({ locale }: { locale: Locale }) {
  const t = getTranslator(locale);
  const user = await requireUser(locale);
  const rows = await listOrdersForUser(user);
  const fmt = new Intl.DateTimeFormat(locale === "am" ? "am-ET" : "en-GB", { dateStyle: "medium", timeZone: WEDDING_TIME_ZONE });
  return (
    <>
      <h1 className="font-display text-3xl">{t("billing.history")}</h1>
      {rows.length === 0 ? (
        <p className="mt-8 text-muted">{t("billing.noOrders")}</p>
      ) : (
        <ul className="mt-8 divide-y divide-line rounded-[var(--radius-card)] border border-line bg-white">
          {rows.map(({ order, planName, planNameAm, config, vendorName }) => {
            const c = config as { brideName: string; groomName: string } | null;
            return (
              <li key={order.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                <div>
                  <p className="font-medium">
                    {c ? `${c.brideName} & ${c.groomName}` : vendorName} · {locale === "am" ? planNameAm : planName}
                  </p>
                  <p className="text-sm text-muted">
                    {fmt.format(order.createdAt)} · {formatEtb(order.amountSantim, locale)} · {t(statusKey[order.status])}
                  </p>
                </div>
                {order.status === "paid" ? (
                  <Link href={`/${locale}/dashboard/billing/${order.id}`} className="text-sm font-medium text-burgundy hover:underline">
                    {t("billing.receipt")}
                  </Link>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
