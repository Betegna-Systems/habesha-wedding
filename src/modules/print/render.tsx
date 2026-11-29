import "server-only";
import { ImageResponse } from "next/og";
import QRCode from "qrcode";
import { PDFDocument } from "pdf-lib";
import { formatTime, formatWeddingDate, localToInstant } from "@/lib/dates";
import { getMessages, type Locale } from "@/lib/i18n";
import type { WeddingConfig } from "@/modules/template/config";
import type { Actor } from "@/modules/wedding/service";
import { accents } from "@/templates/shared";
import { DISPLAY, SANS, fonts, photoDataUrl } from "@/modules/og/render";

type CardInput = {
  config: WeddingConfig;
  locale: Locale;
  /** Link the QR code opens: the wedding page, or a guest's personal link. */
  url: string;
  guestName?: string;
  viewer: Actor;
};

/** A tibeb-style band as an SVG data URL (Satori draws <img> SVGs via resvg). */
function band(width: number, decor: string, ink: string, soft: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="56"><defs><pattern id="p" width="56" height="56" patternUnits="userSpaceOnUse"><rect width="56" height="56" fill="${soft}"/><path d="M28 6 L50 28 L28 50 L6 28 Z" fill="none" stroke="${decor}" stroke-width="2.8"/><path d="M28 18 L38 28 L28 38 L18 28 Z" fill="${ink}"/><circle cx="0" cy="28" r="2.6" fill="${ink}"/><circle cx="56" cy="28" r="2.6" fill="${ink}"/></pattern></defs><rect width="${width}" height="56" fill="url(#p)"/><rect width="${width}" height="3" fill="${ink}"/><rect y="53" width="${width}" height="3" fill="${ink}"/></svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}

/**
 * The invitation as one picture. Used at A5 / 300 dpi for print (1748×2480) and at
 * 1080×1350 for sharing on social apps. Same layout, scaled by `u` (unit).
 */
async function renderCard({ config, locale, url, guestName, viewer }: CardInput, width: number, height: number, withQr: boolean) {
  const t = getMessages(locale);
  const u = width / 1080;
  const instant = localToInstant(config.date, config.time);
  const dates = formatWeddingDate(instant, locale, config.calendar);
  const time = formatTime(instant, locale);
  const a = accents[config.accent];
  const photo = await photoDataUrl(config.photoId, viewer);
  const qr = withQr ? await QRCode.toDataURL(url, { margin: 1, width: Math.round(260 * u), color: { dark: "#282522", light: "#FFFFFF" } }) : null;

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "#FAF7F2", color: "#282522", fontFamily: SANS }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- drawn by Satori */}
        <img src={band(width, a.decor, a.ink, a.soft)} width={width} height={56 * u} alt="" />
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            margin: 40 * u,
            border: `${2 * u}px solid ${a.decor}`,
            padding: `${40 * u}px ${60 * u}px`,
            textAlign: "center",
          }}
        >
          <div style={{ fontSize: 26 * u, letterSpacing: guestName || locale === "am" ? 0 : 6 * u, color: a.ink, textTransform: guestName ? "none" : "uppercase" }}>
            {guestName ? t.invite.dear.replace("{name}", guestName) : config.headline || t.wedding.weddingOf}
          </div>
          {photo ? (
            <div style={{ display: "flex", marginTop: 34 * u, padding: 8 * u, border: `${2 * u}px solid ${a.decor}`, borderRadius: `${180 * u}px ${180 * u}px ${6 * u}px ${6 * u}px` }}>
              {/* eslint-disable-next-line @next/next/no-img-element -- drawn by Satori */}
              <img src={photo} width={300 * u} height={375 * u} style={{ objectFit: "cover", borderRadius: `${172 * u}px ${172 * u}px ${3 * u}px ${3 * u}px` }} alt="" />
            </div>
          ) : null}
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", fontFamily: DISPLAY, marginTop: 30 * u }}>
            <div style={{ fontSize: 96 * u, lineHeight: 1.05 }}>{config.brideName}</div>
            <div style={{ fontSize: 46 * u, color: a.ink, margin: `${6 * u}px 0` }}>{t.wedding.and}</div>
            <div style={{ fontSize: 96 * u, lineHeight: 1.05 }}>{config.groomName}</div>
          </div>
          <div style={{ width: 180 * u, height: 2 * u, background: a.decor, margin: `${30 * u}px 0 ${24 * u}px` }} />
          <div style={{ fontFamily: DISPLAY, fontSize: 36 * u }}>{dates[0]}</div>
          {dates[1] ? <div style={{ fontSize: 24 * u, color: "#5E5A55", marginTop: 6 * u }}>{dates[1]}</div> : null}
          <div style={{ fontSize: 26 * u, marginTop: 10 * u }}>{time}</div>
          {config.ceremonyVenue ? (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", marginTop: 22 * u }}>
              <div style={{ fontSize: 20 * u, letterSpacing: locale === "am" ? 0 : 4 * u, textTransform: "uppercase", color: a.ink }}>{t.wedding.ceremony}</div>
              <div style={{ fontFamily: DISPLAY, fontSize: 32 * u, marginTop: 4 * u }}>{config.ceremonyVenue}</div>
              {config.ceremonyAddress ? <div style={{ fontSize: 22 * u, color: "#5E5A55" }}>{config.ceremonyAddress}</div> : null}
            </div>
          ) : null}
          {config.receptionVenue ? (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", marginTop: 18 * u }}>
              <div style={{ fontSize: 20 * u, letterSpacing: locale === "am" ? 0 : 4 * u, textTransform: "uppercase", color: a.ink }}>{t.wedding.reception}</div>
              <div style={{ fontFamily: DISPLAY, fontSize: 32 * u, marginTop: 4 * u }}>{config.receptionVenue}</div>
            </div>
          ) : null}
          {qr ? (
            <div style={{ display: "flex", alignItems: "center", gap: 20 * u, marginTop: 34 * u }}>
              {/* eslint-disable-next-line @next/next/no-img-element -- drawn by Satori */}
              <img src={qr} width={150 * u} height={150 * u} alt="" />
              <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", textAlign: "left", maxWidth: 420 * u }}>
                <div style={{ fontSize: 22 * u, fontWeight: 600 }}>{t.print.scanTitle}</div>
                <div style={{ fontSize: 18 * u, color: "#5E5A55", marginTop: 4 * u }}>{t.print.scanBody}</div>
              </div>
            </div>
          ) : null}
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element -- drawn by Satori */}
        <img src={band(width, a.decor, a.ink, a.soft)} width={width} height={56 * u} alt="" />
      </div>
    ),
    { width, height, fonts: await fonts() },
  );
}

/** A5 portrait (148×210 mm) PDF, one invitation per page, picture at 300 dpi. */
export async function renderPrintPdf(cards: CardInput[]): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const A5 = { w: (148 / 25.4) * 72, h: (210 / 25.4) * 72 }; // points
  for (const card of cards) {
    const png = new Uint8Array(await (await renderCard(card, 1748, 2480, true)).arrayBuffer());
    const image = await pdf.embedPng(png);
    const page = pdf.addPage([A5.w, A5.h]);
    page.drawImage(image, { x: 0, y: 0, width: A5.w, height: A5.h });
  }
  pdf.setTitle(cards[0] ? `${cards[0].config.brideName} & ${cards[0].config.groomName}` : "Invitation");
  return pdf.save();
}

/** 1080×1350 (4:5) image for Telegram, WhatsApp status and Instagram. No QR: links are tappable there. */
export async function renderShareImage(card: CardInput) {
  return renderCard(card, 1080, 1350, false);
}
