import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const url = process.env.DATABASE_URL;
const missing = "DATABASE_URL is not set. Copy .env.example to .env and fill it in.";

/**
 * Pool settings. On a VPS one long-lived process keeps a pool of 10. On serverless hosts
 * (Vercel) many short-lived instances each open their own pool, so keep it tiny and go through
 * the provider's pooler (Neon: the "-pooler" host). PgBouncer in transaction mode can't keep
 * named prepared statements, so they're switched off there.
 * Override with DB_POOL_MAX / DB_PREPARE=false.
 */
function poolOptions(): postgres.Options<Record<string, postgres.PostgresType>> {
  const serverless = !!process.env.VERCEL;
  const pooled = /-pooler\.|pgbouncer=true/.test(url ?? "");
  return {
    max: Number(process.env.DB_POOL_MAX) || (serverless ? 2 : 10),
    prepare: process.env.DB_PREPARE ? process.env.DB_PREPARE !== "false" : !pooled,
    ...(serverless ? { idle_timeout: 20, connect_timeout: 10 } : {}),
  };
}

function connect() {
  // Reuse one pool across hot reloads in development.
  const globalForDb = globalThis as unknown as { pgClient?: ReturnType<typeof postgres> };
  const client = globalForDb.pgClient ?? postgres(url!, poolOptions());
  if (process.env.NODE_ENV !== "production") globalForDb.pgClient = client;
  return drizzle(client, { schema });
}

/**
 * Without DATABASE_URL (e.g. `next build` inside `docker build`) importing this module must
 * still work; only actually using the database fails, with a clear message.
 */
export const db: ReturnType<typeof connect> = url
  ? connect()
  : (new Proxy({}, { get: () => { throw new Error(missing); } }) as ReturnType<typeof connect>);
export type Db = typeof db;
export { schema };
