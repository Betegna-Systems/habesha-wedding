import "server-only";
import { and, desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { newId } from "@/lib/crypto";
import { localToInstant } from "@/lib/dates";
import { storage } from "@/lib/storage";
import { isLocale } from "@/lib/i18n";
import { weddingConfigSchema, type WeddingConfig } from "@/modules/template/config";
import { isTemplateKey } from "@/templates/registry";
import { RESERVED_SLUGS, SLUG_PATTERN, baseSlug, slugSuffix } from "./slug";
import { PaymentRequiredError, canPublish } from "@/modules/billing/service";

export type Actor = { id: string; role: "couple" | "admin" };
export type MemberRole = "owner" | "editor" | "viewer";

/** Thrown for missing weddings AND for weddings the actor may not see, so existence never leaks. */
export class WeddingNotFoundError extends Error {
  constructor() {
    super("Wedding not found");
  }
}

const rank: Record<MemberRole, number> = { viewer: 1, editor: 2, owner: 3 };

/**
 * The single access check for wedding data. Every service function that reads or writes a
 * wedding's private data calls this first.
 */
export async function assertWeddingAccess(actor: Actor, weddingId: string, needed: MemberRole) {
  if (!z.uuid().safeParse(weddingId).success) throw new WeddingNotFoundError();
  if (actor.role === "admin") return;
  const [m] = await db
    .select({ role: schema.weddingMembers.role })
    .from(schema.weddingMembers)
    .where(and(eq(schema.weddingMembers.weddingId, weddingId), eq(schema.weddingMembers.userId, actor.id)))
    .limit(1);
  if (!m || rank[m.role] < rank[needed]) throw new WeddingNotFoundError();
}

export const createWeddingSchema = z.object({
  brideName: z.string().trim().min(1).max(60),
  groomName: z.string().trim().min(1).max(60),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  templateKey: z.string().refine(isTemplateKey),
  locale: z.string().refine(isLocale).default("en"),
});

async function uniqueSlug(base: string): Promise<string> {
  for (let i = 0; i < 6; i++) {
    const candidate = i === 0 && !RESERVED_SLUGS.has(base) ? base : `${base}-${slugSuffix()}`;
    const [taken] = await db.select({ id: schema.weddings.id }).from(schema.weddings).where(eq(schema.weddings.slug, candidate)).limit(1);
    if (!taken) return candidate;
  }
  return `wedding-${slugSuffix(8)}`;
}

export async function createWedding(actor: Actor, input: z.input<typeof createWeddingSchema>) {
  const data = createWeddingSchema.parse(input);
  const config: WeddingConfig = weddingConfigSchema.parse({
    brideName: data.brideName,
    groomName: data.groomName,
    date: data.date,
  });
  const id = newId();
  const slug = await uniqueSlug(baseSlug(data.brideName, data.groomName));
  await db.transaction(async (tx) => {
    await tx.insert(schema.weddings).values({
      id,
      ownerId: actor.id,
      slug,
      templateKey: data.templateKey,
      config,
      defaultLocale: data.locale,
      startsAt: localToInstant(config.date, config.time),
    });
    await tx.insert(schema.weddingMembers).values({ weddingId: id, userId: actor.id, role: "owner" });
  });
  return { id, slug };
}

export async function listWeddingsForUser(actor: Actor) {
  return db
    .select({
      id: schema.weddings.id,
      slug: schema.weddings.slug,
      status: schema.weddings.status,
      templateKey: schema.weddings.templateKey,
      config: schema.weddings.config,
      startsAt: schema.weddings.startsAt,
      responses: sql<number>`(select count(*)::int from rsvps r where r.wedding_id = "weddings"."id")`,
      attending: sql<number>`(select coalesce(sum(r.attendee_count),0)::int from rsvps r where r.wedding_id = "weddings"."id" and r.status = 'attending')`,
    })
    .from(schema.weddings)
    .innerJoin(schema.weddingMembers, eq(schema.weddingMembers.weddingId, schema.weddings.id))
    .where(eq(schema.weddingMembers.userId, actor.id))
    .orderBy(desc(schema.weddings.createdAt));
}

export async function getWeddingForActor(actor: Actor, weddingId: string, needed: MemberRole = "viewer") {
  await assertWeddingAccess(actor, weddingId, needed);
  const [w] = await db.select().from(schema.weddings).where(eq(schema.weddings.id, weddingId)).limit(1);
  if (!w) throw new WeddingNotFoundError();
  return { ...w, config: weddingConfigSchema.parse(w.config) };
}

export const updateWeddingSchema = z.object({
  templateKey: z.string().refine(isTemplateKey),
  defaultLocale: z.string().refine(isLocale),
  config: weddingConfigSchema,
});

/** Autosave target. Validates the whole config; an invalid draft is rejected, not partially saved. */
export async function updateWedding(actor: Actor, weddingId: string, input: unknown) {
  await assertWeddingAccess(actor, weddingId, "editor");
  const data = updateWeddingSchema.parse(input);
  const [row] = await db
    .update(schema.weddings)
    .set({
      templateKey: data.templateKey,
      defaultLocale: data.defaultLocale,
      config: data.config,
      startsAt: localToInstant(data.config.date, data.config.time),
      updatedAt: new Date(),
    })
    .where(eq(schema.weddings.id, weddingId))
    .returning({ updatedAt: schema.weddings.updatedAt });
  return row;
}

export async function setPublished(actor: Actor, weddingId: string, published: boolean) {
  await assertWeddingAccess(actor, weddingId, "owner");
  if (published) {
    const [w] = await db
      .select({ paidAt: schema.weddings.paidAt, planId: schema.weddings.planId, templateKey: schema.weddings.templateKey })
      .from(schema.weddings)
      .where(eq(schema.weddings.id, weddingId));
    const gate = await canPublish(w);
    if (!gate.ok) throw new PaymentRequiredError(gate.reason);
  }
  await db
    .update(schema.weddings)
    .set({ status: published ? "published" : "draft", publishedAt: published ? new Date() : null, updatedAt: new Date() })
    .where(eq(schema.weddings.id, weddingId));
}

/** Public read: only published weddings, only the fields the public page needs. */
export async function getPublishedWedding(slug: string) {
  if (!SLUG_PATTERN.test(slug)) return null;
  const [w] = await db
    .select({
      id: schema.weddings.id,
      slug: schema.weddings.slug,
      templateKey: schema.weddings.templateKey,
      config: schema.weddings.config,
      defaultLocale: schema.weddings.defaultLocale,
      startsAt: schema.weddings.startsAt,
    })
    .from(schema.weddings)
    .where(and(eq(schema.weddings.slug, slug), eq(schema.weddings.status, "published")))
    .limit(1);
  if (!w) return null;
  return { ...w, config: weddingConfigSchema.parse(w.config) };
}

/**
 * Deletes a wedding and everything personal in it: guests, links, RSVPs, cards, photos
 * (files too). If payments exist, the wedding row is kept only as an empty shell, because
 * financial records must stay; all personal content is still removed.
 */
export async function deleteWedding(actor: Actor, weddingId: string) {
  await assertWeddingAccess(actor, weddingId, "owner");
  const assets = await db
    .select({ storageKey: schema.mediaAssets.storageKey, widths: schema.mediaAssets.widths })
    .from(schema.mediaAssets)
    .where(eq(schema.mediaAssets.weddingId, weddingId));
  const [{ orders }] = await db.execute<{ orders: number }>(sql`select count(*)::int as orders from orders where wedding_id = ${weddingId}`);
  await db.transaction(async (tx) => {
    if (orders === 0) {
      await tx.delete(schema.weddings).where(eq(schema.weddings.id, weddingId)); // cascades to everything
      return;
    }
    for (const t of [schema.messages, schema.reports, schema.rsvps, schema.invitations, schema.guests, schema.mediaAssets, schema.quoteRequests, schema.weddingVendors] as const) {
      await tx.delete(t).where(eq(t.weddingId, weddingId));
    }
    await tx
      .update(schema.weddings)
      .set({
        status: "draft",
        publishedAt: null,
        config: weddingConfigSchema.parse({ brideName: "—", groomName: "—", date: "2000-01-01" }),
        slug: `deleted-${weddingId.slice(0, 8)}-${slugSuffix(6)}`,
        updatedAt: new Date(),
      })
      .where(eq(schema.weddings.id, weddingId));
    await tx.delete(schema.weddingMembers).where(eq(schema.weddingMembers.weddingId, weddingId));
  });
  await storage().deleteMany(assets.flatMap((a) => a.widths.map((w) => `${a.storageKey}-${w}.webp`)));
}
