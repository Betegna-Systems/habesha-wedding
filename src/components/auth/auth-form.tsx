"use client";

import Link from "next/link";
import { useActionState } from "react";
import { useI18n } from "@/lib/i18n/client";
import { loginAction, registerAction, type AuthState } from "@/modules/identity/actions";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input } from "@/components/ui/field";

export function AuthForm({ mode, next, template }: { mode: "login" | "register"; next?: string; template?: string }) {
  const { locale, t } = useI18n();
  const [state, action, pending] = useActionState<AuthState, FormData>(mode === "login" ? loginAction : registerAction, {});
  const fe = state.fieldErrors ?? {};

  return (
    <form action={action} className="space-y-5" noValidate>
      <input type="hidden" name="locale" value={locale} />
      {next ? <input type="hidden" name="next" value={next} /> : null}
      {template ? <input type="hidden" name="template" value={template} /> : null}
      <FormError>
        {state.error === "emailTaken" ? (
          <>
            {t("auth.emailTaken")}{" "}
            <Link href={`/${locale}/login`} className="font-medium underline">
              {t("nav.login")}
            </Link>
          </>
        ) : state.error ? (
          t(`auth.${state.error === "generic" ? "invalidCredentials" : state.error}`)
        ) : null}
      </FormError>

      {mode === "register" ? (
        <Field label={t("auth.fullName")} htmlFor="fullName" error={fe.fullName ? t("editor.required") : undefined}>
          <Input id="fullName" name="fullName" autoComplete="name" required defaultValue={state.values?.fullName} aria-invalid={!!fe.fullName} />
        </Field>
      ) : null}
      <Field label={t("auth.email")} htmlFor="email" error={fe.email}>
        <Input id="email" name="email" type="email" autoComplete="email" inputMode="email" required defaultValue={state.values?.email} aria-invalid={!!fe.email} />
      </Field>
      <Field
        label={t("auth.password")}
        htmlFor="password"
        hint={mode === "register" ? t("auth.passwordHint") : undefined}
        error={fe.password ? t("auth.passwordHint") : undefined}
      >
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          minLength={mode === "register" ? 10 : undefined}
          required
          aria-invalid={!!fe.password}
        />
      </Field>
      {mode === "login" ? (
        <p className="-mt-2 text-right text-sm">
          <Link href={`/${locale}/forgot-password`} className="text-burgundy underline-offset-4 hover:underline">
            {t("auth.forgotLink")}
          </Link>
        </p>
      ) : null}
      <Button type="submit" className="w-full" disabled={pending}>
        {mode === "login" ? t("auth.submitLogin") : t("auth.submitRegister")}
      </Button>
      <p className="text-center text-sm text-muted">
        {mode === "login" ? t("auth.noAccount") : t("auth.haveAccount")}{" "}
        <Link href={`/${locale}/${mode === "login" ? "register" : "login"}${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-medium text-burgundy underline underline-offset-4">
          {mode === "login" ? t("nav.getStarted") : t("nav.login")}
        </Link>
      </p>
    </form>
  );
}
