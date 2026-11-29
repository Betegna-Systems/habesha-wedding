import { cookies } from "next/headers";
import { z } from "zod";
import { isSameOrigin } from "@/lib/same-origin";
import { rateLimit } from "@/lib/rate-limit";
import { getSessionUser } from "@/modules/identity/service";
import { SESSION_COOKIE } from "@/modules/identity/session";
import { WeddingNotFoundError } from "@/modules/wedding/service";
import { ConsentRequiredError, removeCouplePhoto, setCouplePhoto } from "@/modules/media/service";
import { InvalidImageError, MAX_UPLOAD_BYTES } from "@/modules/media/process";

const cropSchema = z.object({ x: z.number(), y: z.number(), width: z.number().positive(), height: z.number().positive() }).nullable();

async function guard(request: Request) {
  if (!isSameOrigin(request)) return { error: Response.json({ error: "forbidden" }, { status: 403 }) };
  const user = await getSessionUser((await cookies()).get(SESSION_COOKIE)?.value);
  if (!user) return { error: Response.json({ error: "unauthorized" }, { status: 401 }) };
  return { user };
}

/** Upload or replace the couple photo. multipart/form-data: file, crop (JSON), consent ("true"). */
export async function POST(request: Request, { params }: RouteContext<"/api/v1/weddings/[id]/photo">) {
  const g = await guard(request);
  if (g.error) return g.error;
  if (!(await rateLimit(`photo:${g.user.id}`, 30, 3600))) return Response.json({ error: "rateLimited" }, { status: 429 });

  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > MAX_UPLOAD_BYTES + 64 * 1024) return Response.json({ error: "tooLarge" }, { status: 413 });

  const { id } = await params;
  try {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File) || file.size > MAX_UPLOAD_BYTES) return Response.json({ error: "tooLarge" }, { status: 413 });
    const crop = cropSchema.safeParse(JSON.parse(String(form.get("crop") ?? "null")));
    if (!crop.success) return Response.json({ error: "invalid" }, { status: 400 });
    const result = await setCouplePhoto(g.user, id, Buffer.from(await file.arrayBuffer()), crop.data, form.get("consent") === "true");
    return Response.json(result);
  } catch (e) {
    if (e instanceof WeddingNotFoundError) return Response.json({ error: "notFound" }, { status: 404 });
    if (e instanceof ConsentRequiredError) return Response.json({ error: "consent" }, { status: 400 });
    if (e instanceof InvalidImageError || e instanceof SyntaxError) return Response.json({ error: "invalidImage" }, { status: 400 });
    console.error(e);
    return Response.json({ error: "generic" }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: RouteContext<"/api/v1/weddings/[id]/photo">) {
  const g = await guard(request);
  if (g.error) return g.error;
  const { id } = await params;
  try {
    await removeCouplePhoto(g.user, id);
    return Response.json({ ok: true });
  } catch (e) {
    if (e instanceof WeddingNotFoundError) return Response.json({ error: "notFound" }, { status: 404 });
    throw e;
  }
}
