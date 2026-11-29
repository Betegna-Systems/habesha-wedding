import Link from "next/link";
import { Suspense } from "react";
import { getMessages, type Locale } from "@/lib/i18n";
import { I18nProvider } from "@/lib/i18n/client";
import { localToInstant } from "@/lib/dates";
import type { WeddingConfig } from "@/modules/template/config";
import { templateComponents } from "@/templates";
import type { TemplateKey } from "@/templates/registry";
import { LanguageSwitch } from "@/components/site/language-switch";
import { Countdown } from "./countdown";
import { RsvpForm, type ExistingRsvp } from "./rsvp-form";
import { WishesWall, type WallItem } from "./wishes-wall";

/** The full public wedding page: template + countdown + RSVP + language switch. */
export function WeddingView({
  slug,
  templateKey,
  config,
  locale,
  existingRsvp,
  demo = false,
  invite,
  wall,
}: {
  slug: string;
  templateKey: TemplateKey;
  config: WeddingConfig;
  locale: Locale;
  existingRsvp?: ExistingRsvp | null;
  demo?: boolean;
  /** Personal invitation: greets the guest and ties the RSVP to them. */
  invite?: { token: string; guestName: string; householdSize: number };
  /** Approved public cards and wishes; undefined hides the section (demo). */
  wall?: WallItem[];
}) {
  const messages = getMessages(locale);
  const Template = templateComponents[templateKey];
  const starts = localToInstant(config.date, config.time).toISOString();

  return (
    <I18nProvider locale={locale} messages={messages}>
      {demo ? (
        <p role="note" className="bg-ink px-4 py-2 text-center text-sm text-white">
          {messages.wedding.demoBanner}
        </p>
      ) : null}
      {invite ? (
        <div lang={locale} className="border-b border-[#C6A46A]/40 bg-[#FAF7F2] px-6 py-5 text-center">
          <p className="font-display text-2xl text-ink">{messages.invite.dear.replace("{name}", invite.guestName)}</p>
          {invite.householdSize > 1 ? (
            <p className="mt-1 text-sm text-muted">{messages.invite.forPeople.replace("{count}", String(invite.householdSize))}</p>
          ) : null}
        </div>
      ) : null}
      <div className="relative">
        <div className="absolute right-4 top-12 z-10">
          <Suspense fallback={null}>
            <LanguageSwitch className="bg-white/80 backdrop-blur" />
          </Suspense>
        </div>
        <Template
          config={config}
          locale={locale}
          labels={messages.wedding}
          slots={{
            countdown: <Countdown targetIso={starts} labels={messages.wedding} />,
            rsvp: (
              <RsvpForm
                slug={slug}
                labels={messages.rsvp}
                existing={existingRsvp}
                demo={demo}
                invite={invite?.token}
                defaults={invite ? { guestName: invite.guestName, attendeeCount: invite.householdSize } : undefined}
              />
            ),
            footer: (
              <>
                {wall ? (
                  <WishesWall
                    items={wall}
                    couple={`${config.brideName} ${messages.wedding.and} ${config.groomName}`}
                    messages={messages}
                    sendHref={`/w/${slug}/send-card?lang=${locale}${invite ? `&invite=${encodeURIComponent(invite.token)}` : ""}`}
                  />
                ) : null}
              <p className="py-8 text-center text-sm text-[#6B6762]">
                <Link href={`/${locale}`} className="underline-offset-4 hover:underline">
                  {messages.wedding.madeWith}
                </Link>
              </p>
              </>
            ),
          }}
        />
      </div>
    </I18nProvider>
  );
}
