import { Suspense } from "react";
import Link from "next/link";
import { getTranslator, type Locale } from "@/lib/i18n";
import { currentUser } from "@/modules/identity";
import { LinkButton } from "@/components/ui/button";
import { Logo } from "./logo";
import { LanguageSwitch } from "./language-switch";

export function SiteHeader({ locale }: { locale: Locale }) {
  const t = getTranslator(locale);
  const links = [
    { href: `/${locale}#how`, label: t("nav.howItWorks") },
    { href: `/${locale}/templates`, label: t("nav.templates") },
    { href: `/${locale}/vendors`, label: t("nav.vendors") },
    { href: `/${locale}/pricing`, label: t("nav.pricing") },
    { href: `/${locale}/demo`, label: t("nav.demo") },
  ];
  return (
    <header className="sticky top-0 z-30 border-b border-line/80 bg-ivory/90 backdrop-blur supports-[backdrop-filter]:bg-ivory/75">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:rounded focus:bg-white focus:px-3 focus:py-2">
        {t("nav.skipToContent")}
      </a>
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5">
        <Logo href={`/${locale}`} name={t("brand.name")} />
        <nav aria-label="Main" className="hidden items-center gap-7 md:flex">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="text-[15px] text-ink/80 transition-colors hover:text-ink">
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="hidden items-center gap-2 md:flex">
          <Suspense fallback={null}>
            <LanguageSwitch />
          </Suspense>
          <Suspense fallback={<div className="h-9 w-40" />}>
            <AccountLinks locale={locale} />
          </Suspense>
        </div>
        {/* Mobile: native <details> works without JavaScript and is keyboard accessible. */}
        <details className="group relative md:hidden">
          <summary className="flex h-10 cursor-pointer list-none items-center gap-2 rounded-full border border-ink/15 px-4 text-sm [&::-webkit-details-marker]:hidden">
            {t("nav.menu")}
            <svg viewBox="0 0 12 8" className="h-2 w-3 transition-transform group-open:rotate-180" aria-hidden>
              <path d="M1 1l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.5" />
            </svg>
          </summary>
          <div className="absolute right-0 mt-2 w-64 rounded-[var(--radius-card)] border border-line bg-white p-3 shadow-lg">
            <nav aria-label="Mobile" className="flex flex-col">
              {links.map((l) => (
                <Link key={l.href} href={l.href} className="rounded-lg px-3 py-2.5 text-[15px] hover:bg-ivory">
                  {l.label}
                </Link>
              ))}
            </nav>
            <div className="mt-2 flex flex-col gap-2 border-t border-line pt-3">
              <Suspense fallback={null}>
                <LanguageSwitch className="justify-center" />
              </Suspense>
              <Suspense fallback={null}>
                <AccountLinks locale={locale} stacked />
              </Suspense>
            </div>
          </div>
        </details>
      </div>
    </header>
  );
}

async function AccountLinks({ locale, stacked = false }: { locale: Locale; stacked?: boolean }) {
  const t = getTranslator(locale);
  const user = await currentUser();
  const w = stacked ? "w-full" : "";
  if (user) {
    return (
      <LinkButton href={`/${locale}/dashboard`} variant="primary" size="sm" className={w}>
        {t("nav.dashboard")}
      </LinkButton>
    );
  }
  return (
    <div className={stacked ? "flex flex-col gap-2" : "flex items-center gap-2"}>
      <LinkButton href={`/${locale}/login`} variant="ghost" size="sm" className={w}>
        {t("nav.login")}
      </LinkButton>
      <LinkButton href={`/${locale}/register`} variant="primary" size="sm" className={w}>
        {t("nav.getStarted")}
      </LinkButton>
    </div>
  );
}
