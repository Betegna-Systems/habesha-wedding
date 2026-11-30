import { cookies } from "next/headers";
import { isSameOrigin } from "@/lib/same-origin";
import { rateLimit } from "@/lib/rate-limit";
import { getSessionUser } from "@/modules/identity/service";
import { SESSION_COOKIE } from "@/modules/identity/session";
import { InvalidImageError, MAX_UPLOAD_BYTES } from "@/modules/media/process";
import { ConsentRequiredError, PhotoLimitError, VendorNotFoundError, addVendorPhoto } from "@/modules/vendor/service";

/** Add a portfolio photo to the signed-in user's vendor listing. multipart/form-data: file, consent ("true"). */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return Response.json({ error: "forbidden" }, { status: 403 });
  const user = await getSessionUser((await cookies()).get(SESSION_COOKIE)?.value);
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
  if (!(await rateLimit(`vendor-photo:${user.id}`, 60, 3600))) return Response.json({ error: "rateLimited" }, { status: 429 });

  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > MAX_UPLOAD_BYTES + 64 * 1024) return Response.json({ error: "tooLarge" }, { status: 413 });
  try {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File) || file.size > MAX_UPLOAD_BYTES) return Response.json({ error: "tooLarge" }, { status: 413 });
    const result = await addVendorPhoto(user, Buffer.from(await file.arrayBuffer()), form.get("consent") === "true");
    return Response.json(result);
  } catch (e) {
    if (e instanceof VendorNotFoundError) return Response.json({ error: "notFound" }, { status: 404 });
    if (e instanceof ConsentRequiredError) return Response.json({ error: "consent" }, { status: 400 });
    if (e instanceof PhotoLimitError) return Response.json({ error: "limit" }, { status: 400 });
    if (e instanceof InvalidImageError) return Response.json({ error: "invalidImage" }, { status: 400 });
    console.error(e);
    return Response.json({ error: "generic" }, { status: 500 });
  }
}
