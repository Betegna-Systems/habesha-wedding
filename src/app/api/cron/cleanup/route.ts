import { timingSafeEqual } from "node:crypto";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";

/**
 * Daily housekeeping for hosts without a shell cron (Vercel Cron calls this with
 * "Authorization: Bearer $CRON_SECRET"). On a VPS, scripts/cleanup.mts does the same job.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const given = request.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  if (!secret || given.length !== expected.length || !timingSafeEqual(Buffer.from(given), Buffer.from(expected))) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const sessions = await db.execute(sql`delete from sessions where expires_at < now()`);
  const limits = await db.execute(sql`delete from rate_limits where window_start < now() - interval '1 day'`);
  const tokens = await db.execute(sql`delete from auth_tokens where expires_at < now() - interval '1 day' or used_at < now() - interval '1 day'`);
  return Response.json({ sessions: sessions.count, rateLimits: limits.count, authTokens: tokens.count });
}
