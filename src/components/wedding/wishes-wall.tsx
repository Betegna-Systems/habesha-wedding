import Link from "next/link";
import { getMessages, type Messages } from "@/lib/i18n";
import { isCardTemplateKey } from "@/cards";
import { ScaledCard } from "@/components/cards/scaled-card";
import { ReportButton } from "./report-button";

export type WallItem = {
  id: string;
  kind: "card" | "wish";
  senderName: string;
  body: string;
  cardTemplateKey: string | null;
  locale: string;
  photoAssetId: string | null;
};

/** "Send your congratulations" call to action + the approved public cards and wishes. */
export function WishesWall({
  items,
  sendHref,
  couple,
  messages,
}: {
  items: WallItem[];
  sendHref: string;
  couple: string;
  messages: Messages;
}) {
  const t = messages;
  return (
    <section id="wishes" className="mx-auto max-w-5xl scroll-mt-6 px-6 pb-16 pt-4 text-center">
      <div className="mx-auto max-w-md rounded-2xl border border-[var(--accent)]/40 bg-white/70 px-6 py-8">
        <p className="font-display text-2xl">{t.cards.cta}</p>
        <p className="mt-2 text-sm text-[#6B6762]">{t.cards.ctaBody}</p>
        <Link href={sendHref} className="mt-5 inline-flex h-11 items-center rounded-md bg-[var(--accent-ink)] px-6 text-[15px] font-medium text-white hover:opacity-90">
          {t.cards.cta}
        </Link>
      </div>

      {items.length > 0 ? (
        <>
          <h2 className="mt-14 font-display text-3xl">{t.wall.title}</h2>
          <ul className="mt-8 grid grid-cols-1 justify-items-center gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((m) => (
              <li key={m.id} className="w-full max-w-[300px]">
                {m.kind === "card" && isCardTemplateKey(m.cardTemplateKey) ? (
                  <div className="overflow-hidden rounded-xl shadow-md ring-1 ring-black/5">
                    <ScaledCard
                      width={300}
                      label={`${m.senderName}: ${m.body}`}
                      template={m.cardTemplateKey}
                      title={getMessages(m.locale === "am" ? "am" : "en").cards.defaultTitle}
                      body={m.body}
                      senderName={m.senderName}
                      couple={couple}
                      photoSrc={m.photoAssetId ? `/media/${m.photoAssetId}?w=600` : null}
                      locale={m.locale === "am" ? "am" : "en"}
                    />
                  </div>
                ) : (
                  <blockquote lang={m.locale} className="rounded-xl bg-white/80 px-6 py-6 text-left shadow-sm ring-1 ring-black/5">
                    <p className="whitespace-pre-line font-display text-lg leading-relaxed">“{m.body}”</p>
                    <footer className="mt-3 text-sm font-medium text-[var(--accent-ink)]">— {m.senderName}</footer>
                  </blockquote>
                )}
                <div className="mt-2 flex justify-end">
                  <ReportButton messageId={m.id} labels={t.wall} />
                </div>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </section>
  );
}
