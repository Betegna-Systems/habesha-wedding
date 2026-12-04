import "server-only";
import { hash, verify } from "@node-rs/argon2";
import { and, eq, gt, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { hashToken, newId, newToken } from "@/lib/crypto";

export const SESSION_TTL_DAYS = 30;

// OWASP-recommended Argon2id parameters (19 MiB, 2 iterations, 1 lane).
const ARGON = { memoryCost: 19456, timeCost: 2, parallelism: 1 } as const;

export const hashPassword = (password: string) => hash(password, ARGON);

export const registerSchema = z.object({
  fullName: z.string().trim().min(2).max(80),
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(10).max(200),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(1).max(200),
});

export type SessionUser = { id: string; email: string; fullName: string; role: "couple" | "admin"; locale: string };

export class EmailTakenError extends Error {}

export async function registerUser(input: z.infer<typeof registerSchema>, locale: "en" | "am" = "en"): Promise<SessionUser> {
  const passwordHash = await hash(input.password, ARGON);
  const id = newId();
  try {
    await db.insert(schema.users).values({ id, email: input.email, fullName: input.fullName, passwordHash, locale });
  } catch (e) {
    if (String((e as { cause?: { code?: string } }).cause?.code ?? (e as { code?: string }).code) === "23505") {
      throw new EmailTakenError();
    }
    throw e;
  }
  return { id, email: input.email, fullName: input.fullName, role: "couple", locale };
}

// A real Argon2id hash of a random string, so failed lookups cost the same time as real ones.
let dummyHash: string | undefined;

export async function verifyCredentials(email: string, password: string): Promise<SessionUser | null> {
  const [user] = await db
    .select()
    .from(schema.users)
    .where(sql`lower(${schema.users.email}) = ${email.toLowerCase()}`)
    .limit(1);
  if (!user) {
    dummyHash ??= await hash(newToken(), ARGON);
    await verify(dummyHash, password).catch(() => false);
    return null;
  }
  const ok = await verify(user.passwordHash, password).catch(() => false);
  if (!ok) return null;
  return { id: user.id, email: user.email, fullName: user.fullName, role: user.role, locale: user.locale };
}

/** Creates a session and returns the raw token for the cookie. Only its hash is stored. */
export async function createSession(userId: string, meta: { ip?: string; userAgent?: string }) {
  const token = newToken();
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 86_400_000);
  await db.insert(schema.sessions).values({
    idHash: hashToken(token),
    userId,
    expiresAt,
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
  return { token, expiresAt };
}

export async function getSessionUser(token: string | undefined): Promise<SessionUser | null> {
  if (!token) return null;
  const [row] = await db
    .select({
      id: schema.users.id,
      email: schema.users.email,
      fullName: schema.users.fullName,
      role: schema.users.role,
      locale: schema.users.locale,
    })
    .from(schema.sessions)
    .innerJoin(schema.users, eq(schema.users.id, schema.sessions.userId))
    .where(and(eq(schema.sessions.idHash, hashToken(token)), gt(schema.sessions.expiresAt, new Date())))
    .limit(1);
  return row ?? null;
}

export async function deleteSession(token: string): Promise<void> {
  await db.delete(schema.sessions).where(eq(schema.sessions.idHash, hashToken(token)));
}
