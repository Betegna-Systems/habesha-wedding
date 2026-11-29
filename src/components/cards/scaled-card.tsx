import { CARD_H, CARD_W, CardArt, browserCardFonts, type CardProps } from "@/cards";

/** Draws a 1080×1350 card at any width by scaling, so preview and download match exactly. */
export function ScaledCard({ width, label, ...card }: Omit<CardProps, "fonts"> & { width: number; label?: string }) {
  const scale = width / CARD_W;
  return (
    <div role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} className="overflow-hidden" style={{ width, height: CARD_H * scale }}>
      <div lang={card.locale} style={{ width: CARD_W, height: CARD_H, transform: `scale(${scale})`, transformOrigin: "top left" }}>
        <CardArt {...card} fonts={browserCardFonts} />
      </div>
    </div>
  );
}
