import { Suspense } from "react";
import Link from "next/link";
import { locale as rootLocale } from "next/root-params";
import { getTranslator, isLocale } from "@/lib/i18n";
import { logoutAction } from "@/modules/identity/actions";
import { Logo } from "@/components/site/logo";
import { LanguageSwitch } from "@/components/site/language-switch";
import { currentUser } from "@/modules/identity";
import { isEmailVerified } from "@/modules/identity/recovery";
import { VerifyEmailBanner } from "@/components/auth/recovery-forms";

export const metadata = { robots: { index: false } };

export default async function DashboardLayout({ children }: LayoutProps<"/[locale]/dashboard">) {
  const l = await rootLocale();
  const locale = isLocale(l) ? l : "en";
  const t = getTranslator(locale);
  return (
    <div className="flex min-h-svh flex-col bg-ivory">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5">
          <div className="flex items-center gap-6">
            <Logo href={`/${locale}/dashboard`} name={t("brand.name")} />
            <Link href={`/${locale}/dashboard`} className="hidden text-[15px] text-ink/80 hover:text-ink sm:block">
              {t("nav.dashboard")}
            </Link>
            <Link href={`/${locale}/dashboard/billing`} className="text-[15px] text-ink/80 hover:text-ink">
              {t("nav.billing")}
            </Link>
            <Link href={`/${locale}/dashboard/business`} className="hidden text-[15px] text-ink/80 hover:text-ink sm:block">
              {t("vendors.navBusiness")}
            </Link>
            <Suspense fallback={null}>
              <AdminLink locale={locale} label={t("nav.admin")} />
            </Suspense>
          </div>
          <div className="flex items-center gap-2">
            <Suspense fallback={null}>
              <LanguageSwitch />
            </Suspense>
            <form action={logoutAction}>
              <input type="hidden" name="locale" value={locale} />
              <button type="submit" className="h-9 rounded-full px-3 text-sm text-ink/80 hover:bg-ink/5 hover:text-ink">
                {t("nav.logout")}
              </button>
            </form>
          </div>
        </div>
      </header>
      <Suspense fallback={null}>
        <VerifyBanner />
      </Suspense>
      <main id="main" className="flex-1">
        {children}
      </main>
    </div>
  );
}

async function AdminLink({ locale, label }: { locale: string; label: string }) {
  const user = await currentUser();
  if (user?.role !== "admin") return null;
  return (
    <Link href={`/${locale}/admin`} className="hidden rounded-full bg-ink px-3 py-1 text-sm text-white sm:block">
      {label}
    </Link>
  );
}

async function VerifyBanner() {
  const user = await currentUser();
  if (!user || (await isEmailVerified(user.id))) return null;
  return <VerifyEmailBanner email={user.email} />;
}
