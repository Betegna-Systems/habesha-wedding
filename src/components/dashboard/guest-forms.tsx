"use client";

import { useActionState, useEffect, useRef } from "react";
import { useI18n } from "@/lib/i18n/client";
import { addGuestAction, pasteGuestsAction, type GuestFormState } from "@/modules/guest/actions";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/field";

function Feedback({ state }: { state: GuestFormState }) {
  const { t } = useI18n();
  if (state.status === "added")
    return (
      <p role="status" className="text-sm text-success">
        {state.skipped ? t("guests.addedSkipped", { count: state.added ?? 0, skipped: state.skipped }) : t("guests.added", { count: state.added ?? 0 })}
      </p>
    );
  if (state.status === "error")
    return (
      <p role="alert" className="text-sm text-danger">
        {state.error === "limit" ? t("guests.limit") : state.error === "invalid" ? t("guests.invalid") : t("errors.generic")}
      </p>
    );
  return null;
}

export function AddGuestForm({ weddingId }: { weddingId: string }) {
  const { t } = useI18n();
  const [state, action, pending] = useActionState<GuestFormState, FormData>(addGuestAction, { status: "idle" });
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.status === "added") {
      ref.current?.reset();
      ref.current?.querySelector<HTMLInputElement>("#guest-name")?.focus();
    }
  }, [state]);
  return (
    <form ref={ref} action={action} className="space-y-4">
      <input type="hidden" name="weddingId" value={weddingId} />
      <Field label={t("guests.name")} htmlFor="guest-name">
        <Input id="guest-name" name="name" required maxLength={80} autoComplete="off" />
      </Field>
      <div className="grid grid-cols-[1fr_7rem] gap-3">
        <Field label={t("guests.phone")} htmlFor="guest-phone">
          <Input id="guest-phone" name="phone" type="tel" inputMode="tel" maxLength={25} autoComplete="off" />
        </Field>
        <Field label={t("guests.household")} htmlFor="guest-household">
          <Input id="guest-household" name="householdSize" type="number" min={1} max={20} defaultValue={1} />
        </Field>
      </div>
      <div className="flex items-center gap-4">
        <Button type="submit" size="sm" disabled={pending}>
          {t("guests.add")}
        </Button>
        <Feedback state={state} />
      </div>
    </form>
  );
}

export function PasteGuestsForm({ weddingId }: { weddingId: string }) {
  const { t } = useI18n();
  const [state, action, pending] = useActionState<GuestFormState, FormData>(pasteGuestsAction, { status: "idle" });
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.status === "added") ref.current?.reset();
  }, [state]);
  return (
    <form ref={ref} action={action} className="space-y-4">
      <input type="hidden" name="weddingId" value={weddingId} />
      <Field label={t("guests.pasteTitle")} htmlFor="guest-list" hint={t("guests.pasteHelp")}>
        <Textarea id="guest-list" name="list" rows={6} required placeholder={t("guests.pastePlaceholder")} className="font-mono text-sm" />
      </Field>
      <div className="flex items-center gap-4">
        <Button type="submit" size="sm" variant="secondary" disabled={pending}>
          {t("guests.pasteSubmit")}
        </Button>
        <Feedback state={state} />
      </div>
    </form>
  );
}
