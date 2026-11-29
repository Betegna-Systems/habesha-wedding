import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getMessages, isLocale } from "@/lib/i18n";
import { I18nProvider } from "@/lib/i18n/client";
import { getPublishedWedding } from "@/modules/wedding/service";
import { previewInvitation } from "@/modules/guest/service";
import { CardStudio } from "@/components/cards/card-studio";

export const metadata: Metadata = { title: "Send your congratulations", robots: { index: false }, referrer: "no-referrer" };

export default function SendCardPage({ params, searchParams }: PageProps<"/w/[slug]/send-card">) {
  return (
    <Suspense fallback={<div className="min-h-svh bg-ivory" />}>
      <Studio params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Studio({ params, searchParams }: Pick<PageProps<"/w/[slug]/send-card">, "params" | "searchParams">) {
  const { slug } = await params;
  const { lang, invite } = await searchParams;
  const w = await getPublishedWedding(slug);
  if (!w) notFound();
  const locale = isLocale(lang) ? lang : isLocale(w.defaultLocale) ? w.defaultLocale : "en";
  const inv = typeof invite === "string" ? await previewInvitation(invite) : null;
  const validInvite = inv && inv.weddingId === w.id ? inv : null;
  const messages = getMessages(locale);
  const couple = `${w.config.brideName} ${messages.wedding.and} ${w.config.groomName}`;
  return (
    <I18nProvider locale={locale} messages={messages}>
      <main lang={locale} className="mx-auto max-w-5xl px-5 py-10 sm:py-14">
        <Link href={validInvite ? `/i/${invite}` : `/w/${slug}`} className="text-sm text-muted hover:text-ink">
          ← {couple}
        </Link>
        <h1 className="mt-4 font-display text-3xl sm:text-4xl">{messages.cards.studioTitle}</h1>
        <div className="mt-8">
          <CardStudio slug={slug} couple={couple} invite={validInvite ? String(invite) : undefined} defaultName={validInvite?.guestName ?? ""} />
        </div>
      </main>
    </I18nProvider>
  );
}
