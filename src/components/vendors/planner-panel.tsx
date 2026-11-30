"use client";

import { useActionState, useState, useTransition } from "react";
import Link from "next/link";
import { useI18n } from "@/lib/i18n/client";
import { requestQuoteAction, shortlistAction, type QuoteFormState } from "@/modules/vendor/actions";
import { VENDOR_CITIES } from "@/modules/vendor/catalog";
import { Button, LinkButton } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";

export type PlannerWedding = { id: string; couple: string; date: string; guestPeople: number; saved: string | null; quoted: string | null; busy: boolean };

/** "Save to my wedding" + "Ask for a quote" on a vendor's public page. */
export function PlannerPanel({
  vendorId,
  vendorName,
  vendorCities,
  weddings,
  user,
  loginHref,
  registerHref,
}: {
  vendorId: string;
  vendorName: string;
  vendorCities: string[];
  weddings: PlannerWedding[] | null;
  user: { fullName: string } | null;
  loginHref: string;
  registerHref: string;
}) {
  const { t, locale } = useI18n();
  const [weddingId, setWeddingId] = useState(weddings?.[0]?.id ?? "");
  const wedding = weddings?.find((w) => w.id === weddingId);

  if (!user || !weddings) {
    return (
      <div className="space-y-3">
        <p className="text-[15px] text-muted">{t("vendors.loginPrompt")}</p>
        <div className="flex flex-wrap gap-2">
          <LinkButton href={loginHref} size="sm">
            {t("vendors.login")}
          </LinkButton>
          <LinkButton href={registerHref} size="sm" variant="secondary">
            {t("vendors.register")}
          </LinkButton>
        </div>
      </div>
    );
  }
  if (weddings.length === 0) {
    return (
      <div className="space-y-3">
        <p className="text-[15px] text-muted">{t("vendors.createWeddingFirst")}</p>
        <LinkButton href={`/${locale}/dashboard/weddings/new`} size="sm">
          {t("vendors.createWedding")}
        </LinkButton>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {weddings.length > 1 ? (
        <Field label={t("vendors.forWedding")} htmlFor="planner-wedding">
          <Select id="planner-wedding" value={weddingId} onChange={(e) => setWeddingId(e.target.value)}>
            {weddings.map((w) => (
              <option key={w.id} value={w.id}>
                {w.couple} · {w.date}
              </option>
            ))}
          </Select>
        </Field>
      ) : null}
      {wedding ? (
        <p className={`text-sm ${wedding.busy ? "text-gold-ink" : "text-success"}`}>
          {wedding.busy ? t("vendors.busyOnYourDate", { date: wedding.date }) : `✓ ${t("vendors.freeOnYourDate", { date: wedding.date })}`}
        </p>
      ) : null}
      {wedding ? <SaveButton key={`save-${wedding.id}`} weddingId={wedding.id} vendorId={vendorId} saved={wedding.saved} /> : null}
      {wedding ? (
        <QuoteForm
          key={`quote-${wedding.id}`}
          wedding={wedding}
          vendorId={vendorId}
          vendorName={vendorName}
          defaultCity={vendorCities.includes("addis_ababa") ? "addis_ababa" : (vendorCities[0] ?? "addis_ababa")}
          contactName={user.fullName}
        />
      ) : null}
    </div>
  );
}

function SaveButton({ weddingId, vendorId, saved }: { weddingId: string; vendorId: string; saved: string | null }) {
  const { t } = useI18n();
  const [pending, start] = useTransition();
  const [done, setDone] = useState(!!saved);
  if (saved === "booked") return <p className="text-sm font-medium text-success">✓ {t("vendors.bookedHere")}</p>;
  if (done) return <p className="text-sm font-medium text-success">✓ {t("vendors.saved")}</p>;
  return (
    <Button
      type="button"
      variant="secondary"
      className="w-full"
      disabled={pending}
      onClick={() => start(async () => setDone((await shortlistAction(weddingId, vendorId)).ok))}
    >
      ♡ {t("vendors.save")}
    </Button>
  );
}

function QuoteForm({
  wedding,
  vendorId,
  vendorName,
  defaultCity,
  contactName,
}: {
  wedding: PlannerWedding;
  vendorId: string;
  vendorName: string;
  defaultCity: string;
  contactName: string;
}) {
  const { t } = useI18n();
  const [state, action, pending] = useActionState<QuoteFormState, FormData>(requestQuoteAction, { status: "idle" });
  const kept = state.status === "error" ? state.values : undefined;
  if (state.status === "sent" || wedding.quoted) {
    return (
      <p role="status" className="rounded-[var(--radius-control)] border border-success/25 bg-success/5 px-4 py-3 text-sm text-success">
        {state.status === "sent" ? t("vendors.quoteSent", { name: vendorName }) : `✓ ${t("vendors.requested")}`}
      </p>
    );
  }
  return (
    <form key={state.at ?? 0} action={action} className="space-y-4 border-t border-line pt-5">
      <h3 className="font-semibold">{t("vendors.quoteTitle")}</h3>
      <input type="hidden" name="weddingId" value={wedding.id} />
      <input type="hidden" name="vendorId" value={vendorId} />
      <Field label={t("vendors.yourName")} htmlFor="q-name">
        <Input id="q-name" name="contactName" required maxLength={80} defaultValue={kept?.contactName ?? contactName} autoComplete="name" />
      </Field>
      <Field label={t("vendors.yourPhone")} htmlFor="q-phone">
        <Input id="q-phone" name="contactPhone" type="tel" inputMode="tel" required maxLength={25} autoComplete="tel" defaultValue={kept?.contactPhone} aria-invalid={state.error === "invalid"} />
      </Field>
      <div className="grid grid-cols-[1fr_7.5rem] gap-3">
        <Field label={t("vendors.eventCity")} htmlFor="q-city">
          <Select id="q-city" name="city" defaultValue={kept?.city ?? defaultCity}>
            {VENDOR_CITIES.map((c) => (
              <option key={c} value={c}>
                {t(`vendors.city.${c}`)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t("vendors.guests")} htmlFor="q-guests">
          <Input id="q-guests" name="guestCount" type="number" min={1} max={5000} required defaultValue={kept?.guestCount ?? (wedding.guestPeople || 150)} />
        </Field>
      </div>
      <Field label={t("vendors.message")} htmlFor="q-message">
        <Textarea id="q-message" name="message" rows={3} maxLength={1000} placeholder={t("vendors.messagePlaceholder")} defaultValue={kept?.message} />
      </Field>
      <p className="text-[13px] text-muted">
        {t("vendors.weddingOn", { date: wedding.date })} · {t("vendors.sharedNote")}
      </p>
      {state.status === "error" ? (
        <p role="alert" className="text-sm text-danger">
          {state.error === "exists" ? t("vendors.quoteExists") : state.error === "invalid" ? t("vendors.invalid") : state.error === "rateLimited" ? t("vendors.rateLimited") : t("errors.generic")}
        </p>
      ) : null}
      <Button type="submit" className="w-full" disabled={pending}>
        {t("vendors.sendQuote")}
      </Button>
    </form>
  );
}

export function OwnerNotice({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className="text-sm font-medium text-burgundy underline-offset-4 hover:underline">
      {label}
    </Link>
  );
}
