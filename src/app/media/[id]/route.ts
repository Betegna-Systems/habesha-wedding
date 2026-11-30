import { cookies } from "next/headers";
import { getSessionUser } from "@/modules/identity/service";
import { SESSION_COOKIE } from "@/modules/identity/session";
import { readMedia } from "@/modules/media/service";
import { readVendorPhoto } from "@/modules/vendor/service";

/** Serves a processed image (wedding media or vendor portfolio): GET /media/<id>?w=600|1200 */
export async function GET(request: Request, { params }: RouteContext<"/media/[id]">) {
  const { id } = await params;
  const w = Number(new URL(request.url).searchParams.get("w") ?? 1200);
  const viewer = await getSessionUser((await cookies()).get(SESSION_COOKIE)?.value);
  const media = (await readMedia(id, w, viewer)) ?? (await readVendorPhoto(id, w, viewer));
  if (!media) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(media.data), {
    headers: {
      "Content-Type": "image/webp",
      // Asset ids are never reused, so published images can be cached forever.
      "Cache-Control": media.isPublic ? "public, max-age=31536000, immutable" : "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
