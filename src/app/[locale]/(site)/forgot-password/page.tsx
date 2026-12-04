import { Suspense } from "react";
import Link from "next/link";
import { locale as rootLocale } from "next/root-params";
import { getTranslator, isLocale, type Locale } from "@/lib/i18n";
import { AuthCard } from "@/components/auth/auth-card";
import { ForgotPasswordForm } from "@/components/auth/recovery-forms";

export const metadata = { title: "Reset your password" };

export default async function ForgotPasswordPage({ searchParams }: PageProps<"/[locale]/forgot-password">) {
  const l = await rootLocale();
  const locale = isLocale(l) ? l : "en";
  const t = getTranslator(locale);
  return (
    <AuthCard title={t("auth.forgotTitle")}>
      <Suspense fallback={<div className="h-48" />}>
        <Forgot locale={locale} searchParams={searchParams} />
      </Suspense>
    </AuthCard>
  );
}

async function Forgot({ locale, searchParams }: { locale: Locale; searchParams: PageProps<"/[locale]/forgot-password">["searchParams"] }) {
  const t = getTranslator(locale);
  if ((await searchParams).sent !== "1") return <ForgotPasswordForm />;
  return (
    <div className="space-y-5">
      <p role="status" className="rounded-[var(--radius-control)] border border-success/25 bg-success/5 px-4 py-3 text-[15px] text-success">
        {t("auth.forgotSent")}
      </p>
      <Link href={`/${locale}/login`} className="text-sm font-medium text-burgundy underline underline-offset-4">
        {t("auth.backToLogin")}
      </Link>
    </div>
  );
}
