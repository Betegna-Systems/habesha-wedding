import Link from "next/link";
import type { Translate } from "@/lib/i18n";

export function BusinessTabs({ locale, current, t, newRequests }: { locale: string; current: "profile" | "requests" | "plan" | "calendar" | "reviews"; t: Translate; newRequests: number }) {
  const tabs = [
    { key: "profile", href: `/${locale}/dashboard/business`, label: t("vendors.tabProfile") },
    { key: "requests", href: `/${locale}/dashboard/business/requests`, label: t("vendors.tabRequests") },
    { key: "calendar", href: `/${locale}/dashboard/business/calendar`, label: t("vendors.tabCalendar") },
    { key: "reviews", href: `/${locale}/dashboard/business/reviews`, label: t("vendors.tabReviews") },
    { key: "plan", href: `/${locale}/dashboard/business/plan`, label: t("vendors.tabPlan") },
  ] as const;
  return (
    <nav aria-label={t("vendors.bizTitle")} className="flex gap-1 overflow-x-auto border-b border-line [scrollbar-width:none]">
      {tabs.map((tab) => (
        <Link
          key={tab.key}
          href={tab.href}
          aria-current={current === tab.key ? "page" : undefined}
          className={`-mb-px shrink-0 whitespace-nowrap border-b-2 px-4 py-2.5 text-[15px] ${current === tab.key ? "border-burgundy font-medium text-ink" : "border-transparent text-muted hover:text-ink"}`}
        >
          {tab.label}
          {tab.key === "requests" && newRequests > 0 ? (
            <span className="ml-2 rounded-full bg-burgundy px-1.5 py-0.5 text-[11px] font-medium text-white">{newRequests}</span>
          ) : null}
        </Link>
      ))}
    </nav>
  );
}
