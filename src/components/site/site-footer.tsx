import { cacheLife } from "next/cache";
import { getTranslator, type Locale } from "@/lib/i18n";
import { Logo } from "./logo";

export async function SiteFooter({ locale }: { locale: Locale }) {
  "use cache";
  cacheLife("days");
  const t = getTranslator(locale);
  const year = new Date().getFullYear();
  return (
    <footer className="border-t border-line bg-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-10 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <Logo href={`/${locale}`} name={t("brand.name")} />
          <p className="text-sm text-muted">{t("footer.rights", { year })}</p>
        </div>
        {/* Privacy, terms and contact pages are written before public launch (M4). */}
        <p className="text-sm text-muted">{t("brand.tagline")}</p>
      </div>
    </footer>
  );
}
