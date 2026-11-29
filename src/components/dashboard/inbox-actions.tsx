"use client";

import { useTransition } from "react";
import { useI18n } from "@/lib/i18n/client";
import { moderateAction } from "@/modules/message/actions";

export function InboxActions({ id, status, favorite }: { id: string; status: "pending" | "approved" | "hidden"; favorite: boolean }) {
  const { t } = useI18n();
  const [pending, start] = useTransition();
  const run = (a: Parameters<typeof moderateAction>[1]) => start(async () => void (await moderateAction(id, a)));
  const btn = "h-8 rounded-md px-2.5 text-[13px] font-medium disabled:opacity-50";
  return (
    <div className="flex flex-wrap gap-1">
      {status !== "approved" ? (
        <button type="button" disabled={pending} onClick={() => run("approve")} className={`${btn} bg-success text-white hover:opacity-90`}>
          {t("inbox.approve")}
        </button>
      ) : null}
      {status !== "hidden" ? (
        <button type="button" disabled={pending} onClick={() => run("hide")} className={`${btn} border border-ink/15 bg-white hover:bg-ivory`}>
          {t("inbox.hide")}
        </button>
      ) : null}
      <button type="button" disabled={pending} aria-pressed={favorite} onClick={() => run(favorite ? "unfavorite" : "favorite")} className={`${btn} text-gold-ink hover:bg-gold/10`}>
        {favorite ? `★ ${t("inbox.unfavorite")}` : `☆ ${t("inbox.favorite")}`}
      </button>
      <a href={`/api/v1/messages/${id}/card.png`} className={`${btn} inline-flex items-center text-burgundy hover:bg-burgundy/5`}>
        {t("inbox.download")}
      </a>
      <button
        type="button"
        disabled={pending}
        onClick={() => confirm(t("inbox.confirmDelete")) && run("delete")}
        className={`${btn} text-danger hover:bg-danger/5`}
      >
        {t("inbox.delete")}
      </button>
    </div>
  );
}
