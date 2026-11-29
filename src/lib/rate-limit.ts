import "server-only";
import { sql } from "drizzle-orm";
import { db } from "./db";

/**
 * Fixed-window rate limit stored in Postgres, so it holds across app restarts and
 * multiple app containers. Returns true if the action is allowed.
 */
export async function rateLimit(key: string, baseLimit: number, windowSeconds: number): Promise<boolean> {
  // Test servers only: end-to-end runs create many accounts from one IP. Never set in production.
  const limit = baseLimit * Math.max(1, Number(process.env.RATE_LIMIT_MULTIPLIER ?? 1) || 1);
  const rows = await db.execute<{ count: number }>(sql`
    insert into rate_limits (key, window_start, count)
    values (${key}, now(), 1)
    on conflict (key) do update set
      count = case when rate_limits.window_start < now() - make_interval(secs => ${windowSeconds})
                   then 1 else rate_limits.count + 1 end,
      window_start = case when rate_limits.window_start < now() - make_interval(secs => ${windowSeconds})
                   then now() else rate_limits.window_start end
    returning count
  `);
  return Number(rows[0]?.count ?? 0) <= limit;
}
