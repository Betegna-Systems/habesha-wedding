"use client";

import { useState, useTransition } from "react";
import { useI18n } from "@/lib/i18n/client";
import { replyReviewAction, reportReviewAction } from "@/modules/vendor/actions";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/field";

/** The vendor's one public reply, and a way to flag a review for an admin. */
export function ReviewReply({ reviewId, canReply, reported }: { reviewId: string; canReply: boolean; reported: boolean }) {
  const { t } = useI18n();
  const [text, setText] = useState("");
  const [pending, start] = useTransition();
  const [error, setError] = useState(false);
  return (
    <div className="mt-3 space-y-3">
      {canReply ? (
        <div className="space-y-2">
          <label className="block">
            <span className="mb-1 block text-sm font-medium">{t("vendors.replyLabel")}</span>
            <Textarea rows={2} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} />
          </label>
          <Button
            type="button"
            size="sm"
            disabled={pending || text.trim().length < 2}
            onClick={() => start(async () => setError(!(await replyReviewAction(reviewId, text)).ok))}
          >
            {t("vendors.sendReply")}
          </Button>
          {error ? <p role="alert" className="text-sm text-danger">{t("errors.generic")}</p> : null}
        </div>
      ) : null}
      {reported ? (
        <p className="text-xs text-muted">{t("vendors.reported")}</p>
      ) : (
        <button
          type="button"
          disabled={pending}
          className="text-xs text-muted underline-offset-4 hover:text-danger hover:underline"
          onClick={() => {
            const reason = prompt(t("vendors.reportPrompt"));
            if (reason !== null) start(async () => void (await reportReviewAction(reviewId, reason)));
          }}
        >
          {t("vendors.report")}
        </button>
      )}
    </div>
  );
}
