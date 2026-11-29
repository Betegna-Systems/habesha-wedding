"use client";

import { useActionState, useState } from "react";
import type { Messages } from "@/lib/i18n";
import { submitRsvpAction, type RsvpState } from "@/modules/rsvp/actions";

export type RsvpLabels = Messages["rsvp"];
export type ExistingRsvp = {
  guestName: string;
  phone: string | null;
  status: "attending" | "declined" | "maybe";
  attendeeCount: number;
  companionNames: string | null;
  message: string | null;
};

const input =
  "w-full rounded-md border border-[#282522]/15 bg-white px-3.5 py-2.5 text-[15px] text-[#282522] focus:border-[var(--accent-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/25 aria-[invalid=true]:border-[#A1302F]";

/**
 * Guest RSVP form. Works without JavaScript (plain form post to a server action).
 * `demo` renders the same form but never submits, for the clearly-labelled demo page.
 */
export function RsvpForm({
  slug,
  labels,
  existing,
  demo = false,
  invite,
  defaults,
}: {
  slug: string;
  labels: RsvpLabels;
  existing?: ExistingRsvp | null;
  demo?: boolean;
  /** Personal invitation token: the answer is recorded against that guest. */
  invite?: string;
  defaults?: { guestName: string; attendeeCount: number };
}) {
  const [state, action, pending] = useActionState<RsvpState, FormData>(submitRsvpAction, { status: "idle" });
  const [status, setStatus] = useState(existing?.status ?? "attending");
  const [editing, setEditing] = useState(false);
  const fe = state.fieldErrors ?? {};

  if (state.status === "saved" && !editing) {
    return (
      <div role="status" className="space-y-3 text-center">
        <p className="font-display text-xl">{state.updated ? labels.thanksUpdated : labels.thanks.replace("{name}", state.name ?? "")}</p>
        <p className="text-sm text-[#5E5A55]">{labels.change}</p>
        <button type="button" onClick={() => setEditing(true)} className="text-sm font-medium text-[var(--accent-ink)] underline underline-offset-4">
          {labels.update}
        </button>
      </div>
    );
  }

  const options: Array<["attending" | "declined" | "maybe", string]> = [
    ["attending", labels.attending],
    ["declined", labels.declined],
    ["maybe", labels.maybe],
  ];

  return (
    <form action={demo ? undefined : action} onSubmit={demo ? (e) => e.preventDefault() : () => setEditing(false)} className="space-y-5 text-left">
      <input type="hidden" name="slug" value={slug} />
      {invite ? <input type="hidden" name="invite" value={invite} /> : null}
      {state.error === "rateLimited" || state.error === "closed" ? (
        <p role="alert" className="text-sm text-[#A1302F]">
          {state.error === "rateLimited" ? labels.rateLimited : labels.closed}
        </p>
      ) : null}

      <div>
        <label htmlFor="rsvp-name" className="mb-1.5 block text-sm font-medium">
          {labels.name}
        </label>
        <input id="rsvp-name" name="guestName" required maxLength={80} autoComplete="name" defaultValue={existing?.guestName ?? defaults?.guestName} className={input} aria-invalid={!!fe.guestName} />
      </div>

      <fieldset>
        <legend className="sr-only">{labels.answer}</legend>
        <div className="grid gap-2">
          {options.map(([value, label]) => (
            <label
              key={value}
              className={`flex cursor-pointer items-center gap-3 rounded-md border px-4 py-3 text-[15px] transition-colors ${
                status === value ? "border-[var(--accent-ink)] bg-[var(--accent-soft)]" : "border-[#282522]/15 bg-white"
              }`}
            >
              <input type="radio" name="status" value={value} checked={status === value} onChange={() => setStatus(value)} className="accent-[var(--accent-ink)]" />
              {label}
            </label>
          ))}
        </div>
      </fieldset>

      {status !== "declined" ? (
        <>
          <div>
            <label htmlFor="rsvp-count" className="mb-1.5 block text-sm font-medium">
              {labels.count}
            </label>
            <input id="rsvp-count" name="attendeeCount" type="number" inputMode="numeric" min={1} max={20} defaultValue={existing?.attendeeCount || defaults?.attendeeCount || 1} className={`${input} w-28`} aria-invalid={!!fe.attendeeCount} />
          </div>
          <div>
            <label htmlFor="rsvp-companions" className="mb-1.5 block text-sm font-medium">
              {labels.companions}
            </label>
            <input id="rsvp-companions" name="companionNames" maxLength={300} defaultValue={existing?.companionNames ?? ""} className={input} />
          </div>
        </>
      ) : null}

      <div>
        <label htmlFor="rsvp-phone" className="mb-1.5 block text-sm font-medium">
          {labels.phone}
        </label>
        <input id="rsvp-phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" maxLength={20} defaultValue={existing?.phone ?? ""} className={input} aria-invalid={!!fe.phone} />
      </div>
      <div>
        <label htmlFor="rsvp-message" className="mb-1.5 block text-sm font-medium">
          {labels.message}
        </label>
        <textarea id="rsvp-message" name="message" rows={3} maxLength={500} defaultValue={existing?.message ?? ""} className={input} />
      </div>

      <button
        type="submit"
        disabled={pending || demo}
        className="w-full rounded-md bg-[var(--accent-ink)] px-5 py-3 text-[15px] font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-60"
      >
        {existing ? labels.update : labels.submit}
      </button>
    </form>
  );
}
