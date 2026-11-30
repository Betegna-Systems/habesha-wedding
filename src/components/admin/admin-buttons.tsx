"use client";

import { useTransition } from "react";
import { reviewManualAction } from "@/modules/billing/actions";
import { resolveReportAction } from "@/modules/admin/actions";
import { reviewVendorAction, sampleVendorsAction, setReviewStatusAction } from "@/modules/vendor/actions";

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

export function VendorReview({
  vendorId,
  status,
  labels,
}: {
  vendorId: string;
  status: string;
  labels: { approve: string; reject: string; suspend: string; reasonPrompt: string };
}) {
  const [pending, start] = useTransition();
  const run = (decision: "approve" | "reject" | "suspend") => {
    let note = "";
    if (decision !== "approve") {
      const answer = prompt(labels.reasonPrompt);
      if (answer === null) return;
      note = answer;
    }
    start(async () => void (await reviewVendorAction(vendorId, decision, note)));
  };
  return (
    <div className="flex flex-wrap gap-2">
      {status !== "approved" && status !== "draft" ? (
        <button type="button" disabled={pending} className={`${btn} bg-success text-white`} onClick={() => run("approve")}>
          {labels.approve}
        </button>
      ) : null}
      {status === "pending" ? (
        <button type="button" disabled={pending} className={`${btn} border border-danger/30 text-danger`} onClick={() => run("reject")}>
          {labels.reject}
        </button>
      ) : null}
      {status === "approved" ? (
        <button type="button" disabled={pending} className={`${btn} border border-danger/30 text-danger`} onClick={() => run("suspend")}>
          {labels.suspend}
        </button>
      ) : null}
    </div>
  );
}

export function SampleVendorButtons({ hasSamples, labels }: { hasSamples: boolean; labels: { add: string; remove: string; confirm: string } }) {
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" disabled={pending} className={`${btn} border border-ink/15 bg-white`} onClick={() => start(async () => void (await sampleVendorsAction("add")))}>
        {pending ? "…" : labels.add}
      </button>
      {hasSamples ? (
        <button
          type="button"
          disabled={pending}
          className={`${btn} border border-danger/30 text-danger`}
          onClick={() => {
            if (confirm(labels.confirm)) start(async () => void (await sampleVendorsAction("remove")));
          }}
        >
          {labels.remove}
        </button>
      ) : null}
    </div>
  );
}

export function ReviewModeration({ reviewId, status, labels }: { reviewId: string; status: "visible" | "hidden"; labels: { hide: string; show: string } }) {
  const [pending, start] = useTransition();
  const next = status === "visible" ? "hidden" : "visible";
  return (
    <button
      type="button"
      disabled={pending}
      className={`${btn} ${status === "visible" ? "border border-danger/30 text-danger" : "border border-ink/15"}`}
      onClick={() => start(async () => void (await setReviewStatusAction(reviewId, next)))}
    >
      {status === "visible" ? labels.hide : labels.show}
    </button>
  );
}
