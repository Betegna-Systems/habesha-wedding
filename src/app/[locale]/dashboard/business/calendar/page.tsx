import { Suspense } from "react";
import { locale as rootLocale } from "next/root-params";
import { getTranslator, isLocale, type Locale } from "@/lib/i18n";
import { todayInAddis } from "@/lib/dates";
import { requireUser } from "@/modules/identity";
import { busyDates } from "@/modules/vendor/calendar";
import { BusinessShell } from "@/components/vendors/business-shell";
import { BusyCalendar } from "@/components/vendors/busy-calendar";

export const metadata = { title: "Calendar" };

export default async function CalendarPage() {
  const l = await rootLocale();
  const locale = isLocale(l) ? l : "en";
  return (
    <div className="mx-auto max-w-5xl px-5 py-10">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-[var(--radius-card)] bg-white" />}>
        <Calendar locale={locale} />
      </Suspense>
    </div>
  );
}

async function Calendar({ locale }: { locale: Locale }) {
  const t = getTranslator(locale);
  const user = await requireUser(locale);
  const today = todayInAddis();
  const [y, m] = today.split("-").map(Number);
  const to = `${y + 1}-${String(m).padStart(2, "0")}-31`;
  return (
    <BusinessShell locale={locale} t={t} user={user} current="calendar">
      {async () => {
        const rows = await busyDates(user, `${today.slice(0, 7)}-01`, to);
        return (
          <section className="mt-8 rounded-[var(--radius-card)] border border-line bg-white p-6">
            <h2 className="text-lg font-semibold">{t("vendors.calendarTitle")}</h2>
            <p className="mb-6 mt-1 max-w-2xl text-sm text-muted">{t("vendors.calendarHint")}</p>
            <BusyCalendar initial={Object.fromEntries(rows.map((r) => [r.date, r.source as "manual" | "booking"]))} today={today} />
          </section>
        );
      }}
    </BusinessShell>
  );
}
