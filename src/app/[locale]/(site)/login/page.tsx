import { Suspense } from "react";
import { locale as rootLocale } from "next/root-params";
import { getTranslator, isLocale } from "@/lib/i18n";
import { AuthForm } from "@/components/auth/auth-form";
import { AuthCard } from "@/components/auth/auth-card";

export default async function LoginPage({ searchParams }: PageProps<"/[locale]/login">) {
  const l = await rootLocale();
  const t = getTranslator(isLocale(l) ? l : "en");
  return (
    <AuthCard title={t("auth.loginTitle")}>
      <Suspense fallback={<div className="h-72" />}>
        <LoginForm searchParams={searchParams} />
      </Suspense>
    </AuthCard>
  );
}

async function LoginForm({ searchParams }: { searchParams: PageProps<"/[locale]/login">["searchParams"] }) {
  const next = (await searchParams).next;
  return <AuthForm mode="login" next={typeof next === "string" ? next : undefined} />;
}
