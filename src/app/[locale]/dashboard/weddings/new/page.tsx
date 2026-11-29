import { Suspense } from "react";
import { locale as rootLocale } from "next/root-params";
import { getTranslator, isLocale, type Locale } from "@/lib/i18n";
import { requireUser } from "@/modules/identity";
import { CreateWeddingForm } from "@/components/dashboard/create-wedding-form";
import { TemplatePreview } from "@/components/template-preview";
import { isTemplateKey, templateKeys, templateMeta } from "@/templates/registry";

export const metadata = { title: "New wedding" };

export default async function NewWeddingPage({ searchParams }: PageProps<"/[locale]/dashboard/weddings/new">) {
  const l = await rootLocale();
  const locale = isLocale(l) ? l : "en";
  const t = getTranslator(locale);
  return (
    <div className="mx-auto max-w-3xl px-5 py-10 sm:py-14">
      <h1 className="font-display text-3xl sm:text-4xl">{t("create.title")}</h1>
      <p className="mt-2 text-muted">{t("create.body")}</p>
      <div className="mt-10">
        <Suspense fallback={<div className="h-96" />}>
          <Form locale={locale} searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}

async function Form({ locale, searchParams }: { locale: Locale; searchParams: PageProps<"/[locale]/dashboard/weddings/new">["searchParams"] }) {
  await requireUser(locale);
  const { template } = await searchParams;
  const templates = templateKeys.map((key) => ({
    key,
    name: templateMeta[key].name[locale],
    category: templateMeta[key].category,
    preview: <TemplatePreview templateKey={key} locale={locale} scale={0.5} height={480} />,
  }));
  return <CreateWeddingForm templates={templates} initialTemplate={isTemplateKey(template) ? template : templateKeys[0]} />;
}
