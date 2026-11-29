import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { locale as rootLocale } from "next/root-params";
import { getTranslator, isLocale, type Locale } from "@/lib/i18n";
import { requireUser } from "@/modules/identity";
import { listGuests } from "@/modules/guest/service";
import { WeddingNotFoundError, getWeddingForActor } from "@/modules/wedding/service";
import { WeddingTabs } from "@/components/dashboard/wedding-tabs";
import { AddGuestForm, PasteGuestsForm } from "@/components/dashboard/guest-forms";
import { GuestTable } from "@/components/dashboard/guest-table";

export const metadata = { title: "Guests" };

export default async function GuestsPage({ params }: PageProps<"/[locale]/dashboard/weddings/[id]/guests">) {
  const l = await rootLocale();
  const locale = isLocale(l) ? l : "en";
  return (
    <div className="mx-auto max-w-6xl px-5 py-10">
      <Suspense fallback={<div className="h-64 animate-pulse rounded-[var(--radius-card)] bg-white" />}>
        <Guests locale={locale} params={params} />
      </Suspense>
    </div>
  );
}

async function Guests({ locale, params }: { locale: Locale; params: PageProps<"/[locale]/dashboard/weddings/[id]/guests">["params"] }) {
  const t = getTranslator(locale);
  const user = await requireUser(locale);
  const { id } = await params;
  let wedding, rows;
  try {
    wedding = await getWeddingForActor(user, id, "viewer");
    rows = await listGuests(user, id);
  } catch (e) {
    if (e instanceof WeddingNotFoundError) notFound();
    throw e;
  }
  const base = process.env.APP_URL ?? "http://localhost:3000";
  const couple = `${wedding.config.brideName} & ${wedding.config.groomName}`;
  const guests = rows.map((g) => ({
    id: g.id,
    name: g.name,
    phone: g.phone,
    householdSize: g.householdSize,
    url: g.token ? `${base}/i/${g.token}` : null,
    opened: !!g.firstOpenedAt,
    rsvpStatus: g.rsvpStatus,
    rsvpCount: g.rsvpCount,
  }));
  const people = guests.reduce((s, g) => s + g.householdSize, 0);
  const opened = guests.filter((g) => g.opened).length;

  return (
    <>
      <Link href={`/${locale}/dashboard`} className="text-sm text-muted hover:text-ink">
        ← {t("editor.back")}
      </Link>
      <h1 className="mt-4 font-display text-3xl">{couple}</h1>
      <div className="mt-6">
        <WeddingTabs locale={locale} weddingId={id} current="guests" t={t} />
      </div>

      {wedding.status !== "published" ? (
        <p className="mt-6 rounded-[var(--radius-control)] border border-gold/40 bg-gold/10 px-4 py-3 text-sm text-gold-ink">{t("guests.publishFirst")}</p>
      ) : null}

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <section className="rounded-[var(--radius-card)] border border-line bg-white p-6">
          <h2 className="mb-5 text-lg font-semibold">{t("guests.addTitle")}</h2>
          <AddGuestForm weddingId={id} />
        </section>
        <section className="rounded-[var(--radius-card)] border border-line bg-white p-6">
          <PasteGuestsForm weddingId={id} />
        </section>
      </div>

      <div className="mt-10">
        {guests.length === 0 ? (
          <p className="rounded-[var(--radius-card)] border border-dashed border-ink/20 bg-white px-6 py-12 text-center text-muted">{t("guests.empty")}</p>
        ) : (
          <>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted">{t("guests.summary", { guests: guests.length, people, opened })}</p>
              {guests.length <= 200 ? (
                <a href={`/api/v1/weddings/${id}/print.pdf?guests=all&lang=${locale}`} className="text-sm font-medium text-burgundy underline-offset-4 hover:underline">
                  {t("print.pdfAll")}
                </a>
              ) : (
                <span className="text-sm text-muted">{t("print.tooMany")}</span>
              )}
            </div>
            <GuestTable guests={guests} couple={couple} weddingId={id} />
            <p className="mt-3 text-xs text-muted">{t("guests.openedNote")}</p>
          </>
        )}
      </div>
    </>
  );
}
