import Link from "next/link";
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
        <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted">
          <Link href={`/${locale}/templates`} className="hover:text-ink">
            {t("nav.templates")}
          </Link>
          <Link href={`/${locale}/pricing`} className="hover:text-ink">
            {t("nav.pricing")}
          </Link>
          <Link href={`/${locale}/privacy`} className="hover:text-ink">
            {t("footer.privacy")}
          </Link>
          <Link href={`/${locale}/terms`} className="hover:text-ink">
            {t("footer.terms")}
          </Link>
        </nav>
      </div>
    </footer>
  );
}
