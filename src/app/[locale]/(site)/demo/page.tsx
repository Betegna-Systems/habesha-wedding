import { Suspense } from "react";
import { locale as rootLocale } from "next/root-params";
import { isLocale } from "@/lib/i18n";
import { demoConfig } from "@/templates";
import { isTemplateKey } from "@/templates/registry";
import { WeddingView } from "@/components/wedding/wedding-view";

export const metadata = { title: "Demo", robots: { index: false } };

export default async function DemoPage({ searchParams }: PageProps<"/[locale]/demo">) {
  const l = await rootLocale();
  const locale = isLocale(l) ? l : "en";
  return (
    <Suspense fallback={<div className="min-h-svh" />}>
      <Demo locale={locale} searchParams={searchParams} />
    </Suspense>
  );
}

async function Demo({ locale, searchParams }: { locale: "en" | "am"; searchParams: PageProps<"/[locale]/demo">["searchParams"] }) {
  const { template } = await searchParams;
  return (
    <WeddingView
      slug="demo"
      templateKey={isTemplateKey(template) ? template : "habesha-gold"}
      config={demoConfig[locale]}
      locale={locale}
      demo
    />
  );
}
