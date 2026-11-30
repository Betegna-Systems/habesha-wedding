"use client";

import { useMemo, useState, useTransition } from "react";
import { useI18n } from "@/lib/i18n/client";
import { toggleBusyDateAction } from "@/modules/vendor/actions";

type Busy = Record<string, "manual" | "booking">;
const pad = (n: number) => String(n).padStart(2, "0");
const key = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;

/**
 * Month grid of the vendor's busy days. Months are Gregorian (wedding dates are stored that way);
 * clicking a day toggles it, optimistically.
 */
export function BusyCalendar({ initial, today, months = 12 }: { initial: Busy; today: string; months?: number }) {
  const { t, locale } = useI18n();
  const [busy, setBusy] = useState<Busy>(initial);
  const [offset, setOffset] = useState(0);
  const [pending, start] = useTransition();
  const [ty, tm] = today.split("-").map(Number);
  const year = ty + Math.floor((tm - 1 + offset) / 12);
  const month = (tm - 1 + offset) % 12;
  const loc = locale === "am" ? "am-ET" : "en-GB";
  const title = new Intl.DateTimeFormat(loc, { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(year, month, 1)));
  const weekdays = useMemo(
    () => Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(loc, { weekday: "short", timeZone: "UTC" }).format(new Date(Date.UTC(2024, 0, 1 + i)))),
    [loc],
  );
  const first = (new Date(Date.UTC(year, month, 1)).getUTCDay() + 6) % 7; // Monday first
  const days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();

  function toggle(d: string) {
    const was = busy[d];
    setBusy((b) => {
      const next = { ...b };
      if (was) delete next[d];
      else next[d] = "manual";
      return next;
    });
    start(async () => {
      const r = await toggleBusyDateAction(d);
      if (!r.ok)
        setBusy((b) => {
          const next = { ...b };
          if (was) next[d] = was;
          else delete next[d];
          return next;
        });
    });
  }

  return (
    <div className="max-w-md">
      <div className="mb-3 flex items-center justify-between">
        <button type="button" disabled={offset === 0} onClick={() => setOffset((o) => o - 1)} aria-label={t("vendors.prevMonth")} className="h-9 w-9 rounded-full border border-ink/15 disabled:opacity-30">
          ‹
        </button>
        <p className="font-display text-xl" aria-live="polite">
          {title}
        </p>
        <button type="button" disabled={offset >= months - 1} onClick={() => setOffset((o) => o + 1)} aria-label={t("vendors.nextMonth")} className="h-9 w-9 rounded-full border border-ink/15 disabled:opacity-30">
          ›
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs text-muted" aria-hidden>
        {weekdays.map((w) => (
          <span key={w} className="py-1">
            {w}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {Array.from({ length: first }, (_, i) => (
          <span key={`e${i}`} />
        ))}
        {Array.from({ length: days }, (_, i) => {
          const d = key(year, month, i + 1);
          const state = busy[d];
          const past = d < today;
          return (
            <button
              key={d}
              type="button"
              disabled={past || pending}
              aria-pressed={!!state}
              aria-label={`${d}${state ? ` · ${state === "booking" ? t("vendors.bookedDay") : t("vendors.busy")}` : ""}`}
              onClick={() => toggle(d)}
              className={`aspect-square rounded-md text-sm tabular-nums transition-colors disabled:cursor-default ${
                state === "booking"
                  ? "bg-burgundy text-white"
                  : state
                    ? "bg-ink/80 text-white"
                    : past
                      ? "text-ink/25"
                      : "border border-line bg-white hover:border-burgundy"
              } ${d === today ? "ring-2 ring-gold" : ""}`}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
      <p className="mt-3 flex flex-wrap gap-4 text-xs text-muted">
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-3 w-3 rounded-sm bg-ink/80" /> {t("vendors.busy")}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-3 w-3 rounded-sm bg-burgundy" /> {t("vendors.bookedDay")}
        </span>
      </p>
    </div>
  );
}
