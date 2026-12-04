import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { locale as rootLocale } from "next/root-params";
import { getMessages, getTranslator, isLocale, locales } from "@/lib/i18n";
import { I18nProvider } from "@/lib/i18n/client";
import "../globals.css";

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata(): Promise<Metadata> {
  const l = await rootLocale();
  const t = getTranslator(isLocale(l) ? l : "en");
  return {
    title: { default: `${t("brand.name")} — ${t("brand.tagline")}`, template: `%s · ${t("brand.name")}` },
    description: t("landing.heroBody"),
    metadataBase: new URL(process.env.APP_URL ?? "http://localhost:3000"),
  };
}

export const viewport: Viewport = { themeColor: "#FAF7F2", width: "device-width", initialScale: 1 };

export default async function LocaleLayout({ children }: LayoutProps<"/[locale]">) {
  const l = await rootLocale();
  if (!isLocale(l)) notFound();
  return (
    <html lang={l} suppressHydrationWarning>
      <body className="min-h-svh">
        <I18nProvider locale={l} messages={getMessages(l)}>
          {children}
        </I18nProvider>
      </body>
    </html>
  );
}
