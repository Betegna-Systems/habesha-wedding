"use client";

import { useState } from "react";
import type { Messages } from "@/lib/i18n";

export function ReportButton({ messageId, labels }: { messageId: string; labels: Messages["wall"] }) {
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  const [reason, setReason] = useState("inappropriate");
  if (done) return <p className="text-xs text-[#6B6762]">{labels.reported}</p>;
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="text-xs text-[#6B6762] underline-offset-2 hover:underline">
        {labels.report}
      </button>
    );
  return (
    <form
      className="flex flex-wrap items-center gap-2 text-xs"
      onSubmit={async (e) => {
        e.preventDefault();
        const res = await fetch(`/api/v1/messages/${messageId}/report`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reason }) });
        if (res.ok || res.status === 429) setDone(true);
      }}
    >
      <label className="sr-only" htmlFor={`r-${messageId}`}>
        {labels.reportTitle}
      </label>
      <select id={`r-${messageId}`} value={reason} onChange={(e) => setReason(e.target.value)} className="rounded border border-[#282522]/20 bg-white px-2 py-1">
        <option value="inappropriate">{labels.reportInappropriate}</option>
        <option value="spam">{labels.reportSpam}</option>
        <option value="personal">{labels.reportPersonal}</option>
        <option value="other">{labels.reportOther}</option>
      </select>
      <button type="submit" className="rounded bg-[#282522] px-2.5 py-1 text-white">
        {labels.reportSend}
      </button>
    </form>
  );
}
