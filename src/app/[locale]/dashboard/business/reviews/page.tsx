import { Suspense } from "react";
import { locale as rootLocale } from "next/root-params";
import { getTranslator, isLocale, type Locale } from "@/lib/i18n";
import { requireUser } from "@/modules/identity";
import { reviewsForVendor } from "@/modules/vendor/reviews";
import { BusinessShell } from "@/components/vendors/business-shell";
import { Stars } from "@/components/vendors/stars";
import { ReviewReply } from "@/components/vendors/review-reply";

export const metadata = { title: "Reviews" };

export default async function ReviewsPage() {
  const l = await rootLocale();
  const locale = isLocale(l) ? l : "en";
  return (
    <div className="mx-auto max-w-5xl px-5 py-10">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-[var(--radius-card)] bg-white" />}>
        <Reviews locale={locale} />
      </Suspense>
    </div>
  );
}

async function Reviews({ locale }: { locale: Locale }) {
  const t = getTranslator(locale);
  const user = await requireUser(locale);
  const month = new Intl.DateTimeFormat(locale === "am" ? "am-ET" : "en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
  return (
    <BusinessShell locale={locale} t={t} user={user} current="reviews">
      {async () => {
        const rows = await reviewsForVendor(user);
        if (rows.length === 0)
          return <p className="mt-8 rounded-[var(--radius-card)] border border-dashed border-ink/20 bg-white px-6 py-12 text-center text-muted">{t("vendors.vendorReviewsEmpty")}</p>;
        return (
          <ul className="mt-8 space-y-4">
            {rows.map((r) => (
              <li key={r.id} className="rounded-[var(--radius-card)] border border-line bg-white p-5">
                <div className="flex flex-wrap items-center gap-3">
                  <Stars value={r.rating} label={t("vendors.stars", { n: r.rating })} />
                  <span className="font-medium">{r.authorName}</span>
                  <span className="text-sm text-muted">{t("vendors.weddingIn", { month: month.format(new Date(`${r.weddingMonth}-01T00:00:00Z`)) })}</span>
                  {r.status === "hidden" ? <span className="rounded-full bg-ink/10 px-2 py-0.5 text-xs">{t("vendors.hiddenByAdmin")}</span> : null}
                </div>
                <p className="mt-2 whitespace-pre-line text-[15px]">{r.body}</p>
                {r.vendorReply ? (
                  <div className="mt-3 border-l-2 border-gold pl-3">
                    <p className="text-xs font-medium text-muted">{t("vendors.replied")}</p>
                    <p className="whitespace-pre-line text-[15px]">{r.vendorReply}</p>
                  </div>
                ) : null}
                <ReviewReply reviewId={r.id} canReply={!r.vendorReply} reported={!!r.reportedAt} />
              </li>
            ))}
          </ul>
        );
      }}
    </BusinessShell>
  );
}
