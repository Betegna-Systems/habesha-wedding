/**
 * Congratulation card designs. Written in the subset of HTML/CSS that Satori understands
 * (flexbox, inline styles, <img>), so the SAME component draws the live preview in the
 * browser and the downloadable PNG on the server. Canvas: 1080×1350 (4:5).
 */
export const cardTemplateKeys = ["elegant", "habesha", "floral", "gold"] as const;
export type CardTemplateKey = (typeof cardTemplateKeys)[number];
export const isCardTemplateKey = (v: unknown): v is CardTemplateKey =>
  typeof v === "string" && (cardTemplateKeys as readonly string[]).includes(v);

export const CARD_W = 1080;
export const CARD_H = 1350;

export type CardFonts = { display: string; sans: string };
export const browserCardFonts: CardFonts = {
  display: '"Playfair Display", "Noto Serif Ethiopic", Georgia, serif',
  sans: '"Inter Variable", "Noto Sans Ethiopic", system-ui, sans-serif',
};

export type CardProps = {
  template: CardTemplateKey;
  title: string;
  body: string;
  senderName: string;
  couple: string;
  photoSrc?: string | null;
  fonts: CardFonts;
  /** Amharic: no letter-spacing, no italics (Ethiopic has neither). */
  locale: "en" | "am";
};

const svgUrl = (svg: string) => `data:image/svg+xml;base64,${typeof btoa === "function" ? btoa(unescape(encodeURIComponent(svg))) : Buffer.from(svg).toString("base64")}`;

const tibeb = svgUrl(
  `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="64"><defs><pattern id="p" width="64" height="64" patternUnits="userSpaceOnUse"><rect width="64" height="64" fill="#F3EBDD"/><path d="M32 6 L58 32 L32 58 L6 32 Z" fill="none" stroke="#C6A46A" stroke-width="3"/><path d="M32 20 L44 32 L32 44 L20 32 Z" fill="#641C35"/><path d="M32 26v12M26 32h12" stroke="#F3EBDD" stroke-width="2.5"/></pattern></defs><rect width="1080" height="64" fill="url(#p)"/><rect width="1080" height="4" fill="#641C35"/><rect y="60" width="1080" height="4" fill="#641C35"/></svg>`,
);
const sprig = svgUrl(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 160" width="440" height="320" fill="none" stroke="#B98A86" stroke-width="1.6" stroke-linecap="round"><path d="M8 20c40 10 70 30 92 58s52 52 108 62"/><path d="M46 34c-4-14 4-24 16-26-2 12-6 22-16 26z"/><path d="M70 52c10-12 22-14 32-8-10 8-20 10-32 8z"/><path d="M92 74c-8-14-4-26 6-32 2 12 0 24-6 32z"/><path d="M118 98c12-8 24-6 32 2-12 4-22 4-32-2z"/><path d="M142 116c-4-14 2-24 14-28 0 12-4 22-14 28z"/><circle cx="36" cy="52" r="4"/><circle cx="168" cy="132" r="3.5"/></svg>`,
);
const sprigFlipped = svgUrl(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 160" width="440" height="320" fill="none" stroke="#B98A86" stroke-width="1.6" stroke-linecap="round"><g transform="translate(220 0) scale(-1 1)"><path d="M8 20c40 10 70 30 92 58s52 52 108 62"/><path d="M46 34c-4-14 4-24 16-26-2 12-6 22-16 26z"/><path d="M70 52c10-12 22-14 32-8-10 8-20 10-32 8z"/><path d="M92 74c-8-14-4-26 6-32 2 12 0 24-6 32z"/><path d="M118 98c12-8 24-6 32 2-12 4-22 4-32-2z"/><circle cx="36" cy="52" r="4"/></g></svg>`,
);

const themes: Record<CardTemplateKey, { bg: string; ink: string; accent: string; muted: string; frame?: string }> = {
  elegant: { bg: "#FAF7F2", ink: "#282522", accent: "#7A5C25", muted: "#6B6762", frame: "#C6A46A" },
  habesha: { bg: "#FFFDF9", ink: "#282522", accent: "#641C35", muted: "#6B6762" },
  floral: { bg: "#FBF4F2", ink: "#3A2E2C", accent: "#8C4F5A", muted: "#7A6A67" },
  gold: { bg: "#1F1C1A", ink: "#F6EBD9", accent: "#D4B57A", muted: "#BFB3A2", frame: "#D4B57A" },
};

/** Long messages get smaller type so every card fits its canvas. */
function bodySize(body: string) {
  const n = body.length;
  return n < 120 ? 50 : n < 260 ? 42 : n < 420 ? 35 : 30;
}

export function CardArt({ template, title, body, senderName, couple, photoSrc, fonts, locale }: CardProps) {
  const th = themes[template];
  const am = locale === "am";
  return (
    <div
      style={{
        width: CARD_W,
        height: CARD_H,
        display: "flex",
        flexDirection: "column",
        position: "relative",
        background: th.bg,
        color: th.ink,
        fontFamily: fonts.sans,
        overflow: "hidden",
      }}
    >
      {template === "habesha" ? (
        // eslint-disable-next-line @next/next/no-img-element -- shared with Satori
        <img src={tibeb} width={CARD_W} height={64} alt="" style={{ position: "absolute", top: 0, left: 0 }} />
      ) : null}
      {template === "habesha" ? (
        // eslint-disable-next-line @next/next/no-img-element -- shared with Satori
        <img src={tibeb} width={CARD_W} height={64} alt="" style={{ position: "absolute", bottom: 0, left: 0 }} />
      ) : null}
      {template === "floral" ? (
        // eslint-disable-next-line @next/next/no-img-element -- shared with Satori
        <img src={sprig} width={440} height={320} alt="" style={{ position: "absolute", top: -20, left: -30 }} />
      ) : null}
      {template === "floral" ? (
        // eslint-disable-next-line @next/next/no-img-element -- shared with Satori
        <img src={sprigFlipped} width={440} height={320} alt="" style={{ position: "absolute", bottom: -40, right: -30, transform: "rotate(180deg)" }} />
      ) : null}

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          flex: 1,
          margin: template === "habesha" ? "110px 80px" : 64,
          padding: "50px 70px",
          border: th.frame ? `3px solid ${th.frame}` : "none",
          textAlign: "center",
        }}
      >
        <div style={{ display: "flex", fontSize: 24, letterSpacing: am ? 0 : 8, textTransform: "uppercase", color: th.muted }}>{couple}</div>
        <div style={{ display: "flex", fontFamily: fonts.display, fontSize: am ? 76 : 88, lineHeight: 1.1, marginTop: 26, color: th.accent, fontStyle: template === "floral" && !am ? "italic" : "normal" }}>
          {title}
        </div>
        <div style={{ display: "flex", width: 140, height: 3, background: th.frame ?? th.accent, margin: "34px 0" }} />
        {photoSrc ? (
          // eslint-disable-next-line @next/next/no-img-element -- shared with Satori
          <img
            src={photoSrc}
            width={300}
            height={300}
            alt=""
            style={{ objectFit: "cover", borderRadius: 150, border: `6px solid ${th.frame ?? th.accent}`, marginBottom: 34 }}
          />
        ) : null}
        <div
          style={{
            display: "flex",
            fontFamily: fonts.display,
            fontSize: bodySize(body) - (photoSrc ? 6 : 0),
            lineHeight: am ? 1.6 : 1.4,
            fontStyle: am ? "normal" : "italic",
            whiteSpace: "pre-wrap",
            maxWidth: 820,
            justifyContent: "center",
          }}
        >
          {body}
        </div>
        <div style={{ display: "flex", marginTop: 40, fontSize: 34, fontWeight: 600, color: th.accent }}>— {senderName}</div>
      </div>
    </div>
  );
}
