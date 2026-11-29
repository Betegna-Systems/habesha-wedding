import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import { formatTime, formatWeddingDate, localToInstant } from "@/lib/dates";
import { getMessages, type Locale } from "@/lib/i18n";
import { readMedia } from "@/modules/media/service";
import type { WeddingConfig } from "@/modules/template/config";
import type { Actor } from "@/modules/wedding/service";
import { accents } from "@/templates/shared";

export const OG_SIZE = { width: 1200, height: 630 };
// Satori falls back across a font-family list glyph by glyph: Latin first, then Ethiopic.
export const DISPLAY = "DisplayLatin, DisplayEthiopic";
export const SANS = "SansLatin, SansEthiopic";

const FONT_DIR = path.join(process.cwd(), "assets", "fonts");
let fontsPromise: Promise<Array<{ name: string; data: Buffer; weight: 400 | 600; style: "normal" }>> | undefined;

/** Satori needs WOFF/TTF (not WOFF2). Latin glyphs come from Playfair/Noto Sans, Ethiopic from Noto. */
export function fonts() {
  fontsPromise ??= Promise.all(
    [
      ["DisplayLatin", "playfair-display-latin-400-normal.woff", 400],
      ["DisplayLatin", "playfair-display-latin-600-normal.woff", 600],
      ["DisplayEthiopic", "noto-serif-ethiopic-ethiopic-400-normal.woff", 400],
      ["DisplayEthiopic", "noto-serif-ethiopic-ethiopic-600-normal.woff", 600],
      ["SansLatin", "noto-sans-ethiopic-latin-400-normal.woff", 400],
      ["SansLatin", "noto-sans-ethiopic-latin-600-normal.woff", 600],
      ["SansEthiopic", "noto-sans-ethiopic-ethiopic-400-normal.woff", 400],
    ].map(async ([name, file, weight]) => ({
      name: name as string,
      data: await readFile(path.join(FONT_DIR, file as string)),
      weight: weight as 400 | 600,
      style: "normal" as const,
    })),
  );
  return fontsPromise;
}

export async function photoDataUrl(photoId: string, viewer: Actor | null = null): Promise<string | null> {
  if (!photoId) return null;
  const media = await readMedia(photoId, 600, viewer); // public images, or a member's own drafts
  if (!media) return null;
  const jpeg = await sharp(media.data).jpeg({ quality: 85 }).toBuffer();
  return `data:image/jpeg;base64,${jpeg.toString("base64")}`;
}

/** 1200×630 link preview for a wedding: names, both calendars, time, optional photo. */
export async function renderWeddingPreview(config: WeddingConfig, locale: Locale, guestName?: string) {
  const t = getMessages(locale);
  const instant = localToInstant(config.date, config.time);
  const dates = formatWeddingDate(instant, locale, config.calendar);
  const time = formatTime(instant, locale);
  const accent = accents[config.accent];
  const photo = await photoDataUrl(config.photoId);
  const eyebrow = guestName ? t.invite.dear.replace("{name}", guestName) : config.headline || t.wedding.weddingOf;

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#FAF7F2", fontFamily: SANS, color: "#282522" }}>
        {/* woven band, top and bottom */}
        <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 18, background: accent.decor, display: "flex" }} />
        <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: 18, background: accent.decor, display: "flex" }} />
        <div style={{ display: "flex", flex: 1, alignItems: "center", justifyContent: "center", gap: 64, padding: "60px 80px" }}>
          {photo ? (
            <div style={{ display: "flex", padding: 8, border: `2px solid ${accent.decor}`, borderRadius: "200px 200px 8px 8px" }}>
              {/* eslint-disable-next-line @next/next/no-img-element -- rendered by Satori, not the browser */}
              <img src={photo} width={320} height={400} style={{ objectFit: "cover", borderRadius: "192px 192px 4px 4px" }} alt="" />
            </div>
          ) : null}
          <div style={{ display: "flex", flexDirection: "column", alignItems: photo ? "flex-start" : "center", maxWidth: photo ? 640 : 1000 }}>
            <div style={{ fontSize: 26, letterSpacing: guestName || locale === "am" ? 0 : 6, textTransform: guestName ? "none" : "uppercase", color: accent.ink }}>{eyebrow}</div>
            <div style={{ display: "flex", flexDirection: "column", alignItems: photo ? "flex-start" : "center", fontFamily: DISPLAY, marginTop: 22 }}>
              <div style={{ fontSize: 92, lineHeight: 1.05 }}>{config.brideName}</div>
              <div style={{ fontSize: 46, color: accent.ink, margin: "4px 0" }}>{t.wedding.and}</div>
              <div style={{ fontSize: 92, lineHeight: 1.05 }}>{config.groomName}</div>
            </div>
            <div style={{ width: 160, height: 2, background: accent.decor, margin: "30px 0 22px" }} />
            <div style={{ fontFamily: DISPLAY, fontSize: 34 }}>{dates[0]}</div>
            {dates[1] ? <div style={{ fontSize: 24, color: "#5E5A55", marginTop: 6 }}>{dates[1]}</div> : null}
            <div style={{ fontSize: 24, color: "#5E5A55", marginTop: 6 }}>
              {[time, config.ceremonyVenue].filter(Boolean).join(" · ")}
            </div>
          </div>
        </div>
      </div>
    ),
    { ...OG_SIZE, fonts: await fonts(), headers: { "Cache-Control": "public, max-age=3600" } },
  );
}
