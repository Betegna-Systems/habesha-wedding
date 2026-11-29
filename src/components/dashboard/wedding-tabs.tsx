import Link from "next/link";
import type { Translate } from "@/lib/i18n";

export function WeddingTabs({
  locale,
  weddingId,
  current,
  t,
  pending = 0,
}: {
  locale: string;
  weddingId: string;
  current: "editor" | "guests" | "rsvps" | "messages";
  t: Translate;
  pending?: number;
}) {
  const tabs = [
    { key: "editor", href: `/${locale}/dashboard/weddings/${weddingId}`, label: t("guests.tabEditor") },
    { key: "guests", href: `/${locale}/dashboard/weddings/${weddingId}/guests`, label: t("guests.tabGuests") },
    { key: "rsvps", href: `/${locale}/dashboard/weddings/${weddingId}/rsvps`, label: t("guests.tabRsvps") },
    { key: "messages", href: `/${locale}/dashboard/weddings/${weddingId}/messages`, label: t("inbox.tab") },
  ] as const;
  return (
    <nav aria-label="Wedding" className="flex gap-1 border-b border-line">
      {tabs.map((tab) => (
        <Link
          key={tab.key}
          href={tab.href}
          aria-current={current === tab.key ? "page" : undefined}
          className={`-mb-px border-b-2 px-4 py-2.5 text-[15px] ${
            current === tab.key ? "border-burgundy font-medium text-ink" : "border-transparent text-muted hover:text-ink"
          }`}
        >
          {tab.label}
          {tab.key === "messages" && pending > 0 ? (
            <span className="ml-2 rounded-full bg-burgundy px-1.5 py-0.5 text-[11px] font-medium text-white">{pending}</span>
          ) : null}
        </Link>
      ))}
    </nav>
  );
}
