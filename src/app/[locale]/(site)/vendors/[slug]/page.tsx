import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { locale as rootLocale } from "next/root-params";
import { getTranslator, isLocale, type Locale } from "@/lib/i18n";
import { currentUser } from "@/modules/identity";
import { formatEtbPrice } from "@/modules/vendor/catalog";
import { getVendorProfile, plannerContext } from "@/modules/vendor/service";
import { publicReviews } from "@/modules/vendor/reviews";
import { Stars } from "@/components/vendors/stars";
import { PlannerPanel } from "@/components/vendors/planner-panel";
import { categoryLabel, cityLabel } from "@/components/vendors/vendor-card";
import { LinkButton } from "@/components/ui/button";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/vendors/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const p = await getVendorProfile(slug, null);
  if (!p) return { title: "Vendor", robots: { index: false } };
  return {
    title: p.vendor.name,
    description: p.vendor.description.slice(0, 160),
    openGraph: {
      title: p.vendor.name,
      description: p.vendor.description.slice(0, 160),
      images: p.photos[0] ? [`/media/${p.photos[0].id}?w=1200`] : undefined,
    },
  };
}

export default async function VendorPage({
  params,
}: PageProps<"/[locale]/vendors/[slug]">) {
  const l = await rootLocale();
  const locale = isLocale(l) ? l : "en";
  return (
    <div className="mx-auto max-w-6xl px-5 py-10">
      <Suspense
        fallback={
          <div className="h-[32rem] animate-pulse rounded-[var(--radius-card)] bg-white" />
        }
      >
        <Vendor locale={locale} params={params} />
      </Suspense>
    </div>
  );
}

async function Vendor({
  locale,
  params,
}: {
  locale: Locale;
  params: PageProps<"/[locale]/vendors/[slug]">["params"];
}) {
  const t = getTranslator(locale);
  const { slug } = await params;
  const user = await currentUser();
  const profile = await getVendorProfile(slug, user);
  if (!profile) notFound();
  const { vendor: v, photos, isOwner, preview } = profile;
  const weddings =
    user && !isOwner && !preview && !v.isSample
      ? await plannerContext(user, v.id)
      : null;
  const here = `/${locale}/vendors/${v.slug}`;
  const { reviews, count, average } = await publicReviews(v.id);
  const month = new Intl.DateTimeFormat(locale === "am" ? "am-ET" : "en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
  const [cover, ...rest] = photos;
  const links = [
    v.telegram
      ? {
          href: `https://t.me/${v.telegram}`,
          label: `${t("vendors.telegram")} · @${v.telegram}`,
        }
      : null,
    v.instagram
      ? {
          href: `https://instagram.com/${v.instagram}`,
          label: `${t("vendors.instagram")} · @${v.instagram}`,
        }
      : null,
    v.tiktok
      ? {
          href: `https://www.tiktok.com/@${v.tiktok}`,
          label: `${t("vendors.tiktok")} · @${v.tiktok}`,
        }
      : null,
    v.website ? { href: v.website, label: t("vendors.website") } : null,
  ].filter((x): x is { href: string; label: string } => !!x);

  return (
    <>
      {preview ? (
        <p
          role="note"
          className="mb-6 rounded-[var(--radius-control)] border border-gold/40 bg-gold/10 px-4 py-3 text-sm text-gold-ink"
        >
          {t("vendors.previewBanner", {
            status: t(`vendors.status.${v.status}`),
          })}
        </p>
      ) : null}
      <Link
        href={`/${locale}/vendors`}
        className="text-sm text-muted hover:text-ink"
      >
        ← {t("vendors.title")}
      </Link>

      <header className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="flex flex-wrap items-center gap-2 text-[13px] font-medium uppercase tracking-wide text-gold-ink">
            {categoryLabel(t, v.category)}
            {v.isSample ? (
              <span className="rounded-full bg-ink px-2.5 py-0.5 text-xs normal-case tracking-normal text-white">
                {t("vendors.sampleBadge")}
              </span>
            ) : null}
            {v.featured ? <span className="rounded-full bg-gold px-2.5 py-0.5 text-xs normal-case tracking-normal text-ink">★ {t("vendors.featured")}</span> : null}
            {v.founding ? (
              <span className="rounded-full border border-burgundy/30 px-2.5 py-0.5 text-xs normal-case tracking-normal text-burgundy">{t("vendors.foundingBadge")}</span>
            ) : null}
          </p>
          <h1 className="font-display text-4xl sm:text-5xl">{v.name}</h1>
          <p className="mt-2 text-muted">
            {t("vendors.serves", {
              cities: v.cities.map((c) => cityLabel(t, c)).join(", "),
            })}
          </p>
          {average !== null ? (
            <a href="#reviews" className="mt-1 inline-flex items-center gap-2 text-sm text-muted hover:text-ink">
              <Stars value={average} label={t("vendors.stars", { n: average })} />
              {t(count === 1 ? "vendors.reviewsSummaryOne" : "vendors.reviewsSummary", { rating: average.toFixed(1), count })}
            </a>
          ) : null}
        </div>
        <p className="text-xl font-medium">
          {v.priceFromSantim != null
            ? t("vendors.fromPrice", {
                price: formatEtbPrice(v.priceFromSantim, locale),
              })
            : t("vendors.askPrice")}
        </p>
      </header>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_22rem]">
        <div className="min-w-0 space-y-8">
          {cover ? (
            <div className="grid gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element -- served by our /media route */}
              <img
                src={`/media/${cover.id}?w=1200`}
                alt={v.name}
                className="aspect-[4/3] w-full rounded-[var(--radius-card)] object-cover"
              />
              {rest.length ? (
                <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {rest.map((p) => (
                    <li key={p.id}>
                      <a
                        href={`/media/${p.id}?w=1200`}
                        target="_blank"
                        rel="noopener"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element -- served by our /media route */}
                        <img
                          src={`/media/${p.id}?w=600`}
                          alt=""
                          loading="lazy"
                          className="aspect-square w-full rounded-[var(--radius-control)] object-cover"
                        />
                      </a>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}
          {v.description ? (
            <section>
              <h2 className="mb-2 text-lg font-semibold">
                {t("vendors.about")}
              </h2>
              <p className="whitespace-pre-line text-[15px] leading-relaxed text-ink/85">
                {v.description}
              </p>
            </section>
          ) : null}
          {!v.isSample ? (
            <section id="reviews" aria-labelledby="reviews-title">
              <h2 id="reviews-title" className="mb-3 text-lg font-semibold">
                {t("vendors.reviewsTitle")}
                {count && average !== null ? <span className="ml-2 font-normal text-muted">· {t(count === 1 ? "vendors.reviewsSummaryOne" : "vendors.reviewsSummary", { rating: average.toFixed(1), count })}</span> : null}
              </h2>
              {reviews.length === 0 ? (
                <p className="text-[15px] text-muted">{t("vendors.noReviews")}</p>
              ) : (
                <ul className="space-y-4">
                  {reviews.map((r) => (
                    <li key={r.id} className="rounded-[var(--radius-card)] border border-line bg-white p-5">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <Stars value={r.rating} label={t("vendors.stars", { n: r.rating })} />
                        <span className="font-medium">{r.authorName}</span>
                        <span className="text-sm text-muted">{t("vendors.weddingIn", { month: month.format(new Date(`${r.weddingMonth}-01T00:00:00Z`)) })}</span>
                        <span className="rounded-full bg-success/10 px-2 py-0.5 text-xs text-success">✓ {t("vendors.verified")}</span>
                      </div>
                      <p className="mt-2 whitespace-pre-line text-[15px] leading-relaxed">{r.body}</p>
                      {r.vendorReply ? (
                        <div className="mt-3 border-l-2 border-gold pl-3">
                          <p className="text-xs font-medium text-muted">{t("vendors.vendorReply", { name: v.name })}</p>
                          <p className="whitespace-pre-line text-[15px]">{r.vendorReply}</p>
                        </div>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ) : null}
        </div>

        <aside className="space-y-6 lg:sticky lg:top-24 lg:self-start">
          {v.isSample ? (
            <p
              role="note"
              className="rounded-[var(--radius-card)] border border-gold/40 bg-gold/10 p-5 text-[15px] text-gold-ink"
            >
              {t("vendors.sampleNote")}
            </p>
          ) : (
            <>
              <section className="rounded-[var(--radius-card)] border border-line bg-white p-5">
                <h2 className="mb-4 text-lg font-semibold">
                  {isOwner ? t("vendors.bizTitle") : t("vendors.plannerTitle")}
                </h2>
                {isOwner ? (
                  <LinkButton href={`/${locale}/dashboard/business`} size="sm">
                    {t("vendors.editListing")}
                  </LinkButton>
                ) : preview ? null : (
                  <PlannerPanel
                    vendorId={v.id}
                    vendorName={v.name}
                    vendorCities={v.cities}
                    weddings={weddings}
                    user={user ? { fullName: user.fullName } : null}
                    loginHref={`/${locale}/login?next=${encodeURIComponent(here)}`}
                    registerHref={`/${locale}/register?next=${encodeURIComponent(here)}`}
                  />
                )}
              </section>
              <section className="rounded-[var(--radius-card)] border border-line bg-white p-5">
                <h2 className="mb-3 text-lg font-semibold">
                  {t("vendors.contact")}
                </h2>
                <ul className="space-y-2 text-[15px]">
                  <li>
                    <a
                      href={`tel:${v.phone}`}
                      className="font-medium text-burgundy underline-offset-4 hover:underline"
                    >
                      {t("vendors.call", { phone: v.phone })}
                    </a>
                  </li>
                  {links.map((x) => (
                    <li key={x.href}>
                      <a
                        href={x.href}
                        target="_blank"
                        rel="noopener nofollow"
                        className="text-ink/85 underline-offset-4 hover:underline"
                      >
                        {x.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </section>
            </>
          )}
        </aside>
      </div>
    </>
  );
}
