/** Usage: DATABASE_URL=... node --experimental-strip-types scripts/grant-admin.mts someone@example.com */
import postgres from "postgres";

const email = process.argv[2];
if (!email) throw new Error("Usage: grant-admin <email>");
const sql = postgres(process.env.DATABASE_URL!, { max: 1 });
const rows = await sql`update users set role = 'admin', updated_at = now() where lower(email) = lower(${email}) returning id`;
console.log(rows.length ? `${email} is now an admin.` : `No user with email ${email}.`);
await sql.end();
