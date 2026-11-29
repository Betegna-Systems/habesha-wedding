import { locale as rootLocale } from "next/root-params";
import { getTranslator, isLocale } from "@/lib/i18n";
import { LinkButton } from "@/components/ui/button";

export default async function NotFound() {
  const l = await rootLocale();
  const locale = isLocale(l) ? l : "en";
  const t = getTranslator(locale);
  return (
    <main className="mx-auto flex min-h-[60svh] max-w-md flex-col items-center justify-center gap-5 px-6 text-center">
      <p className="font-display text-5xl text-burgundy">404</p>
      <h1 className="text-xl">{t("errors.notFound")}</h1>
      <LinkButton href={`/${locale}`} variant="secondary">
        {t("errors.goHome")}
      </LinkButton>
    </main>
  );
}
