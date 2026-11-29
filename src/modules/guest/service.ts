import "server-only";
import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { newId } from "@/lib/crypto";
import { randomBytes } from "node:crypto";
import { assertWeddingAccess, WeddingNotFoundError, type Actor } from "@/modules/wedding/service";
import { weddingConfigSchema } from "@/modules/template/config";
import { normalizeEthiopianPhone, type ParsedGuest } from "./parse";

export const MAX_GUESTS_PER_WEDDING = 2000;

/** 128-bit URL-safe token: short enough for SMS, long enough to be unguessable. */
const inviteToken = () => randomBytes(16).toString("base64url");

export const guestInputSchema = z.object({
  name: z.string().trim().min(1).max(80),
  phone: z
    .string()
    .trim()
    .max(25)
    .regex(/^(\+?[\d\s()-]{7,25})?$/)
    .transform((v) => (v ? normalizeEthiopianPhone(v) : ""))
    .default(""),
  householdSize: z.coerce.number().int().min(1).max(20).default(1),
});

export class GuestLimitError extends Error {}

/** Adds guests and gives each one a personal invitation link. */
export async function addGuests(actor: Actor, weddingId: string, rows: Array<z.input<typeof guestInputSchema> | ParsedGuest>) {
  await assertWeddingAccess(actor, weddingId, "editor");
  const parsed = rows.map((r) => guestInputSchema.parse(r));
  if (parsed.length === 0) return 0;
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(schema.guests)
    .where(eq(schema.guests.weddingId, weddingId));
  if (count + parsed.length > MAX_GUESTS_PER_WEDDING) throw new GuestLimitError();

  await db.transaction(async (tx) => {
    const guestRows = parsed.map((g) => ({
      id: newId(),
      weddingId,
      name: g.name,
      phone: g.phone || null,
      householdSize: g.householdSize,
    }));
    await tx.insert(schema.guests).values(guestRows);
    await tx.insert(schema.invitations).values(guestRows.map((g) => ({ id: newId(), weddingId, guestId: g.id, token: inviteToken() })));
  });
  return parsed.length;
}

export async function listGuests(actor: Actor, weddingId: string) {
  await assertWeddingAccess(actor, weddingId, "viewer");
  return db
    .select({
      id: schema.guests.id,
      name: schema.guests.name,
      phone: schema.guests.phone,
      householdSize: schema.guests.householdSize,
      token: schema.invitations.token,
      firstOpenedAt: schema.invitations.firstOpenedAt,
      rsvpStatus: schema.rsvps.status,
      rsvpCount: schema.rsvps.attendeeCount,
    })
    .from(schema.guests)
    .leftJoin(schema.invitations, and(eq(schema.invitations.guestId, schema.guests.id), isNull(schema.invitations.revokedAt)))
    .leftJoin(schema.rsvps, eq(schema.rsvps.guestId, schema.guests.id))
    .where(eq(schema.guests.weddingId, weddingId))
    .orderBy(asc(schema.guests.createdAt), asc(schema.guests.id)); // UUIDv7: insertion order
}

/** Resolves a guest and checks the actor may edit that guest's wedding. */
async function guestForEdit(actor: Actor, guestId: string) {
  if (!z.uuid().safeParse(guestId).success) throw new WeddingNotFoundError();
  const [g] = await db.select({ weddingId: schema.guests.weddingId }).from(schema.guests).where(eq(schema.guests.id, guestId)).limit(1);
  if (!g) throw new WeddingNotFoundError();
  await assertWeddingAccess(actor, g.weddingId, "editor");
  return g;
}

export async function deleteGuest(actor: Actor, guestId: string) {
  await guestForEdit(actor, guestId);
  await db.delete(schema.guests).where(eq(schema.guests.id, guestId));
}

/** Revokes the guest's current link and issues a new one (e.g. if it was forwarded). */
export async function regenerateInvitation(actor: Actor, guestId: string) {
  const { weddingId } = await guestForEdit(actor, guestId);
  await db.transaction(async (tx) => {
    await tx
      .update(schema.invitations)
      .set({ revokedAt: new Date() })
      .where(and(eq(schema.invitations.guestId, guestId), isNull(schema.invitations.revokedAt)));
    await tx.insert(schema.invitations).values({ id: newId(), weddingId, guestId, token: inviteToken() });
  });
}

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{16,64}$/;

/**
 * Public lookup for /i/<token>: returns the published wedding and the invited guest, or
 * null for unknown, revoked, or unpublished. Records the first open (a signal only).
 */
export async function openInvitation(token: string) {
  const row = await findInvitation(token);
  if (!row) return null;
  if (!row.firstOpenedAt) {
    await db.update(schema.invitations).set({ firstOpenedAt: new Date() }).where(eq(schema.invitations.id, row.invitationId));
  }
  return row;
}

/** Same lookup without recording an open: link-preview bots fetch this, not the guest. */
export const previewInvitation = (token: string) => findInvitation(token);

async function findInvitation(token: string) {
  if (!TOKEN_PATTERN.test(token)) return null;
  const [row] = await db
    .select({
      invitationId: schema.invitations.id,
      firstOpenedAt: schema.invitations.firstOpenedAt,
      guestId: schema.guests.id,
      guestName: schema.guests.name,
      householdSize: schema.guests.householdSize,
      weddingId: schema.weddings.id,
      slug: schema.weddings.slug,
      templateKey: schema.weddings.templateKey,
      config: schema.weddings.config,
      defaultLocale: schema.weddings.defaultLocale,
    })
    .from(schema.invitations)
    .innerJoin(schema.guests, eq(schema.guests.id, schema.invitations.guestId))
    .innerJoin(schema.weddings, eq(schema.weddings.id, schema.invitations.weddingId))
    .where(and(eq(schema.invitations.token, token), isNull(schema.invitations.revokedAt), eq(schema.weddings.status, "published")))
    .limit(1);
  if (!row) return null;
  return { ...row, config: weddingConfigSchema.parse(row.config) };
}

/** For the RSVP action: the guest a valid, unrevoked invitation token belongs to, in this wedding. */
export async function guestIdForInvitation(token: string, weddingId: string): Promise<string | null> {
  if (!TOKEN_PATTERN.test(token)) return null;
  const [row] = await db
    .select({ guestId: schema.invitations.guestId })
    .from(schema.invitations)
    .where(and(eq(schema.invitations.token, token), eq(schema.invitations.weddingId, weddingId), isNull(schema.invitations.revokedAt)))
    .limit(1);
  return row?.guestId ?? null;
}
