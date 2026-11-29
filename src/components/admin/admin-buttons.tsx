"use client";

import { useTransition } from "react";
import { reviewManualAction } from "@/modules/billing/actions";
import { resolveReportAction } from "@/modules/admin/actions";

const btn = "h-8 rounded-md px-3 text-[13px] font-medium disabled:opacity-50";

export function OrderReview({ orderId, approveLabel, rejectLabel }: { orderId: string; approveLabel: string; rejectLabel: string }) {
  const [pending, start] = useTransition();
  return (
    <div className="flex gap-2">
      <button type="button" disabled={pending} className={`${btn} bg-success text-white`} onClick={() => confirm(`${approveLabel}?`) && start(async () => void (await reviewManualAction(orderId, true)))}>
        {approveLabel}
      </button>
      <button type="button" disabled={pending} className={`${btn} border border-danger/30 text-danger`} onClick={() => confirm(`${rejectLabel}?`) && start(async () => void (await reviewManualAction(orderId, false)))}>
        {rejectLabel}
      </button>
    </div>
  );
}

export function ReportReview({ reportId, hideLabel, dismissLabel }: { reportId: string; hideLabel: string; dismissLabel: string }) {
  const [pending, start] = useTransition();
  return (
    <div className="flex gap-2">
      <button type="button" disabled={pending} className={`${btn} bg-danger text-white`} onClick={() => start(async () => void (await resolveReportAction(reportId, "hide")))}>
        {hideLabel}
      </button>
      <button type="button" disabled={pending} className={`${btn} border border-ink/15`} onClick={() => start(async () => void (await resolveReportAction(reportId, "dismiss")))}>
        {dismissLabel}
      </button>
    </div>
  );
}
