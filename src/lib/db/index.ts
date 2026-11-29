import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const url = process.env.DATABASE_URL;
const missing = "DATABASE_URL is not set. Copy .env.example to .env and fill it in.";

function connect() {
  // Reuse one pool across hot reloads in development.
  const globalForDb = globalThis as unknown as { pgClient?: ReturnType<typeof postgres> };
  const client = globalForDb.pgClient ?? postgres(url!, { max: 10 });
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
