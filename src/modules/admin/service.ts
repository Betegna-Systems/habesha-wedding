import "server-only";
import { and, desc, eq, ilike, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { audit } from "@/modules/audit";
import { WeddingNotFoundError, type Actor } from "@/modules/wedding/service";

function assertAdmin(a: Actor) {
  if (a.role !== "admin") throw new WeddingNotFoundError();
}

export async function adminStats(a: Actor) {
  assertAdmin(a);
  const [row] = await db.execute<{
    users: number;
    weddings: number;
    published: number;
    paid: number;
    revenue: number;
    awaiting: number;
    reports: number;
    vendorsPending: number;
  }>(sql`
    select
      (select count(*)::int from users) as users,
      (select count(*)::int from weddings) as weddings,
      (select count(*)::int from weddings where status = 'published') as published,
      (select count(*)::int from weddings where paid_at is not null) as paid,
      (select coalesce(sum(amount_santim), 0)::int from payments) as revenue,
      (select count(*)::int from orders where status = 'awaiting_verification') as awaiting,
      (select count(*)::int from reports where status = 'open') as reports,
      (select count(*)::int from vendors where status = 'pending') as "vendorsPending"
  `);
  return row;
}

export async function adminUsers(a: Actor, q: string) {
  assertAdmin(a);
  const where = q ? ilike(schema.users.email, `%${q.replace(/[%_\\]/g, "")}%`) : undefined;
  return db
    .select({
      id: schema.users.id,
      email: schema.users.email,
      fullName: schema.users.fullName,
      role: schema.users.role,
      createdAt: schema.users.createdAt,
      weddings: sql<number>`(select count(*)::int from wedding_members m where m.user_id = "users"."id")`,
    })
    .from(schema.users)
    .where(where)
    .orderBy(desc(schema.users.createdAt))
    .limit(100);
}

export async function adminWeddings(a: Actor) {
  assertAdmin(a);
  return db
    .select({
      id: schema.weddings.id,
      slug: schema.weddings.slug,
      status: schema.weddings.status,
      config: schema.weddings.config,
      paidAt: schema.weddings.paidAt,
      createdAt: schema.weddings.createdAt,
      owner: schema.users.email,
    })
    .from(schema.weddings)
    .innerJoin(schema.users, eq(schema.users.id, schema.weddings.ownerId))
    .orderBy(desc(schema.weddings.createdAt))
    .limit(200);
}

export async function adminReports(a: Actor) {
  assertAdmin(a);
  return db
    .select({
      id: schema.reports.id,
      reason: schema.reports.reason,
      createdAt: schema.reports.createdAt,
      messageId: schema.messages.id,
      senderName: schema.messages.senderName,
      body: schema.messages.body,
      slug: schema.weddings.slug,
    })
    .from(schema.reports)
    .innerJoin(schema.messages, eq(schema.messages.id, schema.reports.messageId))
    .innerJoin(schema.weddings, eq(schema.weddings.id, schema.reports.weddingId))
    .where(eq(schema.reports.status, "open"))
    .orderBy(desc(schema.reports.createdAt))
    .limit(200);
}

/** Platform-level moderation: hide the reported message everywhere, or dismiss the report. */
export async function resolveReport(a: Actor, reportId: string, action: "hide" | "dismiss") {
  assertAdmin(a);
  const [r] = await db.select({ messageId: schema.reports.messageId }).from(schema.reports).where(eq(schema.reports.id, reportId));
  if (!r) return;
  if (action === "hide" && r.messageId) {
    await db.update(schema.messages).set({ status: "hidden", updatedAt: new Date() }).where(eq(schema.messages.id, r.messageId));
    await db.update(schema.reports).set({ status: "resolved" }).where(and(eq(schema.reports.messageId, r.messageId), eq(schema.reports.status, "open")));
  } else {
    await db.update(schema.reports).set({ status: "resolved" }).where(eq(schema.reports.id, reportId));
  }
  await audit({ actorId: a.id, action: `report.${action}`, targetType: "report", targetId: reportId });
}

export async function adminAudit(a: Actor) {
  assertAdmin(a);
  return db.select().from(schema.auditLogs).orderBy(desc(schema.auditLogs.createdAt)).limit(200);
}
