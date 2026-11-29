import "server-only";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import { PDFDocument } from "pdf-lib";
import { CARD_H, CARD_W, CardArt, isCardTemplateKey } from "@/cards";
import { getMessages, isLocale } from "@/lib/i18n";
import { DISPLAY, SANS, fonts } from "@/modules/og/render";
import { readMedia } from "@/modules/media/service";
import type { Actor } from "@/modules/wedding/service";

type Msg = {
  kind: "card" | "wish";
  senderName: string;
  body: string;
  cardTemplateKey: string | null;
  locale: string;
  photoAssetId: string | null;
};

async function photo(assetId: string | null, viewer: Actor) {
  if (!assetId) return null;
  const m = await readMedia(assetId, 600, viewer);
  if (!m) return null;
  return `data:image/jpeg;base64,${(await sharp(m.data).jpeg({ quality: 85 }).toBuffer()).toString("base64")}`;
}

/** A guest's card (or a wish, drawn on the Elegant card) as a 1080×1350 PNG. */
export async function renderCardPng(msg: Msg, couple: string, viewer: Actor) {
  const locale = isLocale(msg.locale) ? msg.locale : "en";
  return new ImageResponse(
    (
      <CardArt
        template={msg.kind === "card" && isCardTemplateKey(msg.cardTemplateKey) ? msg.cardTemplateKey : "elegant"}
        title={getMessages(locale).cards.defaultTitle}
        body={msg.body}
        senderName={msg.senderName}
        couple={couple}
        photoSrc={await photo(msg.photoAssetId, viewer)}
        fonts={{ display: DISPLAY, sans: SANS }}
        locale={locale}
      />
    ),
    { width: CARD_W, height: CARD_H, fonts: await fonts() },
  );
}

/** Keepsake: every approved card and wish, one per page (4:5 pages, 180×225 mm). */
export async function renderKeepsakePdf(msgs: Msg[], couple: string, viewer: Actor) {
  const pdf = await PDFDocument.create();
  const page = { w: (180 / 25.4) * 72, h: (225 / 25.4) * 72 };
  for (const m of msgs) {
    const png = new Uint8Array(await (await renderCardPng(m, couple, viewer)).arrayBuffer());
    const img = await pdf.embedPng(png);
    pdf.addPage([page.w, page.h]).drawImage(img, { x: 0, y: 0, width: page.w, height: page.h });
  }
  pdf.setTitle(couple);
  return pdf.save();
}
