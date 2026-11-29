import { isSameOrigin } from "@/lib/same-origin";
import { rateLimit } from "@/lib/rate-limit";
import { clientIp } from "@/lib/request";
import { ConsentRequiredError, submitMessage } from "@/modules/message/service";
import { InvalidImageError, MAX_UPLOAD_BYTES } from "@/modules/media/process";
import { WeddingNotFoundError } from "@/modules/wedding/service";

/**
 * A guest sends a card or wish. No account needed. multipart/form-data:
 * kind, senderName, body, cardTemplateKey, visibility, locale, invite?, file?, consent?
 * "website" is a honeypot: real people never see or fill it.
 */
export async function POST(request: Request, { params }: RouteContext<"/api/v1/public/weddings/[slug]/messages">) {
  if (!isSameOrigin(request)) return Response.json({ error: "forbidden" }, { status: 403 });
  const { slug } = await params;
  const ip = await clientIp();
  if (!(await rateLimit(`msg:${slug}:${ip}`, 10, 3600)) || !(await rateLimit(`msg-wedding:${slug}`, 500, 3600))) {
    return Response.json({ error: "rateLimited" }, { status: 429 });
  }
  if (Number(request.headers.get("content-length") ?? 0) > MAX_UPLOAD_BYTES + 64 * 1024) return Response.json({ error: "tooLarge" }, { status: 413 });

  try {
    const form = await request.formData();
    if (String(form.get("website") ?? "")) return Response.json({ ok: true }); // bot: pretend success, store nothing
    const file = form.get("file");
    const photo = file instanceof File && file.size > 0 ? Buffer.from(await file.arrayBuffer()) : null;
    const res = await submitMessage(
      slug,
      {
        kind: form.get("kind") === "wish" ? "wish" : "card",
        senderName: String(form.get("senderName") ?? ""),
        body: String(form.get("body") ?? ""),
        cardTemplateKey: String(form.get("cardTemplateKey") ?? ""),
        visibility: form.get("visibility") === "private" ? "private" : "public",
        locale: String(form.get("locale") ?? "en"),
      },
      { photo, photoConsent: form.get("consent") === "true", inviteToken: String(form.get("invite") ?? "") || undefined },
    );
    return Response.json({ ok: true, id: res.id });
  } catch (e) {
    if (e instanceof WeddingNotFoundError) return Response.json({ error: "notFound" }, { status: 404 });
    if (e instanceof ConsentRequiredError) return Response.json({ error: "consent" }, { status: 400 });
    if (e instanceof InvalidImageError) return Response.json({ error: "invalidImage" }, { status: 400 });
    if ((e as { name?: string }).name === "ZodError") return Response.json({ error: "invalid" }, { status: 400 });
    console.error(e);
    return Response.json({ error: "generic" }, { status: 500 });
  }
}
