"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n/client";
import { shrinkImage } from "@/lib/shrink-image";
import { vendorPhotoAction } from "@/modules/vendor/actions";
import { buttonClass } from "@/components/ui/button";

export function PhotoManager({ photos, max }: { photos: Array<{ id: string }>; max: number }) {
  const { t } = useI18n();
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [consent, setConsent] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const full = photos.length >= max;

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setError(null);
    const list = Array.from(files).slice(0, max - photos.length);
    setProgress({ done: 0, total: list.length });
    for (const [i, file] of list.entries()) {
      const body = new FormData();
      body.set("file", await shrinkImage(file));
      body.set("consent", String(consent));
      const res = await fetch("/api/v1/vendor/photos", { method: "POST", body }).catch(() => null);
      if (!res?.ok) {
        const code = res ? ((await res.json().catch(() => ({}))) as { error?: string }).error : undefined;
        setError(code === "limit" ? t("vendors.photoLimit") : code === "consent" ? t("vendors.consentFirst") : t("vendors.photoError"));
        break;
      }
      setProgress({ done: i + 1, total: list.length });
    }
    setProgress(null);
    if (input.current) input.current.value = "";
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">{t("vendors.photosHint", { count: photos.length, max })}</p>
      {photos.length ? (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {photos.map((p, i) => (
            <li key={p.id} className="overflow-hidden rounded-[var(--radius-control)] border border-line bg-white">
              <div className="relative aspect-square bg-ivory">
                {/* eslint-disable-next-line @next/next/no-img-element -- served by our /media route */}
                <img src={`/media/${p.id}?w=600`} alt="" className="h-full w-full object-cover" />
                {i === 0 ? <span className="absolute left-2 top-2 rounded-full bg-ink/80 px-2 py-0.5 text-xs text-white">{t("vendors.cover")}</span> : null}
              </div>
              <div className="flex justify-between gap-1 p-1.5">
                {i > 0 ? (
                  <button type="button" disabled={pending} className="rounded px-2 py-1 text-xs text-ink hover:bg-ink/5" onClick={() => start(async () => void (await vendorPhotoAction(p.id, "cover")))}>
                    {t("vendors.makeCover")}
                  </button>
                ) : (
                  <span />
                )}
                <button type="button" disabled={pending} className="rounded px-2 py-1 text-xs text-danger hover:bg-danger/5" onClick={() => start(async () => void (await vendorPhotoAction(p.id, "delete")))}>
                  {t("vendors.deletePhoto")}
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}

      {full ? (
        <p className="text-sm text-muted">{t("vendors.photoLimit")}</p>
      ) : (
        <div className="space-y-3 rounded-[var(--radius-control)] border border-dashed border-ink/20 bg-white p-4">
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 accent-burgundy" />
            {t("vendors.photoConsent")}
          </label>
          <input
            ref={input}
            id="vendor-photos"
            type="file"
            accept="image/jpeg,image/png,image/webp,image/heic,image/heif,image/avif"
            multiple
            className="sr-only"
            disabled={!consent || !!progress}
            onChange={(e) => void upload(e.target.files)}
          />
          <label
            htmlFor="vendor-photos"
            aria-disabled={!consent || !!progress}
            className={buttonClass("secondary", "sm", !consent || progress ? "pointer-events-none opacity-55" : "cursor-pointer")}
          >
            {progress ? t("vendors.uploading", progress) : t("vendors.addPhotos")}
          </label>
          {!consent ? <p className="text-[13px] text-muted">{t("vendors.consentFirst")}</p> : null}
        </div>
      )}
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
