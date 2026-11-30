import { Suspense } from "react";
import { locale as rootLocale } from "next/root-params";
import { getTranslator, isLocale, type Locale, type Translate } from "@/lib/i18n";
import { requireUser } from "@/modules/identity";
import { getMyVendor, listQuotesForVendor, telegramConnectLink } from "@/modules/vendor/service";
import { MAX_VENDOR_PHOTOS, MIN_PHOTOS_TO_SUBMIT } from "@/modules/vendor/catalog";
import { telegramEnabled } from "@/modules/vendor/telegram";
import { BusinessTabs } from "@/components/vendors/business-tabs";
import { VendorProfileForm, type ProfileValues } from "@/components/vendors/profile-form";
import { PhotoManager } from "@/components/vendors/photo-manager";
import { DisconnectTelegramButton, SubmitListingButton } from "@/components/vendors/listing-actions";
import { buttonClass } from "@/components/ui/button";

export const metadata = { title: "My business" };

export default async function BusinessPage() {
  const l = await rootLocale();
  const locale = isLocale(l) ? l : "en";
  return (
    <div className="mx-auto max-w-5xl px-5 py-10">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-[var(--radius-card)] bg-white" />}>
        <Business locale={locale} />
      </Suspense>
    </div>
  );
}

async function Business({ locale }: { locale: Locale }) {
  const t = getTranslator(locale);
  const user = await requireUser(locale);
  const mine = await getMyVendor(user);

  if (!mine) {
    return (
      <>
        <h1 className="font-display text-3xl">{t("vendors.bizTitle")}</h1>
        <p className="mt-3 max-w-2xl text-[15px] text-muted">{t("vendors.bizIntro")}</p>
        <p className="mt-2 max-w-2xl text-sm text-muted">{t("vendors.bizSteps", { min: MIN_PHOTOS_TO_SUBMIT })}</p>
        <section className="mt-8 rounded-[var(--radius-card)] border border-line bg-white p-6">
          <VendorProfileForm isNew />
        </section>
      </>
    );
  }

  const { vendor, photos } = mine;
  const newRequests = (await listQuotesForVendor(user)).filter((q) => q.status === "new").length;
  const initial: ProfileValues = {
    name: vendor.name,
    category: vendor.category,
    cities: vendor.cities,
    description: vendor.description,
    priceFromEtb: vendor.priceFromSantim != null ? String(vendor.priceFromSantim / 100) : "",
    phone: vendor.phone,
    telegram: vendor.telegram ?? "",
    instagram: vendor.instagram ?? "",
    tiktok: vendor.tiktok ?? "",
    website: vendor.website ?? "",
    licenseNumber: vendor.licenseNumber ?? "",
    tin: vendor.tin ?? "",
  };

  return (
    <>
      <h1 className="font-display text-3xl">{vendor.name}</h1>
      <div className="mt-6">
        <BusinessTabs locale={locale} current="profile" t={t} newRequests={newRequests} />
      </div>
      <StatusBanner locale={locale} t={t} status={vendor.status} slug={vendor.slug} note={vendor.reviewNote} photoCount={photos.length} />

      <section className="mt-8 rounded-[var(--radius-card)] border border-line bg-white p-6">
        <h2 className="mb-4 text-lg font-semibold">{t("vendors.photosTitle")}</h2>
        <PhotoManager photos={photos} max={MAX_VENDOR_PHOTOS} />
      </section>

      <section className="mt-6 rounded-[var(--radius-card)] border border-line bg-white p-6">
        <h2 className="mb-1 text-lg font-semibold">{t("vendors.tgTitle")}</h2>
        <TelegramSection t={t} connected={!!vendor.telegramChatId} link={telegramEnabled() ? await telegramConnectLink(user) : null} />
      </section>

      <section className="mt-6 rounded-[var(--radius-card)] border border-line bg-white p-6">
        <VendorProfileForm initial={initial} isNew={false} />
      </section>
    </>
  );
}

function StatusBanner({ locale, t, status, slug, note, photoCount }: { locale: string; t: Translate; status: string; slug: string; note: string | null; photoCount: number }) {
  const tone =
    status === "approved" ? "border-success/25 bg-success/5" : status === "rejected" || status === "suspended" ? "border-danger/25 bg-danger/5" : "border-gold/40 bg-gold/10";
  return (
    <div className={`mt-6 flex flex-col gap-3 rounded-[var(--radius-card)] border px-5 py-4 sm:flex-row sm:items-center sm:justify-between ${tone}`}>
      <div className="space-y-1">
        <p className="text-[15px] font-medium">
          {t(`vendors.status.${status as "draft"}`)} ·{" "}
          <span className="font-normal">
            {status === "draft"
              ? t("vendors.bannerDraft", { min: MIN_PHOTOS_TO_SUBMIT })
              : status === "pending"
                ? t("vendors.bannerPending")
                : status === "approved"
                  ? t("vendors.bannerApproved")
                  : status === "rejected"
                    ? t("vendors.bannerRejected")
                    : t("vendors.bannerSuspended")}
          </span>
        </p>
        {note && (status === "rejected" || status === "suspended") ? <p className="text-sm">{t("vendors.reviewNote", { note })}</p> : null}
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-3">
        {status === "draft" || status === "rejected" ? (
          <SubmitListingButton label={status === "draft" ? t("vendors.submit") : t("vendors.resubmit")} minPhotos={MIN_PHOTOS_TO_SUBMIT} />
        ) : null}
        <a href={`/${locale}/vendors/${slug}`} className={buttonClass("secondary", "sm")}>
          {t("vendors.viewPublic")}
        </a>
      </div>
      {status === "draft" && photoCount < MIN_PHOTOS_TO_SUBMIT ? <span className="sr-only">{t("vendors.needPhotos", { min: MIN_PHOTOS_TO_SUBMIT })}</span> : null}
    </div>
  );
}

function TelegramSection({ t, connected, link }: { t: Translate; connected: boolean; link: string | null }) {
  if (!link && !connected) return <p className="text-sm text-muted">{t("vendors.tgUnavailable")}</p>;
  if (connected)
    return (
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-sm text-success">✓ {t("vendors.tgConnected")}</p>
        <DisconnectTelegramButton />
      </div>
    );
  return (
    <div className="flex flex-wrap items-center gap-4">
      <p className="text-sm text-muted">{t("vendors.tgHint")}</p>
      <a href={link!} target="_blank" rel="noopener" className={buttonClass("primary", "sm")}>
        {t("vendors.tgConnect")}
      </a>
    </div>
  );
}
