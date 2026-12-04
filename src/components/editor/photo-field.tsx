"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import Cropper, { type Area } from "react-easy-crop";
import { useI18n } from "@/lib/i18n/client";
import { shrinkImage } from "@/lib/shrink-image";
import { Button, buttonClass } from "@/components/ui/button";

const MAX_BYTES = 10 * 1024 * 1024;
const ACCEPT = "image/jpeg,image/png,image/webp,image/avif";
type ErrorKey = "tooLarge" | "invalidImage" | "consentRequired" | "failed";

/**
 * Pick → crop (4:5) → confirm consent → upload with progress. The server re-validates
 * everything and does the actual crop; this UI only chooses the rectangle.
 */
export function PhotoField({
  weddingId,
  photoId,
  beforeUpload,
  onChange,
}: {
  weddingId: string;
  photoId: string;
  /** Lets the editor save pending changes first, so autosave can't overwrite the new photo. */
  beforeUpload: () => Promise<void>;
  onChange: (photoId: string) => void;
}) {
  const { t } = useI18n();
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [src, setSrc] = useState<string | null>(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [area, setArea] = useState<Area | null>(null);
  const [consent, setConsent] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<ErrorKey | null>(null);

  useEffect(() => () => void (src && URL.revokeObjectURL(src)), [src]);

  const pick = async (picked: File | undefined) => {
    setError(null);
    if (!picked) return;
    if (!ACCEPT.split(",").includes(picked.type)) return setError("invalidImage");
    // Shrink first, so the cropper and the server work on the same (smaller) image.
    const f = await shrinkImage(picked);
    if (f.size > MAX_BYTES) return setError("tooLarge");
    setFile(f);
    setSrc(URL.createObjectURL(f));
    setZoom(1);
    setCrop({ x: 0, y: 0 });
    setConsent(false);
  };

  const close = () => {
    setFile(null);
    setSrc(null);
    setProgress(null);
    if (inputRef.current) inputRef.current.value = "";
  };

  const onCropComplete = useCallback((_: Area, pixels: Area) => setArea(pixels), []);

  const upload = async () => {
    if (!file) return;
    if (!consent) return setError("consentRequired");
    setError(null);
    await beforeUpload();
    const body = new FormData();
    body.set("file", file);
    body.set("crop", JSON.stringify(area));
    body.set("consent", "true");
    setProgress(0);
    // XMLHttpRequest (not fetch) so we can show upload progress on slow connections.
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `/api/v1/weddings/${weddingId}/photo`);
    xhr.upload.onprogress = (e) => e.lengthComputable && setProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      let res: { id?: string; error?: string } = {};
      try {
        res = JSON.parse(xhr.responseText);
      } catch {}
      if (xhr.status === 200 && res.id) {
        onChange(res.id);
        close();
      } else {
        setProgress(null);
        setError(res.error === "tooLarge" ? "tooLarge" : res.error === "invalidImage" ? "invalidImage" : res.error === "consent" ? "consentRequired" : "failed");
      }
    };
    xhr.onerror = () => {
      setProgress(null);
      setError("failed");
    };
    xhr.send(body);
  };

  const remove = async () => {
    await beforeUpload();
    const res = await fetch(`/api/v1/weddings/${weddingId}/photo`, { method: "DELETE" });
    if (res.ok) onChange("");
    else setError("failed");
  };

  return (
    <div className="space-y-3">
      {photoId ? (
        // eslint-disable-next-line @next/next/no-img-element -- our own pre-sized variant
        <img src={`/media/${photoId}?w=600`} alt="" className="aspect-[4/5] w-32 rounded-lg border border-line object-cover" />
      ) : null}
      <p className="text-[13px] text-muted">{t("photo.help")}</p>
      <div className="flex flex-wrap gap-2">
        <label htmlFor={inputId} className={buttonClass("secondary", "sm", "cursor-pointer")}>
          {photoId ? t("photo.change") : t("photo.choose")}
        </label>
        <input ref={inputRef} id={inputId} type="file" accept={ACCEPT} className="sr-only" onChange={(e) => void pick(e.target.files?.[0])} />
        {photoId ? (
          <Button type="button" variant="ghost" size="sm" onClick={remove}>
            {t("photo.remove")}
          </Button>
        ) : null}
      </div>
      {error && !src ? (
        <p role="alert" className="text-sm text-danger">
          {t(`photo.${error}`)}
        </p>
      ) : null}

      {src ? (
        <div role="dialog" aria-modal="true" aria-labelledby={`${inputId}-title`} className="fixed inset-0 z-50 flex items-end justify-center bg-ink/60 p-0 sm:items-center sm:p-6">
          <div className="w-full max-w-lg overflow-hidden rounded-t-2xl bg-white sm:rounded-2xl">
            <h2 id={`${inputId}-title`} className="px-5 pt-5 text-lg font-semibold">
              {t("photo.cropTitle")}
            </h2>
            <div className="relative mt-4 h-[55svh] max-h-[460px] bg-ink">
              <Cropper image={src} crop={crop} zoom={zoom} aspect={4 / 5} onCropChange={setCrop} onZoomChange={setZoom} onCropComplete={onCropComplete} />
            </div>
            <div className="space-y-4 p-5">
              <label className="flex items-center gap-3 text-sm">
                {t("photo.zoom")}
                <input type="range" min={1} max={3} step={0.01} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="flex-1 accent-burgundy" />
              </label>
              <label className="flex items-start gap-3 text-sm">
                <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 h-4 w-4 accent-burgundy" />
                {t("photo.consent")}
              </label>
              {error ? (
                <p role="alert" className="text-sm text-danger">
                  {t(`photo.${error}`)}
                </p>
              ) : null}
              <div className="flex justify-end gap-2">
                <Button type="button" variant="ghost" size="sm" onClick={close} disabled={progress !== null}>
                  {t("photo.cancel")}
                </Button>
                <Button type="button" size="sm" onClick={upload} disabled={progress !== null}>
                  {progress !== null ? t("photo.uploading", { percent: progress }) : t("photo.use")}
                </Button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
