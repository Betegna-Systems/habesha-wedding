import { isLocale } from "@/lib/i18n";
import { getPublishedWedding } from "@/modules/wedding/service";
import { OG_SIZE, renderWeddingPreview } from "@/modules/og/render";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "Wedding invitation";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const w = await getPublishedWedding(slug);
  if (!w) return new Response("Not found", { status: 404 });
  return renderWeddingPreview(w.config, isLocale(w.defaultLocale) ? w.defaultLocale : "en");
}
