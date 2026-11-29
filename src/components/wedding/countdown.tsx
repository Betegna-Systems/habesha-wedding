"use client";

import { useEffect, useState } from "react";
import type { Messages } from "@/lib/i18n";

type Parts = { days: number; hours: number; minutes: number } | "today" | "past";

function remaining(target: number, now: number): Parts {
  const diff = target - now;
  if (diff <= 0) return diff > -12 * 3_600_000 ? "today" : "past";
  const minutes = Math.floor(diff / 60_000);
  return { days: Math.floor(minutes / 1440), hours: Math.floor((minutes % 1440) / 60), minutes: minutes % 60 };
}

/** Renders after hydration only, so server and client HTML always match. */
export function Countdown({ targetIso, labels }: { targetIso: string; labels: Messages["wedding"] }) {
  const target = Date.parse(targetIso);
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const id = setInterval(tick, 30_000);
    return () => clearInterval(id);
  }, []);

  const parts = now === null ? null : remaining(target, now);
  const cells: Array<[string, string]> =
    parts && typeof parts === "object"
      ? [
          [String(parts.days), labels.countdownDays],
          [String(parts.hours).padStart(2, "0"), labels.countdownHours],
          [String(parts.minutes).padStart(2, "0"), labels.countdownMinutes],
        ]
      : [
          ["–", labels.countdownDays],
          ["–", labels.countdownHours],
          ["–", labels.countdownMinutes],
        ];

  if (parts === "today" || parts === "past") {
    return (
      <p className="text-center font-display text-2xl text-[var(--accent-ink)]">
        {parts === "today" ? labels.countdownDone : labels.countdownPast}
      </p>
    );
  }

  return (
    <div className="mx-auto grid max-w-sm grid-cols-3 gap-3" role="timer" aria-live="off">
      {cells.map(([value, label]) => (
        <div key={label} className="border border-[var(--accent)]/40 bg-white/60 px-2 py-4 text-center">
          <span className="block font-display text-3xl tabular-nums text-[var(--accent-ink)] sm:text-4xl">{value}</span>
          <span className="mt-1 block text-[11px] uppercase tracking-[0.2em] text-[#5E5A55]">{label}</span>
        </div>
      ))}
    </div>
  );
}
