"use client";

import { useActionState, useState } from "react";
import { useI18n } from "@/lib/i18n/client";
import { startCheckoutAction, type CheckoutState } from "@/modules/billing/actions";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/field";

export type PlanOption = { code: string; name: string; price: React.ReactNode; features: React.ReactNode; popular?: boolean };

export function CheckoutForm({
  weddingId,
  plans,
  methods,
  initialPlan,
}: {
  /** Omit for a vendor plan purchase. */
  weddingId?: string;
  plans: PlanOption[];
  methods: { chapa: boolean; manual: boolean };
  initialPlan: string;
}) {
  const { locale, t } = useI18n();
  const [state, action, pending] = useActionState<CheckoutState, FormData>(startCheckoutAction, {});
  const [plan, setPlan] = useState(initialPlan);
  const [method, setMethod] = useState<"chapa" | "manual">(methods.chapa ? "chapa" : "manual");
  const none = !methods.chapa && !methods.manual;

  return (
    <form action={action} className="space-y-8">
      <input type="hidden" name="locale" value={locale} />
      {weddingId ? <input type="hidden" name="weddingId" value={weddingId} /> : <input type="hidden" name="target" value="vendor" />}
      <input type="hidden" name="planCode" value={plan} />
      <input type="hidden" name="method" value={method} />
      <FormError>{state.error ? t(state.error === "provider" ? "billing.unavailable" : "errors.generic") : null}</FormError>

      <div role="radiogroup" aria-label={t("billing.title")} className="grid gap-5 md:grid-cols-3">
        {plans.map((p) => (
          <button
            key={p.code}
            type="button"
            role="radio"
            aria-checked={plan === p.code}
            onClick={() => setPlan(p.code)}
            className={`relative flex flex-col rounded-[var(--radius-card)] border-2 bg-white p-6 text-left transition-colors ${
              plan === p.code ? "border-burgundy shadow-md" : "border-line hover:border-ink/20"
            }`}
          >
            {p.popular ? <span className="absolute -top-3 left-6 rounded-full bg-gold px-3 py-0.5 text-xs font-medium text-ink">{t("plans.mostPopular")}</span> : null}
            <span className="font-display text-2xl">{p.name}</span>
            <span className="mt-2 text-3xl font-semibold tabular-nums">{p.price}</span>
            <span className="mt-5">{p.features}</span>
          </button>
        ))}
      </div>

      <fieldset className="space-y-2">
        <legend className="mb-2 text-sm font-medium">{t("billing.payWith")}</legend>
        {(["chapa", "manual"] as const)
          .filter((m) => methods[m])
          .map((m) => (
            <label key={m} className={`flex cursor-pointer items-center gap-3 rounded-lg border px-4 py-3 ${method === m ? "border-burgundy bg-burgundy/5" : "border-ink/15 bg-white"}`}>
              <input type="radio" checked={method === m} onChange={() => setMethod(m)} className="accent-burgundy" />
              {t(m === "chapa" ? "billing.chapa" : "billing.manual")}
            </label>
          ))}
        {none ? <p className="text-sm text-danger">{t("billing.unavailable")}</p> : null}
      </fieldset>

      <Button type="submit" size="lg" disabled={pending || none}>
        {t("billing.continue")}
      </Button>
    </form>
  );
}
