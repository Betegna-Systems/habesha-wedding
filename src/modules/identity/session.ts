import "server-only";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { getSessionUser, type SessionUser } from "./service";

export const SESSION_COOKIE = "sid";

export async function setSessionCookie(token: string, expiresAt: Date) {
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function clearSessionCookie() {
  (await cookies()).delete(SESSION_COOKIE);
}

export async function readSessionToken(): Promise<string | undefined> {
  return (await cookies()).get(SESSION_COOKIE)?.value;
}

export async function currentUser(): Promise<SessionUser | null> {
  const token = await readSessionToken();
  // The session check compares expiry with the current time: mark this as request-time work
  // so Next never tries to prerender (or prefetch-render) past it.
  await connection();
  return getSessionUser(token);
}

/** For pages and actions that need a signed-in couple. Redirects to login otherwise. */
export async function requireUser(locale: string): Promise<SessionUser> {
  const user = await currentUser();
  if (!user) redirect(`/${locale}/login`);
  return user;
}

/** Admin pages: a non-admin gets a plain 404, so the admin area isn't advertised. */
export async function requireAdmin(locale: string): Promise<SessionUser> {
  const user = await requireUser(locale);
  if (user.role !== "admin") notFound();
  return user;
}
