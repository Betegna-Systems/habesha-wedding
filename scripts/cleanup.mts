/**
 * Housekeeping: delete expired sessions and stale rate-limit counters.
 * Run daily, e.g. cron: 15 3 * * *  docker compose -f infra/docker-compose.yml run --rm migrate node --experimental-strip-types scripts/cleanup.mts
 */
import postgres from "postgres";

const sql = postgres(process.env.DATABASE_URL!, { max: 1, onnotice: () => {} });
const sessions = await sql`delete from sessions where expires_at < now()`;
const limits = await sql`delete from rate_limits where window_start < now() - interval '1 day'`;
const tokens = await sql`delete from auth_tokens where expires_at < now() - interval '1 day' or used_at < now() - interval '1 day'`;
console.log(`Removed ${sessions.count} expired sessions, ${limits.count} old rate-limit rows, ${tokens.count} old email links.`);
await sql.end();
