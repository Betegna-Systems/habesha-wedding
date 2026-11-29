import { locale as rootLocale } from "next/root-params";
import { getTranslator, isLocale } from "@/lib/i18n";
import { TemplatePreview } from "@/components/template-preview";
import { TemplateGallery } from "@/components/site/template-gallery";
import { templateKeys, templateMeta } from "@/templates/registry";

export const metadata = { title: "Invitation designs" };

export default async function TemplatesPage() {
  const l = await rootLocale();
  const locale = isLocale(l) ? l : "en";
  const t = getTranslator(locale);
  return (
    <div className="mx-auto max-w-6xl px-5 py-14">
      <h1 className="font-display text-4xl sm:text-5xl">{t("gallery.title")}</h1>
      <p className="mt-3 max-w-2xl text-muted">{t("gallery.body")}</p>
      <div className="mt-10">
        <TemplateGallery
          items={templateKeys.map((key) => ({
            key,
            name: templateMeta[key].name[locale],
            category: templateMeta[key].category,
            tier: templateMeta[key].tier,
            preview: <TemplatePreview templateKey={key} locale={locale} scale={0.6} height={560} />,
          }))}
        />
      </div>
    </div>
  );
}
