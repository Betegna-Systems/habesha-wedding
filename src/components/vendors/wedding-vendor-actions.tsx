"use client";

import { useTransition } from "react";
import { useI18n } from "@/lib/i18n/client";
import { updateWeddingVendorAction } from "@/modules/vendor/actions";

export function WeddingVendorActions({
  weddingId,
  vendorId,
  status,
  showOnPage,
  canEdit,
}: {
  weddingId: string;
  vendorId: string;
  status: "shortlisted" | "booked";
  showOnPage: boolean;
  canEdit: boolean;
}) {
  const { t } = useI18n();
  const [pending, start] = useTransition();
  if (!canEdit) return null;
  const run = (change: Parameters<typeof updateWeddingVendorAction>[2]) => start(async () => void (await updateWeddingVendorAction(weddingId, vendorId, change)));
  const btn = "h-8 rounded-md px-3 text-[13px] font-medium disabled:opacity-50";
  return (
    <div className="flex flex-wrap items-center gap-2">
      {status === "shortlisted" ? (
        <button type="button" disabled={pending} className={`${btn} bg-burgundy text-white hover:bg-burgundy-hover`} onClick={() => run({ status: "booked" })}>
          {t("vendors.markAsBooked")}
        </button>
      ) : (
        <>
          <label className="flex items-center gap-2 text-[13px]">
            <input type="checkbox" checked={showOnPage} disabled={pending} onChange={(e) => run({ showOnPage: e.target.checked })} className="accent-burgundy" />
            {t("vendors.showOnPage")}
          </label>
          <button type="button" disabled={pending} className={`${btn} border border-ink/15 hover:bg-ink/5`} onClick={() => run({ status: "shortlisted" })}>
            {t("vendors.unbook")}
          </button>
        </>
      )}
      <button type="button" disabled={pending} className={`${btn} text-danger hover:bg-danger/5`} onClick={() => run({ remove: true })}>
        {t("vendors.remove")}
      </button>
    </div>
  );
}
