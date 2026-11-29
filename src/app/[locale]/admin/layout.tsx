import { locale as rootLocale } from "next/root-params";
import Link from "next/link";
import { getTranslator, isLocale } from "@/lib/i18n";
import { Logo } from "@/components/site/logo";

export const metadata = { title: "Admin", robots: { index: false } };

export default async function AdminLayout({ children }: LayoutProps<"/[locale]/admin">) {
  const l = await rootLocale();
  const locale = isLocale(l) ? l : "en";
  const t = getTranslator(locale);
  return (
    <div className="min-h-svh bg-ivory">
      <header className="border-b border-line bg-ink text-white">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-5">
          <div className="flex items-center gap-4 [&_span]:!text-white">
            <Logo href={`/${locale}/admin`} name={t("brand.name")} />
            <span className="rounded bg-white/15 px-2 py-0.5 text-xs uppercase tracking-wider">{t("admin.title")}</span>
          </div>
          <Link href={`/${locale}/dashboard`} className="text-sm text-white/80 hover:text-white">
            {t("nav.dashboard")}
          </Link>
        </div>
      </header>
      <main id="main" className="mx-auto max-w-7xl px-5 py-8">
        {children}
      </main>
    </div>
  );
}
