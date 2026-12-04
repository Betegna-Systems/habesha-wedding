"use server";

import { redirect } from "next/navigation";
import { isLocale } from "@/lib/i18n";
import { rateLimit } from "@/lib/rate-limit";
import { clientIp, userAgent } from "@/lib/request";
import { audit } from "@/modules/audit";
import {
  EmailTakenError,
  createSession,
  deleteSession,
  loginSchema,
  registerSchema,
  registerUser,
  verifyCredentials,
} from "./service";
import { clearSessionCookie, currentUser, readSessionToken, setSessionCookie } from "./session";
import { isEmailVerified, newPasswordSchema, requestPasswordReset, resetPassword, sendVerificationEmail } from "./recovery";

export type AuthState = {
  error?: "invalidCredentials" | "emailTaken" | "rateLimited" | "generic";
  fieldErrors?: Partial<Record<"fullName" | "email" | "password", string>>;
  values?: { fullName?: string; email?: string };
};

const localeOf = (form: FormData) => {
  const l = form.get("locale");
  return isLocale(l) ? l : "en";
};

// Only allow redirects to our own dashboard and vendor pages, never to arbitrary URLs.
const SAFE_NEXT = /^\/(en|am)\/(dashboard(\/[\w\-/]*)?|vendors\/[a-z0-9-]{1,80})(\?[\w=&-]*)?$/;
const isSafeNext = (next: unknown): next is string => typeof next === "string" && SAFE_NEXT.test(next);
const safeNext = (form: FormData, locale: string) => {
  const next = form.get("next");
  return isSafeNext(next) ? next : `/${locale}/dashboard`;
};

export async function registerAction(_: AuthState, form: FormData): Promise<AuthState> {
  const locale = localeOf(form);
  const ip = await clientIp();
  const values = { fullName: String(form.get("fullName") ?? ""), email: String(form.get("email") ?? "") };
  if (!(await rateLimit(`register:${ip}`, 10, 3600))) return { error: "rateLimited", values };

  const parsed = registerSchema.safeParse({ ...values, password: form.get("password") });
  if (!parsed.success) {
    const f = parsed.error.flatten().fieldErrors;
    return {
      values,
      fieldErrors: { fullName: f.fullName?.[0], email: f.email?.[0], password: f.password?.[0] },
    };
  }
  try {
    const user = await registerUser({ ...parsed.data }, locale);
    const session = await createSession(user.id, { ip, userAgent: await userAgent() });
    await setSessionCookie(session.token, session.expiresAt);
    await audit({ actorId: user.id, action: "user.register", targetType: "user", targetId: user.id, ip });
    // A failed email must not fail sign-up: the dashboard banner offers "Send again".
    await sendVerificationEmail(user, locale).catch((e) => console.error("verification email failed", e));
  } catch (e) {
    if (e instanceof EmailTakenError) return { error: "emailTaken", values };
    console.error(e);
    return { error: "generic", values };
  }
  // Vendors (and couples who started from a vendor page) go back where they came from.
  if (isSafeNext(form.get("next"))) redirect(safeNext(form, locale));
  const template = String(form.get("template") ?? "");
  redirect(`/${locale}/dashboard/weddings/new${template ? `?template=${encodeURIComponent(template)}` : ""}`);
}

export async function loginAction(_: AuthState, form: FormData): Promise<AuthState> {
  const locale = localeOf(form);
  const ip = await clientIp();
  const values = { email: String(form.get("email") ?? "") };
  const parsed = loginSchema.safeParse({ email: values.email, password: form.get("password") });
  if (!parsed.success) return { error: "invalidCredentials", values };

  // Limit per IP and per account, so neither a single attacker nor a spread-out one can guess freely.
  const okIp = await rateLimit(`login-ip:${ip}`, 20, 900);
  const okAccount = await rateLimit(`login-acct:${parsed.data.email}`, 10, 900);
  if (!okIp || !okAccount) return { error: "rateLimited", values };

  const user = await verifyCredentials(parsed.data.email, parsed.data.password);
  if (!user) return { error: "invalidCredentials", values };
  const session = await createSession(user.id, { ip, userAgent: await userAgent() });
  await setSessionCookie(session.token, session.expiresAt);
  redirect(safeNext(form, locale));
}

export async function logoutAction(form: FormData) {
  const token = await readSessionToken();
  if (token) await deleteSession(token);
  await clearSessionCookie();
  redirect(`/${localeOf(form)}`);
}

// ── Forgotten password and email confirmation ────────────────────────────────

export type ForgotState = { status: "idle" };

/**
 * Always ends on the same "sent" page, whether or not the email has an account. A redirect (not
 * client state) so it also works before the page's JavaScript has loaded on a slow phone.
 */
export async function forgotPasswordAction(_: ForgotState, form: FormData): Promise<ForgotState> {
  const locale = localeOf(form);
  const email = String(form.get("email") ?? "").trim().toLowerCase().slice(0, 254);
  const ip = await clientIp();
  const okIp = await rateLimit(`forgot-ip:${ip}`, 10, 3600);
  const okEmail = await rateLimit(`forgot-email:${email}`, 3, 3600);
  if (okIp && okEmail && /^\S+@\S+\.\S+$/.test(email)) {
    await requestPasswordReset(email, locale).catch((e) => console.error("reset email failed", e));
  }
  redirect(`/${locale}/forgot-password?sent=1`);
}

export type ResetState = { error?: "invalid" | "weakPassword" | "rateLimited" };

export async function resetPasswordAction(_: ResetState, form: FormData): Promise<ResetState> {
  const locale = localeOf(form);
  const ip = await clientIp();
  if (!(await rateLimit(`reset-ip:${ip}`, 20, 3600))) return { error: "rateLimited" };
  const password = String(form.get("password") ?? "");
  if (!newPasswordSchema.safeParse(password).success) return { error: "weakPassword" };
  const userId = await resetPassword(String(form.get("token") ?? ""), password);
  if (!userId) return { error: "invalid" };
  const session = await createSession(userId, { ip, userAgent: await userAgent() });
  await setSessionCookie(session.token, session.expiresAt);
  await audit({ actorId: userId, action: "user.password_reset", targetType: "user", targetId: userId, ip });
  redirect(`/${locale}/reset-password?done=1`);
}

export async function resendVerificationAction(locale: string): Promise<{ ok: boolean }> {
  const user = await currentUser();
  if (!user) return { ok: false };
  if (await isEmailVerified(user.id)) return { ok: true };
  if (!(await rateLimit(`verify-send:${user.id}`, 3, 3600))) return { ok: false };
  try {
    await sendVerificationEmail(user, isLocale(locale) ? locale : "en");
    return { ok: true };
  } catch (e) {
    console.error(e);
    return { ok: false };
  }
}
