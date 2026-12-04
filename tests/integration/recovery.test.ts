import { afterAll, describe, expect, it } from "vitest";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { createSession, getSessionUser, registerUser, verifyCredentials } from "@/modules/identity/service";
import { isEmailVerified, isResetTokenValid, requestPasswordReset, resetPassword, sendVerificationEmail, verifyEmail } from "@/modules/identity/recovery";

const u = () => Math.random().toString(36).slice(2, 10);
const outbox = () => process.env.EMAIL_OUTBOX_DIR!;
async function lastTokenTo(email: string, kind: "reset-password" | "verify-email") {
  const files = (await readdir(outbox())).sort().reverse();
  for (const f of files) {
    const m = JSON.parse(await readFile(path.join(outbox(), f), "utf8"));
    if (m.to === email && m.text.includes(kind)) return new URL(m.text.match(/https?:\/\/\S+/)[0]).searchParams.get("token")!;
  }
  throw new Error("no email");
}
afterAll(async () => db.$client.end());

describe("password reset", () => {
  it("sends nothing for unknown emails", async () => {
    const before = (await readdir(outbox())).length;
    await requestPasswordReset(`nobody-${u()}@example.com`, "en");
    expect((await readdir(outbox())).length).toBe(before);
  });

  it("one-time, expiring links; the newest link replaces older ones; all sessions end; Amharic email", async () => {
    const email = `r-${u()}@example.com`;
    const user = await registerUser({ fullName: "Hana Tesfaye", email, password: "old password 123" });
    const s = await createSession(user.id, {});

    await requestPasswordReset(email.toUpperCase(), "am"); // case-insensitive lookup
    const first = await lastTokenTo(email, "reset-password");
    const mail = JSON.parse(await readFile(path.join(outbox(), (await readdir(outbox())).sort().reverse()[0]), "utf8"));
    expect(mail.subject).toBe("የይለፍ ቃልዎን ይቀይሩ");
    expect(mail.html).toContain(`/am/reset-password?token=${first}`);
    await requestPasswordReset(email, "en");
    const second = await lastTokenTo(email, "reset-password");
    expect(await isResetTokenValid(first)).toBe(false); // superseded
    expect(await resetPassword(first, "a new password 456")).toBeNull();

    await expect(resetPassword(second, "short")).rejects.toThrow();
    expect(await isResetTokenValid(second)).toBe(true); // a weak password doesn't burn the link
    expect(await resetPassword(second, "a new password 456")).toBe(user.id);
    expect(await resetPassword(second, "another password 789")).toBeNull(); // single use

    expect(await getSessionUser(s.token)).toBeNull();
    expect(await verifyCredentials(email, "old password 123")).toBeNull();
    expect(await verifyCredentials(email, "a new password 456")).not.toBeNull();
    expect(await isEmailVerified(user.id)).toBe(true);
  });

  it("expired links don't work", async () => {
    const email = `x-${u()}@example.com`;
    const user = await registerUser({ fullName: "Abel", email, password: "old password 123" });
    await requestPasswordReset(email, "en");
    const token = await lastTokenTo(email, "reset-password");
    await db.update(schema.authTokens).set({ expiresAt: new Date(Date.now() - 1000) }).where(eq(schema.authTokens.userId, user.id));
    expect(await resetPassword(token, "a new password 456")).toBeNull();
    expect(await resetPassword("garbage", "a new password 456")).toBeNull();
  });
});

describe("email verification", () => {
  it("new accounts start unverified; the link verifies once", async () => {
    const email = `v-${u()}@example.com`;
    const user = await registerUser({ fullName: "Saba", email, password: "long enough pw" }, "en");
    expect(await isEmailVerified(user.id)).toBe(false);
    await sendVerificationEmail(user, "en");
    const token = await lastTokenTo(email, "verify-email");
    expect(await verifyEmail(token)).toBe(true);
    expect(await verifyEmail(token)).toBe(false);
    expect(await isEmailVerified(user.id)).toBe(true);
  });
});
