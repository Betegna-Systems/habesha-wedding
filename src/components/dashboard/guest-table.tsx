"use client";

import { useState, useTransition } from "react";
import QRCode from "qrcode";
import { useI18n } from "@/lib/i18n/client";
import { deleteGuestAction, regenerateInvitationAction } from "@/modules/guest/actions";

export type GuestRow = {
  id: string;
  name: string;
  phone: string | null;
  householdSize: number;
  url: string | null;
  opened: boolean;
  rsvpStatus: "attending" | "declined" | "maybe" | null;
  rsvpCount: number | null;
};

export function GuestTable({ guests, couple, weddingId }: { guests: GuestRow[]; couple: string; weddingId: string }) {
  const { t } = useI18n();
  return (
    <div className="overflow-x-auto rounded-[var(--radius-card)] border border-line bg-white">
      <table className="w-full min-w-[760px] text-left text-sm">
        <thead className="border-b border-line bg-ivory/60 text-muted">
          <tr>
            <th scope="col" className="px-4 py-3 font-medium">{t("guests.colGuest")}</th>
            <th scope="col" className="px-4 py-3 font-medium">{t("guests.colPeople")}</th>
            <th scope="col" className="px-4 py-3 font-medium">{t("guests.colStatus")}</th>
            <th scope="col" className="px-4 py-3 font-medium">{t("guests.colLink")}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {guests.map((g) => (
            <Row key={g.id} guest={g} couple={couple} weddingId={weddingId} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Row({ guest: g, couple, weddingId }: { guest: GuestRow; couple: string; weddingId: string }) {
  const { locale, t } = useI18n();
  const [pending, start] = useTransition();
  const [copied, setCopied] = useState(false);
  const [qr, setQr] = useState<string | null>(null);

  const status =
    g.rsvpStatus === "attending"
      ? { label: `${t("rsvp.attending")} · ${g.rsvpCount}`, cls: "bg-success/10 text-success" }
      : g.rsvpStatus === "declined"
        ? { label: t("rsvp.declined"), cls: "bg-danger/10 text-danger" }
        : g.rsvpStatus === "maybe"
          ? { label: t("rsvp.maybe"), cls: "bg-gold/20 text-gold-ink" }
          : { label: t("guests.notAnswered"), cls: "bg-ink/5 text-muted" };

  const text = t("guests.shareText", { couple });
  const action = "inline-flex h-8 items-center rounded-md px-2 text-[13px] font-medium text-burgundy hover:bg-burgundy/5 disabled:opacity-50";

  return (
    <tr className="align-top">
      <td className="px-4 py-3">
        <p className="font-medium">{g.name}</p>
        {g.phone ? <p className="tabular-nums text-muted">{g.phone}</p> : null}
      </td>
      <td className="px-4 py-3 tabular-nums">{g.householdSize}</td>
      <td className="px-4 py-3">
        <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${status.cls}`}>{status.label}</span>
        <p className="mt-1.5 text-xs text-muted">{g.opened ? t("guests.opened") : t("guests.notOpened")}</p>
      </td>
      <td className="px-4 py-3">
        {g.url ? (
          <>
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                className={action}
                onClick={async () => {
                  await navigator.clipboard.writeText(g.url!);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                }}
              >
                {copied ? t("guests.copied") : t("guests.copy")}
              </button>
              <a className={action} target="_blank" rel="noopener" href={`https://t.me/share/url?url=${encodeURIComponent(g.url)}&text=${encodeURIComponent(text)}`}>
                {t("guests.telegram")}
              </a>
              {g.phone ? (
                <a className={action} href={`sms:${g.phone}?body=${encodeURIComponent(`${text} ${g.url}`)}`}>
                  {t("guests.sms")}
                </a>
              ) : null}
              <button
                type="button"
                className={action}
                aria-expanded={!!qr}
                onClick={async () => setQr(qr ? null : await QRCode.toString(g.url!, { type: "svg", margin: 1, color: { dark: "#282522", light: "#FFFFFF" } }))}
              >
                {t("guests.qr")}
              </button>
              <a className={action} href={`/api/v1/weddings/${weddingId}/print.pdf?guest=${g.id}&lang=${locale}`}>
                {t("print.printOne")}
              </a>
              <button
                type="button"
                className={action}
                disabled={pending}
                onClick={() => {
                  if (confirm(t("guests.confirmNewLink", { name: g.name }))) start(async () => void (await regenerateInvitationAction(g.id)));
                }}
              >
                {t("guests.newLink")}
              </button>
              <button
                type="button"
                className={`${action} text-danger hover:bg-danger/5`}
                disabled={pending}
                onClick={() => {
                  if (confirm(t("guests.confirmDelete", { name: g.name }))) start(async () => void (await deleteGuestAction(g.id)));
                }}
              >
                {t("guests.delete")}
              </button>
            </div>
            {qr ? (
              <div className="mt-2 w-36 rounded-md border border-line p-1" role="img" aria-label={`QR: ${g.name}`} dangerouslySetInnerHTML={{ __html: qr }} />
            ) : null}
          </>
        ) : null}
      </td>
    </tr>
  );
}
