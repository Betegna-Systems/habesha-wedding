"use client";

import { useActionState, useState } from "react";
import { useI18n } from "@/lib/i18n/client";
import { createReviewAction, type ReviewFormState } from "@/modules/vendor/actions";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/field";

/** A couple's review of a vendor they booked (shown after the wedding day). */
export function ReviewForm({ weddingId, vendorId, vendorName }: { weddingId: string; vendorId: string; vendorName: string }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(0);
  const [state, action, pending] = useActionState<ReviewFormState, FormData>(createReviewAction, { status: "idle" });
  if (state.status === "posted") return <p role="status" className="text-sm text-success">✓ {t("vendors.reviewPosted")}</p>;
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="h-8 rounded-md border border-gold/60 bg-gold/10 px-3 text-[13px] font-medium text-gold-ink hover:bg-gold/20">
        ★ {t("vendors.writeReview")}
      </button>
    );
  return (
    <form key={state.at ?? 0} action={action} className="w-full space-y-3 rounded-[var(--radius-control)] border border-line bg-ivory/50 p-4">
      <input type="hidden" name="weddingId" value={weddingId} />
      <input type="hidden" name="vendorId" value={vendorId} />
      <fieldset>
        <legend className="mb-1 text-sm font-medium">
          {t("vendors.reviewRating")} · {vendorName}
        </legend>
        <div className="flex gap-1" role="radiogroup">
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className="cursor-pointer text-3xl leading-none">
              <input type="radio" name="rating" value={n} checked={rating === n} onChange={() => setRating(n)} className="sr-only" aria-label={t("vendors.stars", { n })} />
              <span aria-hidden className={n <= rating ? "text-gold" : "text-ink/20 hover:text-gold/60"}>
                ★
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <label className="block">
        <span className="mb-1 block text-sm font-medium">{t("vendors.reviewBody")}</span>
        <Textarea name="body" rows={3} maxLength={1500} required placeholder={t("vendors.reviewPlaceholder")} />
      </label>
      {state.status === "error" ? (
        <p role="alert" className="text-sm text-danger">
          {state.error === "invalid"
            ? t("vendors.reviewInvalid")
            : state.error === "tooEarly"
              ? t("vendors.reviewAfterWedding")
              : state.error === "exists"
                ? t("vendors.reviewExists")
                : t("errors.generic")}
        </p>
      ) : null}
      <Button type="submit" size="sm" disabled={pending || rating === 0}>
        {t("vendors.sendReview")}
      </Button>
    </form>
  );
}
