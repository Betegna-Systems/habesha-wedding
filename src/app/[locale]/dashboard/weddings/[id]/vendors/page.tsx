import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { locale as rootLocale } from "next/root-params";
import {
  getTranslator,
  isLocale,
  type Locale,
  type Translate,
} from "@/lib/i18n";
import { requireUser } from "@/modules/identity";
import {
  WeddingNotFoundError,
  assertWeddingAccess,
  getWeddingForActor,
} from "@/modules/wedding/service";
import { listWeddingVendors } from "@/modules/vendor/service";
import { reviewsForWedding } from "@/modules/vendor/reviews";
import { todayInAddis } from "@/lib/dates";
import { ReviewForm } from "@/components/vendors/review-form";
import { Stars } from "@/components/vendors/stars";
import { WeddingTabs } from "@/components/dashboard/wedding-tabs";
import { WeddingVendorActions } from "@/components/vendors/wedding-vendor-actions";
import { categoryLabel } from "@/components/vendors/vendor-card";
import { LinkButton } from "@/components/ui/button";

export const metadata = { title: "Vendors" };

export default async function WeddingVendorsPage({
  params,
}: PageProps<"/[locale]/dashboard/weddings/[id]/vendors">) {
  const l = await rootLocale();
  const locale = isLocale(l) ? l : "en";
  return (
    <div className="mx-auto max-w-6xl px-5 py-10">
      <Suspense
        fallback={
          <div className="h-64 animate-pulse rounded-[var(--radius-card)] bg-white" />
        }
      >
        <Vendors locale={locale} params={params} />
      </Suspense>
    </div>
  );
}

type Row = Awaited<ReturnType<typeof listWeddingVendors>>[number];

async function Vendors({
  locale,
  params,
}: {
  locale: Locale;
  params: PageProps<"/[locale]/dashboard/weddings/[id]/vendors">["params"];
}) {
  const t = getTranslator(locale);
  const user = await requireUser(locale);
  const { id } = await params;
  let wedding,
    rows: Row[],
    reviews: Awaited<ReturnType<typeof reviewsForWedding>>;
  let canEdit = true;
  try {
    wedding = await getWeddingForActor(user, id, "viewer");
    rows = await listWeddingVendors(user, id);
    reviews = await reviewsForWedding(user, id);
    await assertWeddingAccess(user, id, "editor").catch(
      () => (canEdit = false),
    );
  } catch (e) {
    if (e instanceof WeddingNotFoundError) notFound();
    throw e;
  }
  const booked = rows.filter((r) => r.status === "booked");
  const shortlisted = rows.filter((r) => r.status === "shortlisted");

  return (
    <>
      <Link
        href={`/${locale}/dashboard`}
        className="text-sm text-muted hover:text-ink"
      >
        ← {t("editor.back")}
      </Link>
      <h1 className="mt-4 font-display text-3xl">
        {wedding.config.brideName} &amp; {wedding.config.groomName}
      </h1>
      <div className="mt-6">
        <WeddingTabs locale={locale} weddingId={id} current="vendors" t={t} />
      </div>
      <div className="mt-8 flex flex-wrap justify-end gap-2">
        {wedding.config.date >= todayInAddis() ? (
          <LinkButton
            href={`/${locale}/vendors?date=${wedding.config.date}`}
            size="sm"
            variant="secondary"
          >
            {t("vendors.findFreeOnDate", { date: wedding.config.date })}
          </LinkButton>
        ) : null}
        <LinkButton href={`/${locale}/vendors`} size="sm">
          {t("vendors.findVendors")}
        </LinkButton>
      </div>
      {rows.length === 0 ? (
        <p className="mt-6 rounded-[var(--radius-card)] border border-dashed border-ink/20 bg-white px-6 py-12 text-center text-muted">
          {t("vendors.wvEmpty")}
        </p>
      ) : (
        <div className="mt-6 space-y-10">
          {[
            ["booked", booked],
            ["shortlisted", shortlisted],
          ].map(([key, list]) =>
            (list as Row[]).length ? (
              <section key={key as string}>
                <h2 className="mb-3 text-lg font-semibold">
                  {t(
                    key === "booked" ? "vendors.booked" : "vendors.shortlisted",
                  )}{" "}
                  <span className="text-muted">({(list as Row[]).length})</span>
                </h2>
                <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius-card)] border border-line bg-white">
                  {(list as Row[]).map((r) => (
                    <VendorRow
                      key={r.vendorId}
                      r={r}
                      t={t}
                      locale={locale}
                      weddingId={id}
                      canEdit={canEdit}
                      review={reviews.get(r.vendorId)}
                      canReview={
                        canEdit &&
                        r.status === "booked" &&
                        r.vendorStatus === "approved" &&
                        wedding.config.date <= todayInAddis()
                      }
                    />
                  ))}
                </ul>
              </section>
            ) : null,
          )}
        </div>
      )}
    </>
  );
}

function VendorRow({
  r,
  t,
  locale,
  weddingId,
  canEdit,
  review,
  canReview,
}: {
  r: Row;
  t: Translate;
  locale: string;
  weddingId: string;
  canEdit: boolean;
  review?: { rating: number; body: string };
  canReview: boolean;
}) {
  const listed = r.vendorStatus === "approved";
  return (
    <li className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 items-center gap-4">
        <div className="h-16 w-16 shrink-0 overflow-hidden rounded-[var(--radius-control)] bg-ivory">
          {r.coverId && listed ? (
            // eslint-disable-next-line @next/next/no-img-element -- served by our /media route
            <img
              src={`/media/${r.coverId}?w=600`}
              alt=""
              className="h-full w-full object-cover"
            />
          ) : null}
        </div>
        <div className="min-w-0">
          <p className="text-[13px] text-gold-ink">
            {categoryLabel(t, r.category)}
          </p>
          {listed ? (
            <Link
              href={`/${locale}/vendors/${r.slug}`}
              className="font-medium underline-offset-4 hover:underline"
            >
              {r.name}
            </Link>
          ) : (
            <p className="font-medium text-muted">
              {r.name} · {t("vendors.unavailable")}
            </p>
          )}
          <p className="text-sm text-muted">
            {listed ? (
              <a
                href={`tel:${r.phone}`}
                className="underline-offset-4 hover:underline"
              >
                {r.phone}
              </a>
            ) : null}
            {r.quoteStatus ? (
              <span className="ml-2 rounded-full bg-ivory px-2 py-0.5 text-xs text-ink">
                {t(`vendors.quote.${r.quoteStatus}`)}
              </span>
            ) : null}
          </p>
        </div>
      </div>
      <div className="flex flex-col items-start gap-2 sm:items-end">
        <WeddingVendorActions
          weddingId={weddingId}
          vendorId={r.vendorId}
          status={r.status}
          showOnPage={r.showOnPage === 1}
          canEdit={canEdit}
        />
        {review ? (
          <p className="text-sm text-muted">
            {t("vendors.yourReview")}:{" "}
            <Stars
              value={review.rating}
              label={t("vendors.stars", { n: review.rating })}
              size="text-sm"
            />
          </p>
        ) : canReview ? (
          <ReviewForm
            weddingId={weddingId}
            vendorId={r.vendorId}
            vendorName={r.name}
          />
        ) : null}
      </div>
    </li>
  );
}
