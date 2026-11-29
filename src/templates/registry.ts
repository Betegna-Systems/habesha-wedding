/** Pure data about templates; safe to import from server modules. Components live in ./index.tsx. */
export const templateKeys = ["habesha-gold", "modern-minimal"] as const;
export type TemplateKey = (typeof templateKeys)[number];

export const isTemplateKey = (v: unknown): v is TemplateKey =>
  typeof v === "string" && (templateKeys as readonly string[]).includes(v);

export const templateMeta: Record<TemplateKey, { name: { en: string; am: string }; category: string; tier: "free" | "premium" }> = {
  "habesha-gold": { name: { en: "Habesha Gold", am: "ሐበሻ ወርቅ" }, category: "Traditional Habesha", tier: "free" },
  "modern-minimal": { name: { en: "Modern Minimal", am: "ዘመናዊ ቀላል" }, category: "Modern", tier: "free" },
};
