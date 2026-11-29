"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { useI18n } from "@/lib/i18n/client";
import { buttonClass } from "@/components/ui/button";

export type GalleryItem = { key: string; name: string; category: string; tier: "free" | "premium"; preview: ReactNode };

/** Category filter over server-rendered template previews. */
export function TemplateGallery({ items }: { items: GalleryItem[] }) {
  const { locale, t } = useI18n();
  const categories = Array.from(new Set(items.map((i) => i.category)));
  const [cat, setCat] = useState<string | null>(null);
  const shown = cat ? items.filter((i) => i.category === cat) : items;
  return (
    <>
      <div role="group" aria-label="Categories" className="flex flex-wrap gap-2">
        {[null, ...categories].map((c) => (
          <button
            key={c ?? "all"}
            type="button"
            aria-pressed={cat === c}
            onClick={() => setCat(c)}
            className={`rounded-full px-4 py-1.5 text-sm ${cat === c ? "bg-ink text-white" : "border border-ink/15 bg-white text-ink/80 hover:border-ink/30"}`}
          >
            {c ?? t("gallery.all")}
          </button>
        ))}
      </div>
      <ul className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((i) => (
          <li key={i.key} className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-white shadow-sm">
            <div className="flex justify-center bg-beige/60 px-6 pt-6">
              <div className="overflow-hidden rounded-t-2xl border border-b-0 border-ink/10">{i.preview}</div>
            </div>
            <div className="space-y-3 border-t border-line p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-display text-xl">{i.name}</p>
                  <p className="text-sm text-muted">{i.category}</p>
                </div>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${i.tier === "free" ? "bg-success/10 text-success" : "bg-gold/20 text-gold-ink"}`}>
                  {i.tier === "free" ? t("gallery.free") : t("gallery.premium")}
                </span>
              </div>
              <div className="flex gap-2">
                <Link href={`/${locale}/demo?template=${i.key}`} className={buttonClass("secondary", "sm")}>
                  {t("gallery.preview")}
                </Link>
                <Link href={`/${locale}/register?template=${i.key}`} className={buttonClass("primary", "sm")}>
                  {t("landing.useTemplate")}
                </Link>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
