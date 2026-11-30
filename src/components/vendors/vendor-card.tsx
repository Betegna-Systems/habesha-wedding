import Link from "next/link";
import type { Translate } from "@/lib/i18n";
import { formatEtbPrice, type VendorCategory, type VendorCity } from "@/modules/vendor/catalog";
import type { VendorCard as Vendor } from "@/modules/vendor/service";

export function VendorCard({ vendor, locale, t }: { vendor: Vendor; locale: string; t: Translate }) {
  const cities = vendor.cities.map((c) => t(`vendors.city.${c as VendorCity}`));
  return (
    <Link
      href={`/${locale}/vendors/${vendor.slug}`}
      className="group block overflow-hidden rounded-[var(--radius-card)] border border-line bg-white transition-shadow hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-burgundy"
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-ivory">
        {vendor.coverId ? (
          // eslint-disable-next-line @next/next/no-img-element -- our own /media route serves sized WebP already
          <img src={`/media/${vendor.coverId}?w=600`} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />
        ) : null}
        {vendor.isSample ? <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-xs font-medium text-ink shadow-sm">{t("vendors.sampleBadge")}</span> : null}
      </div>
      <div className="space-y-1 p-4">
        <p className="text-[13px] font-medium uppercase tracking-wide text-gold-ink">{t(`vendors.cat.${vendor.category}`)}</p>
        <h3 className="font-display text-xl leading-snug text-ink">{vendor.name}</h3>
        <p className="text-sm text-muted">{cities.slice(0, 3).join(" · ")}{cities.length > 3 ? " …" : ""}</p>
        <p className="pt-1 text-[15px] font-medium text-ink">
          {vendor.priceFromSantim != null ? t("vendors.fromPrice", { price: formatEtbPrice(vendor.priceFromSantim, locale) }) : t("vendors.askPrice")}
        </p>
      </div>
    </Link>
  );
}

export const categoryLabel = (t: Translate, c: string) => t(`vendors.cat.${c as VendorCategory}`);
export const cityLabel = (t: Translate, c: string) => t(`vendors.city.${c as VendorCity}`);
