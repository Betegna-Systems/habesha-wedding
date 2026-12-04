"use client";

import { useActionState, useState, useTransition } from "react";
import Link from "next/link";
import { useI18n } from "@/lib/i18n/client";
import { forgotPasswordAction, resendVerificationAction, resetPasswordAction, type ForgotState, type ResetState } from "@/modules/identity/actions";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input } from "@/components/ui/field";

export function ForgotPasswordForm() {
  const { t, locale } = useI18n();
  const [, action, pending] = useActionState<ForgotState, FormData>(forgotPasswordAction, { status: "idle" });
  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="locale" value={locale} />
      <p className="text-[15px] text-muted">{t("auth.forgotBody")}</p>
      <Field label={t("auth.email")} htmlFor="email">
        <Input id="email" name="email" type="email" autoComplete="email" inputMode="email" required />
      </Field>
      <Button type="submit" className="w-full" disabled={pending}>
        {t("auth.forgotSubmit")}
      </Button>
      <p className="text-center text-sm">
        <Link href={`/${locale}/login`} className="text-burgundy underline-offset-4 hover:underline">
          {t("auth.backToLogin")}
        </Link>
      </p>
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const { t, locale } = useI18n();
  const [state, action, pending] = useActionState<ResetState, FormData>(resetPasswordAction, {});
  return (
    <form action={action} className="space-y-5" noValidate>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="token" value={token} />
      <FormError>
        {state.error === "invalid" ? (
          <>
            {t("auth.resetInvalid")}{" "}
            <Link href={`/${locale}/forgot-password`} className="font-medium underline">
              {t("auth.requestNew")}
            </Link>
          </>
        ) : state.error === "rateLimited" ? (
          t("auth.rateLimited")
        ) : null}
      </FormError>
      <Field label={t("auth.newPassword")} htmlFor="password" hint={t("auth.passwordHint")} error={state.error === "weakPassword" ? t("auth.passwordHint") : undefined}>
        <Input id="password" name="password" type="password" autoComplete="new-password" minLength={10} required aria-invalid={state.error === "weakPassword"} />
      </Field>
      <Button type="submit" className="w-full" disabled={pending}>
        {t("auth.resetSubmit")}
      </Button>
    </form>
  );
}

/** Dashboard banner for accounts that haven't confirmed their email yet. */
export function VerifyEmailBanner({ email }: { email: string }) {
  const { t, locale } = useI18n();
  const [pending, start] = useTransition();
  const [sent, setSent] = useState<boolean | null>(null);
  return (
    <div role="note" className="border-b border-gold/30 bg-gold/10">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-2.5 text-sm">
        <p className="text-gold-ink">{t("auth.verifyBanner", { email })}</p>
        {sent ? (
          <p role="status" className="text-success">
            {t("auth.verifySent")}
          </p>
        ) : (
          <button
            type="button"
            disabled={pending}
            onClick={() => start(async () => setSent((await resendVerificationAction(locale)).ok))}
            className="font-medium text-burgundy underline-offset-4 hover:underline disabled:opacity-50"
          >
            {t("auth.verifyResend")}
          </button>
        )}
      </div>
    </div>
  );
}
