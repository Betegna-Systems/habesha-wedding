import type { CSSProperties, ReactNode } from "react";
import { formatTime, formatWeddingDate, localToInstant, type Locale } from "@/lib/dates";
import type { Messages } from "@/lib/i18n";
import type { WeddingConfig } from "@/modules/template/config";

export type TemplateProps = {
  config: WeddingConfig;
  locale: Locale;
  labels: Messages["wedding"];
  /** Interactive parts the page injects; templates only decide where they sit. */
  slots?: { countdown?: ReactNode; rsvp?: ReactNode; footer?: ReactNode };
  /** "preview" renders inside the editor frame: no full-viewport heights. */
  mode?: "page" | "preview";
};

/** decor = ornaments/borders; ink = a darker shade that passes AA contrast as text on ivory/white. */
export const accents: Record<WeddingConfig["accent"], { decor: string; ink: string; soft: string }> = {
  gold: { decor: "#C6A46A", ink: "#7A5C25", soft: "#F3EBDD" },
  burgundy: { decor: "#8C2E4E", ink: "#641C35", soft: "#F4E6EA" },
  emerald: { decor: "#3F8A6F", ink: "#1F5C4A", soft: "#E3F0EA" },
  charcoal: { decor: "#77736E", ink: "#282522", soft: "#EDEBE8" },
};

export const accentStyle = (accent: WeddingConfig["accent"]): CSSProperties =>
  ({
    "--accent": accents[accent].decor,
    "--accent-ink": accents[accent].ink,
    "--accent-soft": accents[accent].soft,
  }) as CSSProperties;

export function weddingDateLines(config: WeddingConfig, locale: Locale) {
  const instant = localToInstant(config.date, config.time);
  return {
    dates: formatWeddingDate(instant, locale, config.calendar),
    time: formatTime(instant, locale),
    receptionTime: config.receptionTime ? formatTime(localToInstant(config.date, config.receptionTime), locale) : "",
  };
}

export function MapLink({ href, label, className }: { href: string; label: string; className?: string }) {
  if (!href) return null;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
      {label}
      <span aria-hidden="true"> ↗</span>
    </a>
  );
}

export function timeLabel(hhmm: string, locale: Locale, date: string) {
  return formatTime(localToInstant(date, hhmm), locale);
}
