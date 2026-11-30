import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { isLocale } from "@/lib/i18n";
import { openInvitation } from "@/modules/guest/service";
import { getRsvpByGuest } from "@/modules/rsvp/service";
import { WeddingView } from "@/components/wedding/wedding-view";
import { publicWall } from "@/modules/message/service";
import { weddingCredits } from "@/modules/vendor/service";
import { isTemplateKey } from "@/templates/registry";

// Personal links are private: no indexing, and don't leak the token through Referer.
export const metadata: Metadata = { robots: { index: false, follow: false }, referrer: "no-referrer" };

export default function InvitationPage({ params, searchParams }: PageProps<"/i/[token]">) {
  return (
    <Suspense fallback={<div className="min-h-svh bg-ivory" />}>
      <Invitation params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Invitation({ params, searchParams }: Pick<PageProps<"/i/[token]">, "params" | "searchParams">) {
  const { token } = await params;
  const { lang } = await searchParams;
  const inv = await openInvitation(token);
  if (!inv || !isTemplateKey(inv.templateKey)) notFound();
  const locale = isLocale(lang) ? lang : isLocale(inv.defaultLocale) ? inv.defaultLocale : "en";
  const existing = await getRsvpByGuest(inv.weddingId, inv.guestId);

  return (
    <WeddingView
      slug={inv.slug}
      templateKey={inv.templateKey}
      config={inv.config}
      locale={locale}
      existingRsvp={existing}
      wall={await publicWall(inv.weddingId)}
      credits={await weddingCredits(inv.weddingId)}
      invite={{ token, guestName: inv.guestName, householdSize: inv.householdSize }}
    />
  );
}
