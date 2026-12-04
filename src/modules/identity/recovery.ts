import "server-only";
import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { hashToken, newId, newToken } from "@/lib/crypto";
import { sendEmail, simpleEmail } from "@/lib/email";
import { getTranslator, type Locale } from "@/lib/i18n";
import { hashPassword, registerSchema } from "./service";

const RESET_TTL_MS = 60 * 60 * 1000; // 1 hour
const VERIFY_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export const newPasswordSchema = registerSchema.shape.password;

const appUrl = () => process.env.APP_URL ?? "http://localhost:3000";

async function issueToken(userId: string, purpose: "password_reset" | "email_verify", ttlMs: number) {
  // A new link replaces any earlier unused link for the same purpose.
  await db
    .update(schema.authTokens)
    .set({ usedAt: new Date() })
    .where(and(eq(schema.authTokens.userId, userId), eq(schema.authTokens.purpose, purpose), isNull(schema.authTokens.usedAt)));
  const token = newToken();
  await db.insert(schema.authTokens).values({ id: newId(), userId, purpose, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + ttlMs) });
  return token;
}

/** Marks a valid, unused, unexpired token as used and returns its user, or null. Single use is atomic. */
async function consumeToken(token: string, purpose: "password_reset" | "email_verify") {
  if (!/^[A-Za-z0-9_-]{40,64}$/.test(token)) return null;
  const [row] = await db
    .update(schema.authTokens)
    .set({ usedAt: new Date() })
    .where(
      and(
        eq(schema.authTokens.tokenHash, hashToken(token)),
        eq(schema.authTokens.purpose, purpose),
        isNull(schema.authTokens.usedAt),
        gt(schema.authTokens.expiresAt, new Date()),
      ),
    )
    .returning({ userId: schema.authTokens.userId });
  return row?.userId ?? null;
}

/** Peek without consuming, so the reset page can say "this link has expired" up front. */
export async function isResetTokenValid(token: string): Promise<boolean> {
  if (!/^[A-Za-z0-9_-]{40,64}$/.test(token)) return false;
  const [row] = await db
    .select({ id: schema.authTokens.id })
    .from(schema.authTokens)
    .where(
      and(
        eq(schema.authTokens.tokenHash, hashToken(token)),
        eq(schema.authTokens.purpose, "password_reset"),
        isNull(schema.authTokens.usedAt),
        gt(schema.authTokens.expiresAt, new Date()),
      ),
    )
    .limit(1);
  return !!row;
}

/**
 * Sends a reset link if the email belongs to an account. The caller always shows the same
 * message either way, so this can't be used to find out who has an account.
 */
export async function requestPasswordReset(email: string, locale: Locale): Promise<void> {
  const [user] = await db
    .select({ id: schema.users.id, email: schema.users.email, fullName: schema.users.fullName })
    .from(schema.users)
    .where(sql`lower(${schema.users.email}) = ${email.trim().toLowerCase()}`)
    .limit(1);
  if (!user) return;
  const token = await issueToken(user.id, "password_reset", RESET_TTL_MS);
  const t = getTranslator(locale);
  await sendEmail(
    simpleEmail({
      to: user.email,
      lang: locale,
      subject: t("auth.resetEmailSubject"),
      heading: t("auth.resetEmailHeading", { name: user.fullName.split(/\s+/)[0] }),
      body: [t("auth.resetEmailBody"), t("auth.resetEmailIgnore")],
      button: { label: t("auth.resetEmailButton"), url: `${appUrl()}/${locale}/reset-password?token=${token}` },
      footer: t("auth.emailFooter"),
    }),
  );
}

/**
 * Sets a new password from a reset link, signs the account out everywhere (a reset usually
 * means someone else may know the old password) and marks the email verified (they proved
 * they can read it). Returns the user id, or null if the link is invalid or expired.
 */
export async function resetPassword(token: string, newPassword: string): Promise<string | null> {
  const password = newPasswordSchema.parse(newPassword);
  const passwordHash = await hashPassword(password);
  const userId = await consumeToken(token, "password_reset");
  if (!userId) return null;
  await db.transaction(async (tx) => {
    await tx.update(schema.users).set({ passwordHash, emailVerifiedAt: sql`coalesce(${schema.users.emailVerifiedAt}, now())`, updatedAt: new Date() }).where(eq(schema.users.id, userId));
    await tx.delete(schema.sessions).where(eq(schema.sessions.userId, userId));
  });
  return userId;
}

export async function sendVerificationEmail(user: { id: string; email: string; fullName: string }, locale: Locale): Promise<void> {
  const token = await issueToken(user.id, "email_verify", VERIFY_TTL_MS);
  const t = getTranslator(locale);
  await sendEmail(
    simpleEmail({
      to: user.email,
      lang: locale,
      subject: t("auth.verifyEmailSubject"),
      heading: t("auth.verifyEmailHeading", { name: user.fullName.split(/\s+/)[0] }),
      body: [t("auth.verifyEmailBody")],
      button: { label: t("auth.verifyEmailButton"), url: `${appUrl()}/${locale}/verify-email?token=${token}` },
      footer: t("auth.emailFooter"),
    }),
  );
}

export async function verifyEmail(token: string): Promise<boolean> {
  const userId = await consumeToken(token, "email_verify");
  if (!userId) return false;
  await db.update(schema.users).set({ emailVerifiedAt: sql`coalesce(${schema.users.emailVerifiedAt}, now())` }).where(eq(schema.users.id, userId));
  return true;
}

export async function isEmailVerified(userId: string): Promise<boolean> {
  const [u] = await db.select({ at: schema.users.emailVerifiedAt }).from(schema.users).where(eq(schema.users.id, userId)).limit(1);
  return !!u?.at;
}
