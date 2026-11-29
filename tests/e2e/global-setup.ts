import postgres from "postgres";

/** E2E runs register several accounts from one IP; reset rate-limit counters first. */
export default async function globalSetup() {
  const url = process.env.DATABASE_URL ?? "postgres://postgres@localhost:5432/wedding";
  const sql = postgres(url, { max: 1 });
  await sql`truncate rate_limits`;
  await sql.end();
}
