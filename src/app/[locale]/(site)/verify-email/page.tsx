import { Suspense } from "react";
import { connection } from "next/server";
import { locale as rootLocale } from "next/root-params";
import { getTranslator, isLocale, type Locale } from "@/lib/i18n";
import { verifyEmail } from "@/modules/identity/recovery";
import { AuthCard } from "@/components/auth/auth-card";
import { LinkButton } from "@/components/ui/button";

export const metadata = { title: "Confirm your email", robots: { index: false } };

export default async function VerifyEmailPage({ searchParams }: PageProps<"/[locale]/verify-email">) {
  const l = await rootLocale();
  const locale = isLocale(l) ? l : "en";
  const t = getTranslator(locale);
  return (
    <AuthCard title={t("auth.verifyTitle")}>
      <Suspense fallback={<div className="h-24" />}>
        <Verify locale={locale} searchParams={searchParams} />
      </Suspense>
    </AuthCard>
  );
}

async function Verify({ locale, searchParams }: { locale: Locale; searchParams: PageProps<"/[locale]/verify-email">["searchParams"] }) {
  const t = getTranslator(locale);
  const { token } = await searchParams;
  await connection(); // checking a link's expiry reads the clock: per request, never prerendered
  const ok = typeof token === "string" && (await verifyEmail(token));
  return (
    <div className="space-y-5">
      <p role={ok ? "status" : "alert"} className={`text-[15px] ${ok ? "text-success" : "text-danger"}`}>
        {ok ? t("auth.verifyDone") : t("auth.verifyFailed")}
      </p>
      <LinkButton href={`/${locale}/dashboard`} className="w-full">
        {t("auth.goToDashboard")}
      </LinkButton>
    </div>
  );
}
