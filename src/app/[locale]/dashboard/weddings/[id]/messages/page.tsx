import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { locale as rootLocale } from "next/root-params";
import { getMessages, getTranslator, isLocale, type Locale } from "@/lib/i18n";
import { isCardTemplateKey } from "@/cards";
import { requireUser } from "@/modules/identity";
import { listMessages } from "@/modules/message/service";
import { WeddingNotFoundError, getWeddingForActor } from "@/modules/wedding/service";
import { WeddingTabs } from "@/components/dashboard/wedding-tabs";
import { InboxActions } from "@/components/dashboard/inbox-actions";
import { ScaledCard } from "@/components/cards/scaled-card";

export const metadata = { title: "Cards & wishes" };
const filters = ["pending", "approved", "hidden", "all"] as const;

export default async function MessagesPage({ params, searchParams }: PageProps<"/[locale]/dashboard/weddings/[id]/messages">) {
  const l = await rootLocale();
  const locale = isLocale(l) ? l : "en";
  return (
    <div className="mx-auto max-w-6xl px-5 py-10">
      <Suspense fallback={<div className="h-64 animate-pulse rounded-[var(--radius-card)] bg-white" />}>
        <Inbox locale={locale} params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Inbox({
  locale,
  params,
  searchParams,
}: { locale: Locale } & Pick<PageProps<"/[locale]/dashboard/weddings/[id]/messages">, "params" | "searchParams">) {
  const t = getTranslator(locale);
  const user = await requireUser(locale);
  const { id } = await params;
  const { status } = await searchParams;
  const filter = filters.includes(status as (typeof filters)[number]) ? (status as (typeof filters)[number]) : "pending";
  let wedding, all;
  try {
    wedding = await getWeddingForActor(user, id);
    all = await listMessages(user, id);
  } catch (e) {
    if (e instanceof WeddingNotFoundError) notFound();
    throw e;
  }
  const couple = `${wedding.config.brideName} & ${wedding.config.groomName}`;
  const counts = { pending: 0, approved: 0, hidden: 0, all: all.length };
  for (const m of all) counts[m.status]++;
  const shown = filter === "all" ? all : all.filter((m) => m.status === filter);

  return (
    <>
      <Link href={`/${locale}/dashboard`} className="text-sm text-muted hover:text-ink">
        ← {t("editor.back")}
      </Link>
      <h1 className="mt-4 font-display text-3xl">{couple}</h1>
      <div className="mt-6">
        <WeddingTabs locale={locale} weddingId={id} current="messages" t={t} pending={counts.pending} />
      </div>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <nav aria-label={t("inbox.title")} className="flex flex-wrap gap-2">
          {filters.map((f) => (
            <Link
              key={f}
              href={`?status=${f}`}
              aria-current={filter === f ? "page" : undefined}
              className={`rounded-full px-3.5 py-1.5 text-sm ${filter === f ? "bg-ink text-white" : "border border-ink/15 bg-white text-ink/80 hover:border-ink/30"}`}
            >
              {t(`inbox.${f}`)} · {counts[f]}
            </Link>
          ))}
        </nav>
        {counts.approved > 0 ? (
          <a href={`/api/v1/weddings/${id}/keepsake.pdf`} className="text-sm font-medium text-burgundy underline-offset-4 hover:underline">
            {t("inbox.keepsake")}
          </a>
        ) : null}
      </div>
      <p className="mt-3 text-sm text-muted">{t("inbox.help")}</p>

      {all.length === 0 ? (
        <p className="mt-8 rounded-[var(--radius-card)] border border-dashed border-ink/20 bg-white px-6 py-12 text-center text-muted">{t("inbox.empty")}</p>
      ) : shown.length === 0 ? (
        <p className="mt-8 text-center text-muted">{t("inbox.emptyFilter")}</p>
      ) : (
        <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((m) => (
            <li key={m.id} className="flex flex-col overflow-hidden rounded-[var(--radius-card)] border border-line bg-white">
              <div className="flex justify-center bg-beige/50 p-4">
                {m.kind === "card" && isCardTemplateKey(m.cardTemplateKey) ? (
                  <div className="overflow-hidden rounded-lg shadow ring-1 ring-black/5">
                    <ScaledCard
                      width={240}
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
                  <blockquote lang={m.locale} className="w-full rounded-lg bg-white p-5 text-left">
                    <p className="whitespace-pre-line font-display text-lg">“{m.body}”</p>
                    <footer className="mt-2 text-sm font-medium text-gold-ink">— {m.senderName}</footer>
                  </blockquote>
                )}
              </div>
              <div className="flex flex-1 flex-col gap-3 p-4">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className={`rounded-full px-2 py-0.5 font-medium ${m.visibility === "private" ? "bg-ink/5 text-muted" : "bg-success/10 text-success"}`}>
                    {m.visibility === "private" ? t("inbox.private") : t("inbox.public")}
                  </span>
                  <span className="rounded-full bg-ink/5 px-2 py-0.5 text-muted">{t(`inbox.${m.status}`)}</span>
                  {m.openReports > 0 ? <span className="rounded-full bg-danger/10 px-2 py-0.5 font-medium text-danger">{t("inbox.reported", { count: m.openReports })}</span> : null}
                </div>
                <InboxActions id={m.id} status={m.status} favorite={m.isFavorite === 1} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
