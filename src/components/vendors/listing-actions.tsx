"use client";

import { useState, useTransition } from "react";
import { useI18n } from "@/lib/i18n/client";
import { disconnectTelegramAction, setQuoteStatusAction, submitVendorAction } from "@/modules/vendor/actions";
import { Button } from "@/components/ui/button";

export function SubmitListingButton({ label, minPhotos }: { label: string; minPhotos: number }) {
  const { t } = useI18n();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button
        type="button"
        size="sm"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await submitVendorAction();
            setError(r.ok ? null : r.error === "photos" ? t("vendors.needPhotos", { min: minPhotos }) : r.error === "email" ? t("vendors.needEmail") : t("errors.generic"));
          })
        }
      >
        {label}
      </Button>
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function DisconnectTelegramButton() {
  const { t } = useI18n();
  const [pending, start] = useTransition();
  return (
    <Button type="button" size="sm" variant="ghost" disabled={pending} onClick={() => start(async () => void (await disconnectTelegramAction()))}>
      {t("vendors.tgDisconnect")}
    </Button>
  );
}

const QUOTE_ACTIONS = [
  ["replied", "vendors.markReplied"],
  ["booked", "vendors.markBooked"],
  ["declined", "vendors.markDeclined"],
] as const;

export function QuoteStatusButtons({ quoteId, status }: { quoteId: string; status: "new" | "replied" | "booked" | "declined" }) {
  const { t } = useI18n();
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-wrap gap-2" role="group">
      {QUOTE_ACTIONS.map(([s, label]) => (
        <button
          key={s}
          type="button"
          disabled={pending}
          aria-pressed={status === s}
          onClick={() => start(async () => void (await setQuoteStatusAction(quoteId, status === s ? "new" : s)))}
          className="h-8 rounded-full border border-ink/15 px-3 text-[13px] hover:border-ink/30 aria-pressed:border-burgundy aria-pressed:bg-burgundy aria-pressed:text-white disabled:opacity-50"
        >
          {t(label)}
        </button>
      ))}
    </div>
  );
}
