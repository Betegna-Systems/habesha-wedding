"use client";

import { useActionState } from "react";
import { useI18n } from "@/lib/i18n/client";
import { submitManualAction, type ManualState } from "@/modules/billing/actions";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";

export function ManualPaymentForm({ orderId }: { orderId: string }) {
  const { t } = useI18n();
  const [state, action, pending] = useActionState<ManualState, FormData>(submitManualAction, { status: "idle" });
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="orderId" value={orderId} />
      <Field label={t("billing.manualRef")} htmlFor="reference" error={state.status === "error" ? t("billing.refInvalid") : undefined}>
        <Input id="reference" name="reference" required minLength={6} maxLength={32} autoComplete="off" className="font-mono uppercase" aria-invalid={state.status === "error"} />
      </Field>
      <Button type="submit" disabled={pending}>
        {t("billing.manualSubmit")}
      </Button>
    </form>
  );
}
