"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { formatWeddingDate, localToInstant } from "@/lib/dates";
import { getMessages, type Locale } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/client";
import { weddingConfigSchema, type WeddingConfig } from "@/modules/template/config";
import { deleteWeddingAction, saveWeddingAction, setPublishedAction } from "@/modules/wedding/actions";
import { templateComponents } from "@/templates";
import { templateKeys, templateMeta, type TemplateKey } from "@/templates/registry";
import { Countdown } from "@/components/wedding/countdown";
import { RsvpForm } from "@/components/wedding/rsvp-form";
import { Button, buttonClass } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { PhotoField } from "./photo-field";

type Draft = { templateKey: TemplateKey; defaultLocale: Locale; config: WeddingConfig };
type SaveStatus = "idle" | "saving" | "saved" | "error" | "invalid";

const AUTOSAVE_MS = 900;

export function Editor({
  weddingId,
  slug,
  published,
  initial,
  publicUrl,
  publishBlocked = null,
  billing = null,
}: {
  weddingId: string;
  slug: string;
  published: boolean;
  initial: Draft;
  publicUrl: string;
  /** Why publishing needs a (different) package first; null when publishing is allowed. */
  publishBlocked?: "unpaid" | "premiumTemplate" | null;
  /** Set when payments are required on this server; planName is the paid package, if any. */
  billing?: { planName: string | null } | null;
}) {
  const { locale, t } = useI18n();
  const [draft, setDraft] = useState<Draft>(initial);
  const [status, setStatus] = useState<SaveStatus>("idle");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [view, setView] = useState<"edit" | "preview">("edit");
  const [device, setDevice] = useState<"mobile" | "desktop">("mobile");
  const rootRef = useRef<HTMLDivElement>(null);
  const dirty = useRef(false);
  const lastSaved = useRef(JSON.stringify(initial));

  // Marks the editor as interactive (used by end-to-end tests to avoid typing before hydration).
  useEffect(() => {
    rootRef.current?.setAttribute("data-editor-ready", "");
  }, []);

  const save = useCallback(
    async (d: Draft) => {
      const serialized = JSON.stringify(d);
      if (serialized === lastSaved.current) return;
      const check = weddingConfigSchema.safeParse(d.config);
      if (!check.success) {
        setErrors(Object.fromEntries(check.error.issues.map((i) => [i.path.join("."), i.message])));
        setStatus("invalid");
        return;
      }
      setErrors({});
      setStatus("saving");
      const res = await saveWeddingAction(weddingId, d);
      if (res.ok) {
        lastSaved.current = serialized;
        dirty.current = false;
        setStatus("saved");
      } else if (res.error === "invalid") {
        setErrors(Object.fromEntries(res.issues.map((i) => [i.path.replace(/^config\./, ""), i.message])));
        setStatus("invalid");
      } else {
        setStatus("error");
      }
    },
    [weddingId],
  );

  // Debounced autosave on every change; retry after an error.
  useEffect(() => {
    if (!dirty.current) return;
    const id = setTimeout(() => void save(draft), status === "error" ? 5000 : AUTOSAVE_MS);
    return () => clearTimeout(id);
  }, [draft, save, status]);

  // Warn before leaving with unsaved changes.
  useEffect(() => {
    const onLeave = (e: BeforeUnloadEvent) => {
      if (dirty.current) e.preventDefault();
    };
    window.addEventListener("beforeunload", onLeave);
    return () => window.removeEventListener("beforeunload", onLeave);
  }, []);

  const update = (patch: Partial<WeddingConfig>) => {
    dirty.current = true;
    setDraft((d) => ({ ...d, config: { ...d.config, ...patch } }));
  };
  const updateDraft = (patch: Partial<Draft>) => {
    dirty.current = true;
    setDraft((d) => ({ ...d, ...patch }));
  };

  const c = draft.config;
  const err = (path: string) => (errors[path] ? (errors[path] === "required" ? t("editor.required") : errors[path]) : undefined);

  const datePreview = useMemo(() => {
    try {
      return formatWeddingDate(localToInstant(c.date, c.time), locale, "both").join(" · ");
    } catch {
      return "";
    }
  }, [c.date, c.time, locale]);

  return (
    <div ref={rootRef} className="flex min-h-[calc(100svh-4rem)] flex-col">
      <Toolbar
        status={status}
        published={published}
        weddingId={weddingId}
        publicUrl={publicUrl}
        names={`${c.brideName} & ${c.groomName}`}
        view={view}
        setView={setView}
        flush={() => save(draft)}
        publishBlocked={publishBlocked}
        billing={billing}
      />
      <div className="flex flex-1 flex-col lg:flex-row">
        {/* Controls */}
        <div className={`${view === "preview" ? "hidden" : "block"} w-full shrink-0 border-line bg-white lg:block lg:h-[calc(100svh-8rem)] lg:w-[25rem] lg:overflow-y-auto lg:border-r`}>
          <div className="space-y-2 p-5 pb-24">
            <Group title={t("editor.sectionCouple")} open>
              <Field label={t("editor.brideName")} htmlFor="brideName" error={err("brideName")}>
                <Input id="brideName" value={c.brideName} maxLength={60} onChange={(e) => update({ brideName: e.target.value })} aria-invalid={!!err("brideName")} />
              </Field>
              <Field label={t("editor.groomName")} htmlFor="groomName" error={err("groomName")}>
                <Input id="groomName" value={c.groomName} maxLength={60} onChange={(e) => update({ groomName: e.target.value })} aria-invalid={!!err("groomName")} />
              </Field>
              <Field label={t("editor.headline")} htmlFor="headline">
                <Input id="headline" value={c.headline} maxLength={120} placeholder={t("editor.headlinePlaceholder")} onChange={(e) => update({ headline: e.target.value })} />
              </Field>
              <Field label={t("editor.message")} htmlFor="message">
                <Textarea id="message" value={c.message} maxLength={600} rows={4} placeholder={t("editor.messagePlaceholder")} onChange={(e) => update({ message: e.target.value })} />
              </Field>
            </Group>

            <Group title={t("photo.title")}>
              <PhotoField
                weddingId={weddingId}
                photoId={c.photoId}
                beforeUpload={() => save(draft)}
                onChange={(photoId) => {
                  // The server already stored this on the wedding; mirror it locally without re-saving.
                  setDraft((d) => {
                    const next = { ...d, config: { ...d.config, photoId } };
                    lastSaved.current = JSON.stringify(next);
                    return next;
                  });
                  setStatus("saved");
                }}
              />
            </Group>

            <Group title={t("editor.sectionDate")} open>
              <Field label={t("editor.date")} htmlFor="date" hint={datePreview ? t("editor.dateHelp", { preview: datePreview }) : undefined} error={err("date")}>
                <Input id="date" type="date" value={c.date} onChange={(e) => update({ date: e.target.value })} aria-invalid={!!err("date")} />
              </Field>
              <Field label={t("editor.time")} htmlFor="time" error={err("time")}>
                <Input id="time" type="time" value={c.time} onChange={(e) => update({ time: e.target.value })} />
              </Field>
              <Field label={t("editor.calendar")} htmlFor="calendar">
                <Select id="calendar" value={c.calendar} onChange={(e) => update({ calendar: e.target.value as WeddingConfig["calendar"] })}>
                  <option value="both">{t("editor.calendarBoth")}</option>
                  <option value="ethiopian">{t("editor.calendarEthiopian")}</option>
                  <option value="gregorian">{t("editor.calendarGregorian")}</option>
                </Select>
              </Field>
            </Group>

            <Group title={t("editor.sectionPlaces")}>
              <Field label={t("editor.ceremonyVenue")} htmlFor="ceremonyVenue">
                <Input id="ceremonyVenue" value={c.ceremonyVenue} maxLength={120} onChange={(e) => update({ ceremonyVenue: e.target.value })} />
              </Field>
              <Field label={t("editor.ceremonyAddress")} htmlFor="ceremonyAddress">
                <Input id="ceremonyAddress" value={c.ceremonyAddress} maxLength={200} onChange={(e) => update({ ceremonyAddress: e.target.value })} />
              </Field>
              <Field label={t("editor.mapUrl")} htmlFor="mapUrl" hint={t("editor.mapUrlHelp")} error={err("mapUrl")}>
                <Input id="mapUrl" type="url" inputMode="url" value={c.mapUrl} onChange={(e) => update({ mapUrl: e.target.value })} aria-invalid={!!err("mapUrl")} />
              </Field>
              <Field label={t("editor.receptionVenue")} htmlFor="receptionVenue">
                <Input id="receptionVenue" value={c.receptionVenue} maxLength={120} onChange={(e) => update({ receptionVenue: e.target.value })} />
              </Field>
              <Field label={t("editor.receptionAddress")} htmlFor="receptionAddress">
                <Input id="receptionAddress" value={c.receptionAddress} maxLength={200} onChange={(e) => update({ receptionAddress: e.target.value })} />
              </Field>
              <Field label={t("editor.receptionTime")} htmlFor="receptionTime">
                <Input id="receptionTime" type="time" value={c.receptionTime} onChange={(e) => update({ receptionTime: e.target.value })} />
              </Field>
              <Field label={t("editor.dressCode")} htmlFor="dressCode">
                <Input id="dressCode" value={c.dressCode} maxLength={120} onChange={(e) => update({ dressCode: e.target.value })} />
              </Field>
            </Group>

            <Group title={t("editor.sectionSchedule")}>
              <ScheduleEditor items={c.schedule} onChange={(schedule) => update({ schedule })} errors={errors} />
            </Group>

            <Group title={t("editor.sectionDesign")}>
              <Field label={t("editor.template")} htmlFor="templateKey">
                <Select id="templateKey" value={draft.templateKey} onChange={(e) => updateDraft({ templateKey: e.target.value as TemplateKey })}>
                  {templateKeys.map((k) => (
                    <option key={k} value={k}>
                      {templateMeta[k].name[locale]}
                    </option>
                  ))}
                </Select>
              </Field>
              <fieldset>
                <legend className="mb-2 text-sm font-medium">{t("editor.accent")}</legend>
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      ["gold", "#C6A46A", t("editor.accentGold")],
                      ["burgundy", "#641C35", t("editor.accentBurgundy")],
                      ["emerald", "#1F5C4A", t("editor.accentEmerald")],
                      ["charcoal", "#282522", t("editor.accentCharcoal")],
                    ] as const
                  ).map(([key, color, label]) => (
                    <label key={key} className={`flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-sm ${c.accent === key ? "border-ink" : "border-ink/15"}`}>
                      <input type="radio" name="accent" value={key} checked={c.accent === key} onChange={() => update({ accent: key })} className="sr-only" />
                      <span className="h-4 w-4 rounded-full" style={{ background: color }} aria-hidden />
                      {label}
                    </label>
                  ))}
                </div>
              </fieldset>
              <Field label={t("editor.language")} htmlFor="defaultLocale">
                <Select id="defaultLocale" value={draft.defaultLocale} onChange={(e) => updateDraft({ defaultLocale: e.target.value as Locale })}>
                  <option value="en">English</option>
                  <option value="am">አማርኛ</option>
                </Select>
              </Field>
            </Group>

            <Group title={t("editor.sectionPage")}>
              {(
                [
                  ["countdown", t("editor.showCountdown")],
                  ["schedule", t("editor.showSchedule")],
                  ["rsvp", t("editor.showRsvp")],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="flex items-center justify-between py-1.5 text-[15px]">
                  {label}
                  <input
                    type="checkbox"
                    role="switch"
                    checked={c.sections[key]}
                    onChange={(e) => update({ sections: { ...c.sections, [key]: e.target.checked } })}
                    className="h-5 w-5 accent-burgundy"
                  />
                </label>
              ))}
              <p className="pt-2 text-[13px] text-muted">
                {t("editor.slug")}: <span className="font-mono text-ink">/w/{slug}</span>
              </p>
            </Group>

            <Group title={t("editor.dangerZone")}>
              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={async () => {
                  if (confirm(t("editor.deleteConfirm"))) {
                    dirty.current = false;
                    await deleteWeddingAction(weddingId, locale);
                  }
                }}
              >
                {t("editor.deleteWedding")}
              </Button>
            </Group>
          </div>
        </div>

        {/* Live preview */}
        <div className={`${view === "edit" ? "hidden" : "flex"} flex-1 flex-col bg-beige/40 lg:flex`}>
          <div className="flex items-center justify-center gap-1 border-b border-line bg-white/60 py-2">
            {(["mobile", "desktop"] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDevice(d)}
                aria-pressed={device === d}
                className={`rounded-full px-4 py-1.5 text-sm ${device === d ? "bg-ink text-white" : "text-ink/70 hover:bg-ink/5"}`}
              >
                {d === "mobile" ? t("editor.mobile") : t("editor.desktop")}
              </button>
            ))}
          </div>
          <div className="flex-1 overflow-auto p-4 sm:p-8 lg:h-[calc(100svh-10.75rem)]">
            <Preview draft={draft} device={device} />
          </div>
        </div>
      </div>
    </div>
  );
}

function Preview({ draft, device }: { draft: Draft; device: "mobile" | "desktop" }) {
  const Template = templateComponents[draft.templateKey];
  const messages = getMessages(draft.defaultLocale);
  // Render even while some fields are invalid, falling back to the last valid shape.
  const parsed = weddingConfigSchema.safeParse(draft.config);
  const config = parsed.success ? parsed.data : draft.config;
  let starts = "";
  try {
    starts = localToInstant(config.date, config.time).toISOString();
  } catch {}
  return (
    <div
      className={`mx-auto overflow-hidden bg-white shadow-xl ring-1 ring-ink/10 transition-[max-width] duration-300 ${
        device === "mobile" ? "max-w-[390px] rounded-[1.75rem]" : "max-w-[1100px] rounded-xl"
      }`}
    >
      <Template
        config={config}
        locale={draft.defaultLocale}
        labels={messages.wedding}
        mode="preview"
        slots={{
          countdown: starts ? <Countdown targetIso={starts} labels={messages.wedding} /> : null,
          rsvp: <RsvpForm slug="preview" labels={messages.rsvp} demo />,
        }}
      />
    </div>
  );
}

function Group({ title, open = false, children }: { title: string; open?: boolean; children: React.ReactNode }) {
  return (
    <details open={open} className="group rounded-[var(--radius-control)] border border-line [&[open]]:pb-2">
      <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 font-medium [&::-webkit-details-marker]:hidden">
        {title}
        <svg viewBox="0 0 12 8" className="h-2 w-3 text-muted transition-transform group-open:rotate-180" aria-hidden>
          <path d="M1 1l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      </summary>
      <div className="space-y-4 px-4 pt-1">{children}</div>
    </details>
  );
}

function ScheduleEditor({
  items,
  onChange,
  errors,
}: {
  items: WeddingConfig["schedule"];
  onChange: (items: WeddingConfig["schedule"]) => void;
  errors: Record<string, string>;
}) {
  const { t } = useI18n();
  return (
    <div className="space-y-3">
      {items.map((item, i) => (
        <div key={i} className="flex items-end gap-2">
          <div className="w-28 shrink-0">
            <label className="mb-1 block text-xs text-muted" htmlFor={`s-time-${i}`}>
              {t("editor.scheduleTime")}
            </label>
            <Input
              id={`s-time-${i}`}
              type="time"
              value={item.time}
              aria-invalid={!!errors[`schedule.${i}.time`]}
              onChange={(e) => onChange(items.map((x, j) => (j === i ? { ...x, time: e.target.value } : x)))}
            />
          </div>
          <div className="flex-1">
            <label className="mb-1 block text-xs text-muted" htmlFor={`s-label-${i}`}>
              {t("editor.scheduleLabel")}
            </label>
            <Input
              id={`s-label-${i}`}
              value={item.label}
              maxLength={80}
              aria-invalid={!!errors[`schedule.${i}.label`]}
              onChange={(e) => onChange(items.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))}
            />
          </div>
          <button
            type="button"
            onClick={() => onChange(items.filter((_, j) => j !== i))}
            className="h-11 shrink-0 rounded-[var(--radius-control)] px-2 text-sm text-muted hover:bg-ink/5 hover:text-danger"
            aria-label={`${t("editor.scheduleRemove")} ${i + 1}`}
          >
            ✕
          </button>
        </div>
      ))}
      {items.length < 12 ? (
        <Button type="button" variant="secondary" size="sm" onClick={() => onChange([...items, { time: "18:00", label: "" }])}>
          + {t("editor.scheduleAdd")}
        </Button>
      ) : null}
    </div>
  );
}

function Toolbar({
  status,
  published,
  weddingId,
  publicUrl,
  names,
  view,
  setView,
  flush,
  publishBlocked,
  billing,
}: {
  publishBlocked: "unpaid" | "premiumTemplate" | null;
  billing: { planName: string | null } | null;
  status: SaveStatus;
  published: boolean;
  weddingId: string;
  publicUrl: string;
  names: string;
  view: "edit" | "preview";
  setView: (v: "edit" | "preview") => void;
  flush: () => Promise<void>;
}) {
  const { locale, t } = useI18n();
  const [pending, start] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const [copied, setCopied] = useState(false);

  const statusText =
    status === "saving" ? t("editor.saving") : status === "saved" ? t("editor.saved") : status === "error" ? t("editor.saveError") : status === "invalid" ? t("editor.fixErrors") : "";

  const togglePublish = (value: boolean) =>
    start(async () => {
      await flush();
      await setPublishedAction(weddingId, value);
      setConfirming(false);
    });

  const telegram = `https://t.me/share/url?url=${encodeURIComponent(publicUrl)}&text=${encodeURIComponent(names)}`;

  return (
    <div className="sticky top-0 z-20 border-b border-line bg-white">
      <div className="flex min-h-16 flex-wrap items-center justify-between gap-3 px-4 py-2 sm:px-5">
        <div className="flex items-center gap-4">
          <Link href={`/${locale}/dashboard`} className="text-sm text-muted hover:text-ink">
            ← {t("editor.back")}
          </Link>
          <nav aria-label="Wedding" className="hidden items-center gap-3 text-sm md:flex">
            <Link href={`/${locale}/dashboard/weddings/${weddingId}/guests`} className="text-burgundy hover:underline">
              {t("guests.tabGuests")}
            </Link>
            <Link href={`/${locale}/dashboard/weddings/${weddingId}/rsvps`} className="text-burgundy hover:underline">
              {t("guests.tabRsvps")}
            </Link>
            <a href={`/api/v1/weddings/${weddingId}/print.pdf?lang=${locale}`} className="text-burgundy hover:underline">
              {t("print.pdf")}
            </a>
            <a href={`/api/v1/weddings/${weddingId}/share.png?lang=${locale}`} className="text-burgundy hover:underline">
              {t("print.shareImage")}
            </a>
            {billing ? (
              <Link href={`/${locale}/dashboard/weddings/${weddingId}/checkout`} className="text-burgundy hover:underline">
                {billing.planName ? `${t("billing.current")}: ${billing.planName}` : t("billing.choosePackage")}
              </Link>
            ) : null}
          </nav>
          <span
            role="status"
            aria-live="polite"
            className={`text-sm ${status === "error" || status === "invalid" ? "text-danger" : "text-muted"}`}
          >
            {statusText}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setView(view === "edit" ? "preview" : "edit")}
            className={buttonClass("secondary", "sm", "lg:hidden")}
          >
            {view === "edit" ? t("editor.preview") : t("editor.edit")}
          </button>
          {published ? (
            <Button variant="ghost" size="sm" disabled={pending} onClick={() => togglePublish(false)}>
              {t("editor.unpublish")}
            </Button>
          ) : publishBlocked ? (
            <Link href={`/${locale}/dashboard/weddings/${weddingId}/checkout`} className={buttonClass("primary", "sm")} title={t(publishBlocked === "premiumTemplate" ? "billing.needPremium" : "billing.needPlanBody")}>
              {t("editor.publish")}
            </Link>
          ) : (
            <Button size="sm" disabled={pending || status === "invalid"} onClick={() => setConfirming(true)}>
              {t("editor.publish")}
            </Button>
          )}
        </div>
      </div>

      {confirming && !published ? (
        <div role="dialog" aria-modal="false" aria-labelledby="publish-confirm" className="border-t border-line bg-ivory px-5 py-4">
          <div className="mx-auto flex max-w-3xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p id="publish-confirm" className="text-sm">
              {t("editor.publishConfirm")}
            </p>
            <div className="flex gap-2">
              <Button variant="ghost" size="sm" onClick={() => setConfirming(false)}>
                ✕
              </Button>
              <Button size="sm" disabled={pending} onClick={() => togglePublish(true)}>
                {t("editor.publish")}
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {publishBlocked ? (
        <div className="border-t border-gold/30 bg-gold/10 px-5 py-3">
          <div className="mx-auto flex max-w-4xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-gold-ink">{t(publishBlocked === "premiumTemplate" ? "billing.needPremium" : "billing.needPlanBody")}</p>
            <Link href={`/${locale}/dashboard/weddings/${weddingId}/checkout`} className={buttonClass("primary", "sm")}>
              {t("billing.choosePackage")}
            </Link>
          </div>
        </div>
      ) : null}

      {published ? (
        <div className="border-t border-success/20 bg-success/5 px-5 py-3">
          <div className="mx-auto flex max-w-4xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm">
              <span className="font-medium text-success">{t("editor.published")}</span>{" "}
              <a href={publicUrl} target="_blank" rel="noopener" className="break-all text-ink underline-offset-4 hover:underline">
                {publicUrl}
              </a>
            </p>
            <div className="flex gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={async () => {
                  await navigator.clipboard.writeText(publicUrl);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }}
              >
                {copied ? t("editor.copied") : t("editor.copyLink")}
              </Button>
              <a href={telegram} target="_blank" rel="noopener" className={buttonClass("secondary", "sm")}>
                {t("editor.shareTelegram")}
              </a>
            </div>
          </div>
        </div>
      ) : (
        <p className="border-t border-line bg-ivory px-5 py-2 text-center text-[13px] text-muted">{t("editor.draft")}</p>
      )}
    </div>
  );
}
