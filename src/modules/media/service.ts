import "server-only";
import { createHash } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { newId } from "@/lib/crypto";
import { storage } from "@/lib/storage";
import { assertWeddingAccess, type Actor } from "@/modules/wedding/service";
import { weddingConfigSchema } from "@/modules/template/config";
import { PHOTO_WIDTHS, processPhoto, type Crop } from "./process";
import { isCardPhotoPublic } from "@/modules/message/service";

export class ConsentRequiredError extends Error {}

const variantKey = (prefix: string, w: number) => `${prefix}-${w}.webp`;

async function deleteAssets(rows: Array<{ id: string; storageKey: string; widths: number[] }>) {
  if (rows.length === 0) return;
  await storage().deleteMany(rows.flatMap((r) => r.widths.map((w) => variantKey(r.storageKey, w))));
  for (const r of rows) await db.delete(schema.mediaAssets).where(eq(schema.mediaAssets.id, r.id));
}

/**
 * Stores a new couple photo and points the wedding at it, replacing (and deleting) any
 * previous one. The caller must have confirmed they have the right to use the photo.
 */
export async function setCouplePhoto(actor: Actor, weddingId: string, file: Buffer, crop: Crop | null, consent: boolean) {
  await assertWeddingAccess(actor, weddingId, "editor");
  if (!consent) throw new ConsentRequiredError();

  const processed = await processPhoto(file, crop);
  const id = newId();
  const prefix = `weddings/${weddingId}/${id}`;
  await Promise.all(processed.variants.map((v) => storage().put(variantKey(prefix, v.width), v.data, "image/webp")));

  const previous = await db
    .select({ id: schema.mediaAssets.id, storageKey: schema.mediaAssets.storageKey, widths: schema.mediaAssets.widths })
    .from(schema.mediaAssets)
    .where(and(eq(schema.mediaAssets.weddingId, weddingId), eq(schema.mediaAssets.kind, "couple_photo")));

  await db.transaction(async (tx) => {
    await tx.insert(schema.mediaAssets).values({
      id,
      weddingId,
      kind: "couple_photo",
      storageKey: prefix,
      widths: [...PHOTO_WIDTHS],
      width: processed.width,
      height: processed.height,
      bytes: processed.variants.reduce((s, v) => s + v.data.byteLength, 0),
      sha256: createHash("sha256").update(file).digest("hex"),
      uploadedBy: actor.id,
      consentAt: new Date(),
    });
    const [w] = await tx.select({ config: schema.weddings.config }).from(schema.weddings).where(eq(schema.weddings.id, weddingId)).for("update");
    const config = weddingConfigSchema.parse(w.config);
    await tx.update(schema.weddings).set({ config: { ...config, photoId: id }, updatedAt: new Date() }).where(eq(schema.weddings.id, weddingId));
  });
  await deleteAssets(previous);
  return { id, width: processed.width, height: processed.height };
}

export async function removeCouplePhoto(actor: Actor, weddingId: string) {
  await assertWeddingAccess(actor, weddingId, "editor");
  const rows = await db
    .select({ id: schema.mediaAssets.id, storageKey: schema.mediaAssets.storageKey, widths: schema.mediaAssets.widths })
    .from(schema.mediaAssets)
    .where(and(eq(schema.mediaAssets.weddingId, weddingId), eq(schema.mediaAssets.kind, "couple_photo")));
  await db.transaction(async (tx) => {
    const [w] = await tx.select({ config: schema.weddings.config }).from(schema.weddings).where(eq(schema.weddings.id, weddingId)).for("update");
    const config = weddingConfigSchema.parse(w.config);
    await tx.update(schema.weddings).set({ config: { ...config, photoId: "" }, updatedAt: new Date() }).where(eq(schema.weddings.id, weddingId));
  });
  await deleteAssets(rows);
}

/**
 * Reads an image for display. Allowed when the wedding is published (anyone with the page
 * can see it) or when the viewer is a member (drafts in the editor). Returns null otherwise,
 * so private and missing images look the same.
 */
export async function readMedia(assetId: string, width: number, viewer: Actor | null) {
  if (!z.uuid().safeParse(assetId).success) return null;
  const [row] = await db
    .select({
      weddingId: schema.mediaAssets.weddingId,
      storageKey: schema.mediaAssets.storageKey,
      widths: schema.mediaAssets.widths,
      kind: schema.mediaAssets.kind,
      status: schema.weddings.status,
    })
    .from(schema.mediaAssets)
    .innerJoin(schema.weddings, eq(schema.weddings.id, schema.mediaAssets.weddingId))
    .where(eq(schema.mediaAssets.id, assetId))
    .limit(1);
  if (!row) return null;
  // Couple photos are public with the published page; guests' card photos only once the
  // couple has approved that card as public.
  const isPublic = row.kind === "card_photo" ? await isCardPhotoPublic(assetId) : row.status === "published";
  if (!isPublic) {
    if (!viewer) return null;
    try {
      await assertWeddingAccess(viewer, row.weddingId, "viewer");
    } catch {
      return null;
    }
  }
  const w = row.widths.includes(width) ? width : Math.max(...row.widths);
  const data = await storage().get(variantKey(row.storageKey, w));
  return data ? { data, isPublic } : null;
}
