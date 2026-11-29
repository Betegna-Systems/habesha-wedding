import "server-only";
import { createHash } from "node:crypto";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { newId } from "@/lib/crypto";
import { storage } from "@/lib/storage";
import { isLocale } from "@/lib/i18n";
import { isCardTemplateKey } from "@/cards";
import { guestIdForInvitation } from "@/modules/guest/service";
import { processPhoto } from "@/modules/media/process";
import { assertWeddingAccess, getPublishedWedding, WeddingNotFoundError, type Actor } from "@/modules/wedding/service";

export const messageInputSchema = z
  .object({
    kind: z.enum(["card", "wish"]),
    senderName: z.string().trim().min(1).max(80),
    body: z.string().trim().min(1).max(600),
    cardTemplateKey: z.string().optional().default(""),
    visibility: z.enum(["public", "private"]),
    locale: z.string().refine(isLocale).default("en"),
  })
  .refine((m) => m.kind === "wish" || isCardTemplateKey(m.cardTemplateKey), { path: ["cardTemplateKey"] });
export type MessageInput = z.input<typeof messageInputSchema>;

export class ConsentRequiredError extends Error {}

/**
 * A guest sends a card or wish to a published wedding. Always stored as "pending":
 * nothing appears publicly until the couple approves it. An optional photo needs consent
 * and goes through the same validation as couple photos.
 */
export async function submitMessage(
  slug: string,
  input: MessageInput,
  opts: { photo?: Buffer | null; photoConsent?: boolean; inviteToken?: string } = {},
) {
  const wedding = await getPublishedWedding(slug);
  if (!wedding) throw new WeddingNotFoundError();
  const data = messageInputSchema.parse(input);
  const guestId = opts.inviteToken ? await guestIdForInvitation(opts.inviteToken, wedding.id) : null;

  let photoAssetId: string | null = null;
  if (opts.photo && data.kind === "card") {
    if (!opts.photoConsent) throw new ConsentRequiredError();
    const processed = await processPhoto(opts.photo, null);
    photoAssetId = newId();
    const prefix = `weddings/${wedding.id}/cards/${photoAssetId}`;
    await Promise.all(processed.variants.map((v) => storage().put(`${prefix}-${v.width}.webp`, v.data, "image/webp")));
    await db.insert(schema.mediaAssets).values({
      id: photoAssetId,
      weddingId: wedding.id,
      kind: "card_photo",
      storageKey: prefix,
      widths: processed.variants.map((v) => v.width),
      width: processed.width,
      height: processed.height,
      bytes: processed.variants.reduce((s, v) => s + v.data.byteLength, 0),
      sha256: createHash("sha256").update(opts.photo).digest("hex"),
      uploadedBy: null,
      consentAt: new Date(),
    });
  }

  const id = newId();
  await db.insert(schema.messages).values({
    id,
    weddingId: wedding.id,
    kind: data.kind,
    senderName: data.senderName,
    body: data.body,
    cardTemplateKey: data.kind === "card" ? data.cardTemplateKey : null,
    locale: data.locale,
    photoAssetId,
    guestId,
    visibility: data.visibility,
  });
  return { id, weddingId: wedding.id };
}

const messageColumns = {
  id: schema.messages.id,
  weddingId: schema.messages.weddingId,
  kind: schema.messages.kind,
  senderName: schema.messages.senderName,
  body: schema.messages.body,
  cardTemplateKey: schema.messages.cardTemplateKey,
  locale: schema.messages.locale,
  photoAssetId: schema.messages.photoAssetId,
  visibility: schema.messages.visibility,
  status: schema.messages.status,
  isFavorite: schema.messages.isFavorite,
  createdAt: schema.messages.createdAt,
};

export async function listMessages(actor: Actor, weddingId: string) {
  await assertWeddingAccess(actor, weddingId, "viewer");
  const rows = await db
    .select({ ...messageColumns, openReports: sql<number>`(select count(*)::int from reports r where r.message_id = "messages"."id" and r.status = 'open')` })
    .from(schema.messages)
    .where(eq(schema.messages.weddingId, weddingId))
    .orderBy(desc(schema.messages.createdAt));
  return rows;
}

export async function pendingCounts(weddingIds: string[]): Promise<Record<string, number>> {
  if (weddingIds.length === 0) return {};
  const rows = await db
    .select({ weddingId: schema.messages.weddingId, n: sql<number>`count(*)::int` })
    .from(schema.messages)
    .where(and(inArray(schema.messages.weddingId, weddingIds), eq(schema.messages.status, "pending")))
    .groupBy(schema.messages.weddingId);
  return Object.fromEntries(rows.map((r) => [r.weddingId, r.n]));
}

async function messageForEdit(actor: Actor, messageId: string) {
  if (!z.uuid().safeParse(messageId).success) throw new WeddingNotFoundError();
  const [m] = await db.select({ weddingId: schema.messages.weddingId, photoAssetId: schema.messages.photoAssetId }).from(schema.messages).where(eq(schema.messages.id, messageId)).limit(1);
  if (!m) throw new WeddingNotFoundError();
  await assertWeddingAccess(actor, m.weddingId, "editor");
  return m;
}

export type ModerationAction = "approve" | "hide" | "favorite" | "unfavorite";

export async function moderateMessage(actor: Actor, messageId: string, action: ModerationAction) {
  await messageForEdit(actor, messageId);
  const set =
    action === "approve"
      ? { status: "approved" as const }
      : action === "hide"
        ? { status: "hidden" as const }
        : { isFavorite: action === "favorite" ? 1 : 0 };
  await db.update(schema.messages).set({ ...set, updatedAt: new Date() }).where(eq(schema.messages.id, messageId));
  if (action === "hide") {
    // Hiding settles any open reports about it.
    await db.update(schema.reports).set({ status: "resolved" }).where(and(eq(schema.reports.messageId, messageId), eq(schema.reports.status, "open")));
  }
}

/** Permanent removal (PRD: data deletion), including the guest's photo. */
export async function deleteMessage(actor: Actor, messageId: string) {
  const m = await messageForEdit(actor, messageId);
  await db.delete(schema.messages).where(eq(schema.messages.id, messageId));
  if (m.photoAssetId) {
    const [a] = await db.select({ storageKey: schema.mediaAssets.storageKey, widths: schema.mediaAssets.widths }).from(schema.mediaAssets).where(eq(schema.mediaAssets.id, m.photoAssetId));
    if (a) {
      await storage().deleteMany(a.widths.map((w) => `${a.storageKey}-${w}.webp`));
      await db.delete(schema.mediaAssets).where(eq(schema.mediaAssets.id, m.photoAssetId));
    }
  }
}

export async function getMessageForActor(actor: Actor, messageId: string) {
  if (!z.uuid().safeParse(messageId).success) throw new WeddingNotFoundError();
  const [m] = await db.select(messageColumns).from(schema.messages).where(eq(schema.messages.id, messageId)).limit(1);
  if (!m) throw new WeddingNotFoundError();
  await assertWeddingAccess(actor, m.weddingId, "viewer");
  return m;
}

/** What the public wishes wall shows: approved AND public, newest first. */
export async function publicWall(weddingId: string, limit = 60) {
  return db
    .select(messageColumns)
    .from(schema.messages)
    .where(and(eq(schema.messages.weddingId, weddingId), eq(schema.messages.status, "approved"), eq(schema.messages.visibility, "public")))
    .orderBy(desc(schema.messages.isFavorite), desc(schema.messages.createdAt))
    .limit(limit);
}

export const reportSchema = z.object({ reason: z.enum(["inappropriate", "spam", "personal", "other"]) });

/** Anyone viewing the wall can flag a message; the couple (and admins, M4) review it. */
export async function reportMessage(messageId: string, reason: z.infer<typeof reportSchema>["reason"]) {
  if (!z.uuid().safeParse(messageId).success) return false;
  const [m] = await db
    .select({ weddingId: schema.messages.weddingId })
    .from(schema.messages)
    .innerJoin(schema.weddings, eq(schema.weddings.id, schema.messages.weddingId))
    .where(and(eq(schema.messages.id, messageId), eq(schema.messages.status, "approved"), eq(schema.messages.visibility, "public"), eq(schema.weddings.status, "published")))
    .limit(1);
  if (!m) return false;
  await db.insert(schema.reports).values({ id: newId(), weddingId: m.weddingId, messageId, reason });
  return true;
}

/** For media access: a card photo is public only if its card is approved, public and the wedding published. */
export async function isCardPhotoPublic(assetId: string) {
  const [row] = await db
    .select({ id: schema.messages.id })
    .from(schema.messages)
    .innerJoin(schema.weddings, eq(schema.weddings.id, schema.messages.weddingId))
    .where(
      and(
        eq(schema.messages.photoAssetId, assetId),
        eq(schema.messages.status, "approved"),
        eq(schema.messages.visibility, "public"),
        eq(schema.weddings.status, "published"),
      ),
    )
    .limit(1);
  return !!row;
}
