import { Suspense } from "react";
import { locale as rootLocale } from "next/root-params";
import { getTranslator, isLocale } from "@/lib/i18n";
import { AuthForm } from "@/components/auth/auth-form";
import { AuthCard } from "@/components/auth/auth-card";
import { isTemplateKey } from "@/templates/registry";

export default async function RegisterPage({ searchParams }: PageProps<"/[locale]/register">) {
  const l = await rootLocale();
  const t = getTranslator(isLocale(l) ? l : "en");
  return (
    <AuthCard title={t("auth.registerTitle")} body={t("auth.registerBody")}>
      <Suspense fallback={<div className="h-80" />}>
        <RegisterForm searchParams={searchParams} />
      </Suspense>
    </AuthCard>
  );
}

async function RegisterForm({ searchParams }: { searchParams: PageProps<"/[locale]/register">["searchParams"] }) {
  const { template, next } = await searchParams;
  return <AuthForm mode="register" template={isTemplateKey(template) ? template : undefined} next={typeof next === "string" ? next : undefined} />;
}
