import "server-only";
import { and, eq, gte, lte } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import type { Actor } from "@/modules/wedding/service";
import { VendorNotFoundError } from "./service";

const dateSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/);

async function ownVendorId(actor: Actor) {
  const [v] = await db.select({ id: schema.vendors.id }).from(schema.vendors).where(eq(schema.vendors.ownerId, actor.id)).limit(1);
  if (!v) throw new VendorNotFoundError();
  return v.id;
}

/** Busy dates in [from, to] (inclusive "YYYY-MM-DD"), for the vendor's calendar. */
export async function busyDates(actor: Actor, from: string, to: string) {
  const vendorId = await ownVendorId(actor);
  return db
    .select({ date: schema.vendorBusyDates.date, source: schema.vendorBusyDates.source })
    .from(schema.vendorBusyDates)
    .where(and(eq(schema.vendorBusyDates.vendorId, vendorId), gte(schema.vendorBusyDates.date, dateSchema.parse(from)), lte(schema.vendorBusyDates.date, dateSchema.parse(to))));
}

/** Marks a free day busy, or frees a busy one. Returns the new state. */
export async function toggleBusyDate(actor: Actor, date: string): Promise<boolean> {
  const day = dateSchema.parse(date);
  const vendorId = await ownVendorId(actor);
  const removed = await db
    .delete(schema.vendorBusyDates)
    .where(and(eq(schema.vendorBusyDates.vendorId, vendorId), eq(schema.vendorBusyDates.date, day)))
    .returning({ date: schema.vendorBusyDates.date });
  if (removed.length) return false;
  await db.insert(schema.vendorBusyDates).values({ vendorId, date: day, source: "manual" }).onConflictDoNothing();
  return true;
}
