import { Suspense } from "react";
import Link from "next/link";
import { locale as rootLocale } from "next/root-params";
import { getTranslator, isLocale, type Locale } from "@/lib/i18n";
import { VENDOR_CATEGORIES, VENDOR_CITIES, isVendorCategory, isVendorCity } from "@/modules/vendor/catalog";
import { approvedCountsByCategory, listApprovedVendors } from "@/modules/vendor/service";
import { VendorCard } from "@/components/vendors/vendor-card";
import { LinkButton } from "@/components/ui/button";

export const metadata = { title: "Wedding vendors" };

export default async function VendorsPage({ searchParams }: PageProps<"/[locale]/vendors">) {
  const l = await rootLocale();
  const locale = isLocale(l) ? l : "en";
  const t = getTranslator(locale);
  return (
    <div className="mx-auto max-w-6xl px-5 py-14">
      <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-display text-4xl sm:text-5xl">{t("vendors.title")}</h1>
          <p className="mt-3 max-w-2xl text-muted">{t("vendors.subtitle")}</p>
        </div>
      </div>
      <Suspense fallback={<div className="mt-10 h-96 animate-pulse rounded-[var(--radius-card)] bg-white" />}>
        <Directory locale={locale} searchParams={searchParams} />
      </Suspense>
      <aside className="mt-16 flex flex-col gap-4 rounded-[var(--radius-card)] border border-line bg-white p-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-2xl">{t("vendors.vendorCta")}</h2>
          <p className="mt-1 text-muted">{t("vendors.vendorCtaBody")}</p>
        </div>
        <LinkButton href={`/${locale}/register?next=${encodeURIComponent(`/${locale}/dashboard/business`)}`} className="shrink-0">
          {t("vendors.listBusiness")}
        </LinkButton>
      </aside>
    </div>
  );
}

async function Directory({ locale, searchParams }: { locale: Locale; searchParams: PageProps<"/[locale]/vendors">["searchParams"] }) {
  const t = getTranslator(locale);
  const sp = await searchParams;
  const category = isVendorCategory(sp.category) ? sp.category : undefined;
  const city = isVendorCity(sp.city) ? sp.city : undefined;
  const date = typeof sp.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.date) ? sp.date : undefined;
  const [vendors, counts] = await Promise.all([listApprovedVendors({ category, city, date }), approvedCountsByCategory()]);
  const href = (c?: string) => {
    const q = new URLSearchParams();
    if (c) q.set("category", c);
    if (city) q.set("city", city);
    if (date) q.set("date", date);
    const s = q.toString();
    return `/${locale}/vendors${s ? `?${s}` : ""}`;
  };
  const chip = "rounded-full border px-3.5 py-1.5 text-sm transition-colors";

  return (
    <>
      <div className="mt-10 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <nav aria-label={t("vendors.category")} className="flex flex-wrap gap-2">
          <Link href={href()} aria-current={!category ? "page" : undefined} className={`${chip} ${!category ? "border-ink bg-ink text-white" : "border-ink/15 bg-white hover:border-ink/30"}`}>
            {t("vendors.allCategories")}
          </Link>
          {VENDOR_CATEGORIES.filter((c) => counts[c] || c === category).map((c) => (
            <Link key={c} href={href(c)} aria-current={category === c ? "page" : undefined} className={`${chip} ${category === c ? "border-ink bg-ink text-white" : "border-ink/15 bg-white hover:border-ink/30"}`}>
              {t(`vendors.cat.${c}`)} <span className="opacity-60">{counts[c] ?? 0}</span>
            </Link>
          ))}
        </nav>
        {/* A plain GET form: filtering works without JavaScript. */}
        <form className="flex shrink-0 flex-wrap items-center gap-2">
          {category ? <input type="hidden" name="category" value={category} /> : null}
          <label htmlFor="date" className="text-sm text-muted">
            {t("vendors.availableOn")}
          </label>
          <input id="date" name="date" type="date" defaultValue={date ?? ""} className="h-10 rounded-[var(--radius-control)] border border-ink/15 bg-white px-3 text-sm" />
          <label htmlFor="city" className="sr-only">
            {t("vendors.city_")}
          </label>
          <select id="city" name="city" defaultValue={city ?? ""} className="h-10 rounded-[var(--radius-control)] border border-ink/15 bg-white px-3 text-sm">
            <option value="">{t("vendors.allCities")}</option>
            {VENDOR_CITIES.map((c) => (
              <option key={c} value={c}>
                {t(`vendors.city.${c}`)}
              </option>
            ))}
          </select>
          <button type="submit" className="h-10 rounded-[var(--radius-control)] border border-ink/15 bg-white px-4 text-sm hover:border-ink/30">
            {t("vendors.filter")}
          </button>
        </form>
      </div>

      {vendors.length === 0 ? (
        <p className="mt-10 rounded-[var(--radius-card)] border border-dashed border-ink/20 bg-white px-6 py-16 text-center text-muted">{t("vendors.empty")}</p>
      ) : (
        <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {vendors.map((v) => (
            <li key={v.id}>
              <VendorCard vendor={v} locale={locale} t={t} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
