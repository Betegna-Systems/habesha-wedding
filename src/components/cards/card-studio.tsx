"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { cardTemplateKeys, type CardTemplateKey } from "@/cards";
import { useI18n } from "@/lib/i18n/client";
import { shrinkImage } from "@/lib/shrink-image";
import { Button } from "@/components/ui/button";
import { ScaledCard } from "./scaled-card";

const MAX_BYTES = 10 * 1024 * 1024;
type ErrorKey = "errorRate" | "errorImage" | "errorConsent" | "errorGeneric";

/** Guests write a card: design, name, message, optional photo, public/private, live preview. */
export function CardStudio({ slug, couple, invite, defaultName = "" }: { slug: string; couple: string; invite?: string; defaultName?: string }) {
  const { locale, t } = useI18n();
  const ids = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  const [kind, setKind] = useState<"card" | "wish">("card");
  const [template, setTemplate] = useState<CardTemplateKey>("habesha");
  const [name, setName] = useState(defaultName);
  const [body, setBody] = useState("");
  const [visibility, setVisibility] = useState<"public" | "private">("public");
  const [file, setFile] = useState<File | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<ErrorKey | null>(null);
  const [sent, setSent] = useState(false);
  const [previewWidth, setPreviewWidth] = useState(320);
  const previewBox = useRef<HTMLDivElement>(null);

  useEffect(() => () => void (photoUrl && URL.revokeObjectURL(photoUrl)), [photoUrl]);
  useEffect(() => {
    const el = previewBox.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setPreviewWidth(Math.min(420, Math.floor(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, [sent]);

  const tplLabel: Record<CardTemplateKey, string> = {
    elegant: t("cards.tplElegant"),
    habesha: t("cards.tplHabesha"),
    floral: t("cards.tplFloral"),
    gold: t("cards.tplGold"),
  };

  const pickPhoto = async (picked?: File) => {
    setError(null);
    if (!picked) return;
    if (!/^image\/(jpeg|png|webp|avif)$/.test(picked.type)) return setError("errorImage");
    const f = await shrinkImage(picked);
    if (f.size > MAX_BYTES) return setError("errorImage");
    setFile(f);
    setPhotoUrl(URL.createObjectURL(f));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (file && !consent) return setError("errorConsent");
    setSending(true);
    setError(null);
    const fd = new FormData(e.currentTarget as HTMLFormElement);
    fd.set("kind", kind);
    fd.set("cardTemplateKey", kind === "card" ? template : "");
    fd.set("visibility", visibility);
    fd.set("locale", locale);
    if (invite) fd.set("invite", invite);
    if (file && kind === "card") {
      fd.set("file", file);
      fd.set("consent", "true");
    } else fd.delete("file");
    try {
      const res = await fetch(`/api/v1/public/weddings/${slug}/messages`, { method: "POST", body: fd });
      const json = await res.json().catch(() => ({}));
      if (res.ok) setSent(true);
      else setError(res.status === 429 ? "errorRate" : json.error === "invalidImage" ? "errorImage" : json.error === "consent" ? "errorConsent" : "errorGeneric");
    } catch {
      setError("errorGeneric");
    } finally {
      setSending(false);
    }
  };

  const back = invite ? `/i/${invite}` : `/w/${slug}`;

  if (sent) {
    return (
      <div role="status" className="mx-auto max-w-md py-16 text-center">
        <p className="font-display text-3xl">{t("cards.sent", { name })}</p>
        <p className="mt-3 text-muted">{t("cards.sentBody", { couple })}</p>
        <div className="mt-8 flex flex-col items-center gap-3">
          <Link href={`${back}?lang=${locale}`} className="font-medium text-burgundy underline underline-offset-4">
            {t("cards.backToWedding")}
          </Link>
          <button
            type="button"
            className="text-sm text-muted underline underline-offset-4"
            onClick={() => {
              setSent(false);
              setBody("");
              setFile(null);
              setPhotoUrl(null);
              setConsent(false);
            }}
          >
            {t("cards.sendAnother")}
          </button>
        </div>
      </div>
    );
  }

  const input = "w-full rounded-[var(--radius-control)] border border-ink/15 bg-white px-3.5 py-2.5 text-[15px] focus:border-burgundy focus:outline-none focus:ring-2 focus:ring-burgundy/15";

  return (
    <form onSubmit={submit} className="grid gap-10 lg:grid-cols-[1fr_auto]" noValidate>
      {/* Honeypot: hidden from people and assistive tech; bots tend to fill every field. */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-0 w-0 opacity-0" />
      <div className="space-y-7">
        <div role="radiogroup" aria-label={t("cards.studioTitle")} className="inline-flex rounded-full border border-ink/15 bg-white p-1">
          {(["card", "wish"] as const).map((k) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={kind === k}
              onClick={() => setKind(k)}
              className={`rounded-full px-4 py-2 text-sm ${kind === k ? "bg-ink text-white" : "text-ink/75"}`}
            >
              {k === "card" ? t("cards.kindCard") : t("cards.kindWish")}
            </button>
          ))}
        </div>

        {kind === "card" ? (
          <fieldset>
            <legend className="mb-3 text-sm font-medium">{t("cards.design")}</legend>
            <div className="grid grid-cols-4 gap-3">
              {cardTemplateKeys.map((k) => (
                <label key={k} className={`cursor-pointer overflow-hidden rounded-lg border-2 ${template === k ? "border-burgundy" : "border-transparent"}`}>
                  <input type="radio" name="tpl" value={k} checked={template === k} onChange={() => setTemplate(k)} className="sr-only" />
                  <ScaledCard width={120} template={k} title={t("cards.defaultTitle")} body="…" senderName="" couple="" locale={locale} />
                  <span className="block bg-white py-1.5 text-center text-xs">{tplLabel[k]}</span>
                </label>
              ))}
            </div>
          </fieldset>
        ) : null}

        <div className="space-y-1.5">
          <label htmlFor={`${ids}-name`} className="block text-sm font-medium">
            {t("cards.name")}
          </label>
          <input id={`${ids}-name`} name="senderName" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} className={input} autoComplete="name" />
        </div>
        <div className="space-y-1.5">
          <label htmlFor={`${ids}-body`} className="block text-sm font-medium">
            {t("cards.message")}
          </label>
          <textarea
            id={`${ids}-body`}
            name="body"
            required
            maxLength={600}
            rows={5}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder={t("cards.messagePlaceholder")}
            className={input}
          />
          <p className="text-right text-xs text-muted">{t("cards.chars", { count: body.length })}</p>
        </div>

        {kind === "card" ? (
          <div className="space-y-3">
            <p className="text-sm font-medium">{t("cards.photo")}</p>
            {file ? (
              <div className="flex items-center gap-3">
                <button type="button" className="text-sm text-danger underline" onClick={() => (setFile(null), setPhotoUrl(null), fileRef.current && (fileRef.current.value = ""))}>
                  {t("cards.removePhoto")}
                </button>
              </div>
            ) : (
              <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/avif" onChange={(e) => void pickPhoto(e.target.files?.[0])} className="block text-sm" aria-label={t("cards.photo")} />
            )}
            {file ? (
              <label className="flex items-start gap-3 text-sm">
                <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 h-4 w-4 accent-burgundy" />
                {t("cards.photoConsent")}
              </label>
            ) : null}
          </div>
        ) : null}

        <fieldset className="space-y-2">
          <legend className="mb-1 text-sm font-medium">{t("cards.visibility")}</legend>
          {(["public", "private"] as const).map((v) => (
            <label key={v} className={`flex cursor-pointer gap-3 rounded-lg border px-4 py-3 ${visibility === v ? "border-burgundy bg-burgundy/5" : "border-ink/15 bg-white"}`}>
              <input type="radio" name="vis" checked={visibility === v} onChange={() => setVisibility(v)} className="mt-1 accent-burgundy" />
              <span>
                <span className="block text-[15px]">{v === "public" ? t("cards.public") : t("cards.private")}</span>
                <span className="block text-[13px] text-muted">{v === "public" ? t("cards.publicHelp") : t("cards.privateHelp")}</span>
              </span>
            </label>
          ))}
        </fieldset>

        {error ? (
          <p role="alert" className="text-sm text-danger">
            {t(`cards.${error}`)}
          </p>
        ) : null}
        <Button type="submit" size="lg" disabled={sending || !name.trim() || !body.trim()}>
          {sending ? t("cards.sending") : t("cards.send")}
        </Button>
      </div>

      <div ref={previewBox} className="lg:w-[420px]">
        <p className="mb-3 text-sm font-medium">{t("cards.preview")}</p>
        <div className="overflow-hidden rounded-xl shadow-lg ring-1 ring-ink/10" aria-live="polite">
          <ScaledCard
            width={previewWidth}
            template={kind === "card" ? template : "elegant"}
            title={t("cards.defaultTitle")}
            body={body || t("cards.messagePlaceholder")}
            senderName={name || t("cards.name")}
            couple={couple}
            photoSrc={kind === "card" ? photoUrl : null}
            locale={locale}
          />
        </div>
      </div>
    </form>
  );
}
