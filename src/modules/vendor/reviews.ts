import "server-only";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { newId } from "@/lib/crypto";
import { todayInAddis } from "@/lib/dates";
import { assertWeddingAccess, type Actor } from "@/modules/wedding/service";
import { weddingConfigSchema } from "@/modules/template/config";
import { VendorNotFoundError } from "./service";

export class ReviewNotAllowedError extends Error {
  constructor(readonly reason: "notBooked" | "tooEarly" | "exists") {
    super(reason);
  }
}

export const reviewSchema = z.object({
  weddingId: z.uuid(),
  vendorId: z.uuid(),
  rating: z.coerce.number().int().min(1).max(5),
  body: z.string().trim().min(10).max(1500),
});

/**
 * Only a couple who marked the vendor as booked can review it, once per wedding, and only from
 * the wedding day on (Addis Ababa date). That's what "verified booking" means on the profile.
 */
export async function createReview(actor: Actor & { fullName: string }, input: z.input<typeof reviewSchema>) {
  const data = reviewSchema.parse(input);
  await assertWeddingAccess(actor, data.weddingId, "editor");
  const [row] = await db
    .select({ config: schema.weddings.config, status: schema.weddingVendors.status, vendorStatus: schema.vendors.status, isSample: schema.vendors.isSample })
    .from(schema.weddingVendors)
    .innerJoin(schema.weddings, eq(schema.weddings.id, schema.weddingVendors.weddingId))
    .innerJoin(schema.vendors, eq(schema.vendors.id, schema.weddingVendors.vendorId))
    .where(and(eq(schema.weddingVendors.weddingId, data.weddingId), eq(schema.weddingVendors.vendorId, data.vendorId)))
    .limit(1);
  if (!row || row.status !== "booked" || row.isSample) throw new ReviewNotAllowedError("notBooked");
  const { date } = weddingConfigSchema.parse(row.config);
  if (date > todayInAddis()) throw new ReviewNotAllowedError("tooEarly");
  const id = newId();
  const inserted = await db
    .insert(schema.vendorReviews)
    .values({
      id,
      vendorId: data.vendorId,
      weddingId: data.weddingId,
      authorId: actor.id,
      authorName: actor.fullName.trim().split(/\s+/)[0].slice(0, 40) || "—",
      rating: data.rating,
      body: data.body,
      weddingMonth: date.slice(0, 7),
    })
    .onConflictDoNothing()
    .returning({ id: schema.vendorReviews.id });
  if (inserted.length === 0) throw new ReviewNotAllowedError("exists");
  return { id };
}

/** The couple's own reviews for one wedding, keyed by vendor (for the Vendors tab). */
export async function reviewsForWedding(actor: Actor, weddingId: string) {
  await assertWeddingAccess(actor, weddingId, "viewer");
  const rows = await db
    .select({ vendorId: schema.vendorReviews.vendorId, rating: schema.vendorReviews.rating, body: schema.vendorReviews.body, vendorReply: schema.vendorReviews.vendorReply })
    .from(schema.vendorReviews)
    .where(eq(schema.vendorReviews.weddingId, weddingId));
  return new Map(rows.map((r) => [r.vendorId, r]));
}

export async function publicReviews(vendorId: string) {
  const rows = await db
    .select({
      id: schema.vendorReviews.id,
      authorName: schema.vendorReviews.authorName,
      rating: schema.vendorReviews.rating,
      body: schema.vendorReviews.body,
      weddingMonth: schema.vendorReviews.weddingMonth,
      vendorReply: schema.vendorReviews.vendorReply,
      createdAt: schema.vendorReviews.createdAt,
    })
    .from(schema.vendorReviews)
    .where(and(eq(schema.vendorReviews.vendorId, vendorId), eq(schema.vendorReviews.status, "visible")))
    .orderBy(desc(schema.vendorReviews.createdAt))
    .limit(100);
  const count = rows.length;
  const average = count ? Math.round((rows.reduce((s, r) => s + r.rating, 0) / count) * 10) / 10 : null;
  return { reviews: rows, count, average };
}

async function ownVendorId(actor: Actor) {
  const [v] = await db.select({ id: schema.vendors.id }).from(schema.vendors).where(eq(schema.vendors.ownerId, actor.id)).limit(1);
  if (!v) throw new VendorNotFoundError();
  return v.id;
}

export async function reviewsForVendor(actor: Actor) {
  const vendorId = await ownVendorId(actor);
  return db
    .select()
    .from(schema.vendorReviews)
    .where(eq(schema.vendorReviews.vendorId, vendorId))
    .orderBy(desc(schema.vendorReviews.createdAt));
}

/** One public reply per review. */
export async function replyToReview(actor: Actor, reviewId: string, reply: string) {
  const text = z.string().trim().min(2).max(1000).parse(reply);
  if (!z.uuid().safeParse(reviewId).success) throw new VendorNotFoundError();
  const vendorId = await ownVendorId(actor);
  const rows = await db
    .update(schema.vendorReviews)
    .set({ vendorReply: text, repliedAt: new Date(), updatedAt: new Date() })
    .where(and(eq(schema.vendorReviews.id, reviewId), eq(schema.vendorReviews.vendorId, vendorId), sql`${schema.vendorReviews.vendorReply} is null`))
    .returning({ id: schema.vendorReviews.id });
  if (rows.length === 0) throw new VendorNotFoundError();
}

/** The vendor can't remove a review, only ask an admin to look at it. */
export async function reportReview(actor: Actor, reviewId: string, reason: string) {
  if (!z.uuid().safeParse(reviewId).success) throw new VendorNotFoundError();
  const vendorId = await ownVendorId(actor);
  const rows = await db
    .update(schema.vendorReviews)
    .set({ reportedAt: new Date(), reportReason: reason.trim().slice(0, 500) || null, updatedAt: new Date() })
    .where(and(eq(schema.vendorReviews.id, reviewId), eq(schema.vendorReviews.vendorId, vendorId)))
    .returning({ id: schema.vendorReviews.id });
  if (rows.length === 0) throw new VendorNotFoundError();
}

export async function listReviewsForAdmin(actor: Actor) {
  if (actor.role !== "admin") throw new VendorNotFoundError();
  return db
    .select({ review: schema.vendorReviews, vendorName: schema.vendors.name, vendorSlug: schema.vendors.slug })
    .from(schema.vendorReviews)
    .innerJoin(schema.vendors, eq(schema.vendors.id, schema.vendorReviews.vendorId))
    .orderBy(sql`${schema.vendorReviews.reportedAt} is null`, asc(schema.vendorReviews.status), desc(schema.vendorReviews.createdAt))
    .limit(200);
}

/** Hiding or restoring also clears the vendor's report: the admin has looked at it. */
export async function setReviewStatus(actor: Actor, reviewId: string, status: "visible" | "hidden") {
  if (actor.role !== "admin") throw new VendorNotFoundError();
  if (!z.uuid().safeParse(reviewId).success) throw new VendorNotFoundError();
  await db
    .update(schema.vendorReviews)
    .set({ status, reportedAt: null, updatedAt: new Date() })
    .where(eq(schema.vendorReviews.id, reviewId));
}
