import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { locale as rootLocale } from "next/root-params";
import { getTranslator, isLocale, type Locale } from "@/lib/i18n";
import { isResetTokenValid } from "@/modules/identity/recovery";
import { AuthCard } from "@/components/auth/auth-card";
import { ResetPasswordForm } from "@/components/auth/recovery-forms";
import { LinkButton } from "@/components/ui/button";

export const metadata = { title: "Choose a new password", robots: { index: false } };

export default async function ResetPasswordPage({ searchParams }: PageProps<"/[locale]/reset-password">) {
  const l = await rootLocale();
  const locale = isLocale(l) ? l : "en";
  const t = getTranslator(locale);
  return (
    <AuthCard title={t("auth.resetTitle")}>
      <Suspense fallback={<div className="h-48" />}>
        <Reset locale={locale} searchParams={searchParams} />
      </Suspense>
    </AuthCard>
  );
}

async function Reset({ locale, searchParams }: { locale: Locale; searchParams: PageProps<"/[locale]/reset-password">["searchParams"] }) {
  const t = getTranslator(locale);
  const { token, done } = await searchParams;
  await connection(); // the expiry check reads the clock: per request, never prerendered
  if (done === "1")
    return (
      <div className="space-y-5">
        <p role="status" className="text-[15px] text-success">
          {t("auth.resetDone")}
        </p>
        <LinkButton href={`/${locale}/dashboard`} className="w-full">
          {t("auth.goToDashboard")}
        </LinkButton>
      </div>
    );
  if (typeof token !== "string" || !(await isResetTokenValid(token)))
    return (
      <div className="space-y-5">
        <p role="alert" className="text-[15px] text-danger">
          {t("auth.resetInvalid")}
        </p>
        <Link href={`/${locale}/forgot-password`} className="text-sm font-medium text-burgundy underline underline-offset-4">
          {t("auth.requestNew")}
        </Link>
      </div>
    );
  return <ResetPasswordForm token={token} />;
}
