import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { hashToken, newId, newToken } from "@/lib/crypto";
import { assertWeddingAccess, type Actor } from "@/modules/wedding/service";

export const rsvpInputSchema = z.object({
  guestName: z.string().trim().min(1).max(80),
  phone: z
    .string()
    .trim()
    .max(20)
    .regex(/^(\+?[0-9 ]{7,20})?$/)
    .optional()
    .default(""),
  status: z.enum(["attending", "declined", "maybe"]),
  attendeeCount: z.coerce.number().int().min(0).max(20),
  companionNames: z.string().trim().max(300).optional().default(""),
  message: z.string().trim().max(500).optional().default(""),
});
export type RsvpInput = z.input<typeof rsvpInputSchema>;

export class RsvpClosedError extends Error {}

/**
 * Create an RSVP, or update the one owned by `editToken`. The token is a capability: only
 * whoever holds it (the guest's own browser) can change that answer. Returns the token.
 */
export async function submitRsvp(weddingId: string, input: RsvpInput, editToken?: string, guestId?: string) {
  const data = rsvpInputSchema.parse(input);
  const attendeeCount = data.status === "declined" ? 0 : Math.max(1, data.attendeeCount);
  const values = {
    guestName: data.guestName,
    phone: data.phone || null,
    status: data.status,
    attendeeCount,
    companionNames: data.companionNames || null,
    message: data.message || null,
  };

  // Answer through a personal link: exactly one RSVP per guest, whoever's phone sends it.
  if (guestId) {
    const token = newToken();
    const [existing] = await db
      .select({ id: schema.rsvps.id })
      .from(schema.rsvps)
      .where(and(eq(schema.rsvps.guestId, guestId), eq(schema.rsvps.weddingId, weddingId)))
      .limit(1);
    if (existing) {
      await db
        .update(schema.rsvps)
        .set({ ...values, editTokenHash: hashToken(token), updatedAt: new Date() })
        .where(eq(schema.rsvps.id, existing.id));
      return { token, updated: true };
    }
    await db.insert(schema.rsvps).values({ id: newId(), weddingId, guestId, editTokenHash: hashToken(token), ...values });
    return { token, updated: false };
  }

  if (editToken) {
    const updated = await db
      .update(schema.rsvps)
      .set({ ...values, updatedAt: new Date() })
      .where(and(eq(schema.rsvps.editTokenHash, hashToken(editToken)), eq(schema.rsvps.weddingId, weddingId)))
      .returning({ id: schema.rsvps.id });
    if (updated.length) return { token: editToken, updated: true };
    // Unknown or foreign token: fall through and create a fresh RSVP with a new token.
  }

  const token = newToken();
  await db.insert(schema.rsvps).values({ id: newId(), weddingId, editTokenHash: hashToken(token), ...values });
  return { token, updated: false };
}

export async function getRsvpByToken(weddingId: string, editToken: string | undefined) {
  if (!editToken) return null;
  const [r] = await db
    .select()
    .from(schema.rsvps)
    .where(and(eq(schema.rsvps.editTokenHash, hashToken(editToken)), eq(schema.rsvps.weddingId, weddingId)))
    .limit(1);
  return r ?? null;
}

export async function getRsvpByGuest(weddingId: string, guestId: string) {
  const [r] = await db
    .select()
    .from(schema.rsvps)
    .where(and(eq(schema.rsvps.guestId, guestId), eq(schema.rsvps.weddingId, weddingId)))
    .limit(1);
  return r ?? null;
}

export async function listRsvps(actor: Actor, weddingId: string) {
  await assertWeddingAccess(actor, weddingId, "viewer");
  const rows = await db
    .select({
      id: schema.rsvps.id,
      guestName: schema.rsvps.guestName,
      phone: schema.rsvps.phone,
      status: schema.rsvps.status,
      attendeeCount: schema.rsvps.attendeeCount,
      companionNames: schema.rsvps.companionNames,
      message: schema.rsvps.message,
      updatedAt: schema.rsvps.updatedAt,
    })
    .from(schema.rsvps)
    .where(eq(schema.rsvps.weddingId, weddingId))
    .orderBy(desc(schema.rsvps.updatedAt));
  const summary = {
    responses: rows.length,
    attendingPeople: rows.filter((r) => r.status === "attending").reduce((s, r) => s + r.attendeeCount, 0),
    declined: rows.filter((r) => r.status === "declined").length,
    maybe: rows.filter((r) => r.status === "maybe").length,
  };
  return { rows, summary };
}

/** RFC 4180 CSV with a UTF-8 BOM so Excel shows Amharic correctly. Guards against formula injection. */
export function rsvpsToCsv(rows: Awaited<ReturnType<typeof listRsvps>>["rows"], headers: string[]): string {
  const cell = (v: unknown) => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = rows.map((r) =>
    [r.guestName, r.status, r.attendeeCount, r.companionNames, r.message, r.phone, r.updatedAt.toISOString()].map(cell).join(","),
  );
  return "﻿" + [headers.map(cell).join(","), ...lines].join("\r\n") + "\r\n";
}
