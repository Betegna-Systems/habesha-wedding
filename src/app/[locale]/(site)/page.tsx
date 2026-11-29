import { locale as rootLocale } from "next/root-params";
import { getTranslator, isLocale } from "@/lib/i18n";
import { LinkButton } from "@/components/ui/button";
import { PhoneFrame, TemplatePreview } from "@/components/template-preview";
import { templateKeys, templateMeta } from "@/templates/registry";

export default async function LandingPage() {
  const l = await rootLocale();
  const locale = isLocale(l) ? l : "en";
  const t = getTranslator(locale);

  const steps = [
    { n: "1", title: t("landing.step1Title"), body: t("landing.step1Body") },
    { n: "2", title: t("landing.step2Title"), body: t("landing.step2Body") },
    { n: "3", title: t("landing.step3Title"), body: t("landing.step3Body") },
  ];

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div aria-hidden className="pointer-events-none absolute -right-40 -top-40 h-[36rem] w-[36rem] rounded-full bg-rose/25 blur-3xl" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-14 px-5 py-16 md:grid-cols-[1.1fr_0.9fr] md:py-24">
          <div>
            <p className="text-sm font-medium uppercase tracking-[0.25em] text-gold-ink">{t("brand.tagline")}</p>
            <h1 className="mt-5 font-display text-[2.6rem] leading-[1.08] text-ink sm:text-6xl">{t("landing.heroTitle")}</h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted">{t("landing.heroBody")}</p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <LinkButton href={`/${locale}/register`} size="lg">
                {t("landing.ctaPrimary")}
              </LinkButton>
              <LinkButton href={`/${locale}/demo`} size="lg" variant="secondary">
                {t("landing.ctaSecondary")}
              </LinkButton>
            </div>
          </div>
          <div className="relative mx-auto">
            <PhoneFrame className="relative z-10 rotate-[-2deg]">
              <TemplatePreview templateKey="habesha-gold" locale={locale} scale={0.74} height={760} />
            </PhoneFrame>
            <div className="absolute -bottom-6 -left-16 z-0 hidden rotate-[5deg] sm:block">
              <PhoneFrame>
                <TemplatePreview templateKey="modern-minimal" locale={locale} scale={0.5} height={720} />
              </PhoneFrame>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="scroll-mt-20 border-y border-line bg-white">
        <div className="mx-auto max-w-6xl px-5 py-20">
          <h2 className="max-w-2xl font-display text-3xl leading-tight sm:text-4xl">{t("landing.howTitle")}</h2>
          <ol className="mt-12 grid gap-10 md:grid-cols-3">
            {steps.map((s) => (
              <li key={s.n}>
                <span className="flex h-11 w-11 items-center justify-center rounded-full border border-gold font-display text-lg text-gold-ink">
                  {s.n}
                </span>
                <h3 className="mt-5 text-lg font-semibold">{s.title}</h3>
                <p className="mt-2 leading-relaxed text-muted">{s.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Templates */}
      <section id="templates" className="scroll-mt-20">
        <div className="mx-auto max-w-6xl px-5 py-20">
          <h2 className="font-display text-3xl sm:text-4xl">{t("landing.templatesTitle")}</h2>
          <p className="mt-3 text-muted">{t("landing.templatesBody")}</p>
          <ul className="mt-12 grid gap-8 sm:grid-cols-2">
            {templateKeys.map((key) => (
              <li key={key} className="group overflow-hidden rounded-[var(--radius-card)] border border-line bg-white shadow-sm transition-shadow hover:shadow-md">
                <div className="flex justify-center bg-beige/60 px-6 pt-8">
                  <div className="overflow-hidden rounded-t-2xl border border-b-0 border-ink/10 shadow-sm">
                    <TemplatePreview templateKey={key} locale={locale} scale={0.62} height={560} />
                  </div>
                </div>
                <div className="flex items-center justify-between gap-4 border-t border-line p-5">
                  <div>
                    <p className="font-display text-xl">{templateMeta[key].name[locale]}</p>
                    <p className="text-sm text-muted">{templateMeta[key].category}</p>
                  </div>
                  <LinkButton href={`/${locale}/register?template=${key}`} variant="secondary" size="sm">
                    {t("landing.useTemplate")}
                  </LinkButton>
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-10 text-center text-sm text-muted">{t("landing.comingSoon")}</p>
        </div>
      </section>

      {/* Final CTA */}
      <section className="bg-burgundy text-white">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-8 px-5 py-20 text-center">
          <h2 className="max-w-2xl font-display text-3xl leading-tight sm:text-5xl">{t("landing.finalTitle")}</h2>
          <LinkButton href={`/${locale}/register`} size="lg" variant="secondary" className="border-transparent">
            {t("landing.ctaPrimary")}
          </LinkButton>
        </div>
      </section>
    </>
  );
}
