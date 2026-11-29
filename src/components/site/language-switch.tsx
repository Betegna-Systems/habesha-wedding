"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useI18n } from "@/lib/i18n/client";

/**
 * Switches between English and Amharic on the same page. Locale-prefixed routes swap the
 * prefix; public wedding pages (no prefix) use ?lang=.
 */
export function LanguageSwitch({ className = "" }: { className?: string }) {
  const { locale, t } = useI18n();
  const pathname = usePathname() ?? "/";
  const search = useSearchParams();
  const other = locale === "en" ? "am" : "en";

  let href: string;
  if (/^\/(en|am)(\/|$)/.test(pathname)) {
    href = pathname.replace(/^\/(en|am)/, `/${other}`);
  } else {
    const params = new URLSearchParams(search?.toString());
    params.set("lang", other);
    href = `${pathname}?${params}`;
  }

  return (
    <Link
      href={href}
      hrefLang={other}
      lang={other}
      className={`inline-flex h-9 items-center rounded-full border border-ink/15 px-3 text-sm text-ink hover:border-ink/30 ${className}`}
      aria-label={`${t("nav.language")}: ${other === "am" ? "አማርኛ" : "English"}`}
    >
      {other === "am" ? "አማርኛ" : "English"}
    </Link>
  );
}
