import type { Metadata } from "next";
import { Suspense } from "react";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { formatWeddingDate, localToInstant } from "@/lib/dates";
import { isLocale } from "@/lib/i18n";
import { getPublishedWedding } from "@/modules/wedding/service";
import { getRsvpByToken } from "@/modules/rsvp/service";
import { rsvpCookieName } from "@/modules/rsvp/cookie";
import { WeddingView } from "@/components/wedding/wedding-view";
import { publicWall } from "@/modules/message/service";
import { weddingCredits } from "@/modules/vendor/service";
import { isTemplateKey } from "@/templates/registry";

export async function generateMetadata({ params }: PageProps<"/w/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const w = await getPublishedWedding(slug);
  if (!w) return { title: "Not found", robots: { index: false } };
  const locale = isLocale(w.defaultLocale) ? w.defaultLocale : "en";
  const title = `${w.config.brideName} & ${w.config.groomName}`;
  const description = formatWeddingDate(localToInstant(w.config.date, w.config.time), locale, w.config.calendar).join(" · ");
  return {
    title,
    description,
    // Wedding pages are shared by link, not meant to be found by search engines.
    robots: { index: false, follow: false },
    openGraph: { title, description, type: "website" },
  };
}

export default function WeddingPage({ params, searchParams }: PageProps<"/w/[slug]">) {
  return (
    <Suspense fallback={<div className="min-h-svh bg-ivory" />}>
      <Wedding params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Wedding({ params, searchParams }: Pick<PageProps<"/w/[slug]">, "params" | "searchParams">) {
  const { slug } = await params;
  const { lang } = await searchParams;
  const wedding = await getPublishedWedding(slug);
  if (!wedding || !isTemplateKey(wedding.templateKey)) notFound();

  const locale = isLocale(lang) ? lang : isLocale(wedding.defaultLocale) ? wedding.defaultLocale : "en";
  const token = (await cookies()).get(rsvpCookieName(wedding.id))?.value;
  const existing = await getRsvpByToken(wedding.id, token);

  return (
    <WeddingView
      slug={wedding.slug}
      templateKey={wedding.templateKey}
      config={wedding.config}
      locale={locale}
      existingRsvp={existing}
      wall={await publicWall(wedding.id)}
      credits={await weddingCredits(wedding.id)}
    />
  );
}
