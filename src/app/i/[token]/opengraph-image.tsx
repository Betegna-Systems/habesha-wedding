import { isLocale } from "@/lib/i18n";
import { previewInvitation } from "@/modules/guest/service";
import { OG_SIZE, renderWeddingPreview } from "@/modules/og/render";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "Wedding invitation";

/** Telegram fetches this when a personal link is shared; it greets the guest by name. */
export default async function Image({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const inv = await previewInvitation(token);
  if (!inv) return new Response("Not found", { status: 404 });
  return renderWeddingPreview(inv.config, isLocale(inv.defaultLocale) ? inv.defaultLocale : "en", inv.guestName);
}
