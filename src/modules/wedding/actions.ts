"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { isLocale } from "@/lib/i18n";
import { clientIp } from "@/lib/request";
import { audit } from "@/modules/audit";
import { currentUser } from "@/modules/identity";
import { PaymentRequiredError } from "@/modules/billing/service";
import { WeddingNotFoundError, createWedding, createWeddingSchema, deleteWedding, setPublished, updateWedding, updateWeddingSchema } from "./service";

async function actor() {
  const user = await currentUser();
  if (!user) throw new Error("Not signed in");
  return user;
}

export type CreateWeddingState = { error?: "invalid" | "generic"; fields?: Record<string, true> };

export async function createWeddingAction(_: CreateWeddingState, form: FormData): Promise<CreateWeddingState> {
  const l = form.get("locale");
  const locale = isLocale(l) ? l : "en";
  const user = await currentUser();
  if (!user) redirect(`/${locale}/login`);

  const parsed = createWeddingSchema.safeParse({
    brideName: form.get("brideName"),
    groomName: form.get("groomName"),
    date: form.get("date"),
    templateKey: form.get("templateKey"),
    locale,
  });
  if (!parsed.success) {
    return { error: "invalid", fields: Object.fromEntries(Object.keys(parsed.error.flatten().fieldErrors).map((k) => [k, true])) };
  }
  const { id } = await createWedding(user, parsed.data);
  await audit({ actorId: user.id, action: "wedding.create", targetType: "wedding", targetId: id, ip: await clientIp() });
  redirect(`/${locale}/dashboard/weddings/${id}`);
}

export type SaveResult =
  | { ok: true; savedAt: string }
  | { ok: false; error: "invalid"; issues: Array<{ path: string; message: string }> }
  | { ok: false; error: "notFound" | "generic" };

/** Autosave endpoint for the editor. */
export async function saveWeddingAction(weddingId: string, payload: unknown): Promise<SaveResult> {
  try {
    const user = await actor();
    const check = updateWeddingSchema.safeParse(payload);
    if (!check.success) {
      return {
        ok: false,
        error: "invalid",
        issues: check.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
      };
    }
    const row = await updateWedding(user, weddingId, check.data);
    return { ok: true, savedAt: (row?.updatedAt ?? new Date()).toISOString() };
  } catch (e) {
    if (e instanceof WeddingNotFoundError) return { ok: false, error: "notFound" };
    console.error(e);
    return { ok: false, error: "generic" };
  }
}

export async function deleteWeddingAction(weddingId: string, locale: string) {
  const user = await actor();
  await deleteWedding(user, weddingId);
  await audit({ actorId: user.id, action: "wedding.delete", targetType: "wedding", targetId: weddingId, ip: await clientIp() });
  redirect(`/${isLocale(locale) ? locale : "en"}/dashboard`);
}

export async function setPublishedAction(weddingId: string, published: boolean): Promise<{ ok: boolean; reason?: string }> {
  try {
    const user = await actor();
    await setPublished(user, weddingId, published);
    await audit({
      actorId: user.id,
      action: published ? "wedding.publish" : "wedding.unpublish",
      targetType: "wedding",
      targetId: weddingId,
      ip: await clientIp(),
    });
    refresh();
    return { ok: true };
  } catch (e) {
    if (e instanceof PaymentRequiredError) return { ok: false, reason: e.message };
    if (!(e instanceof WeddingNotFoundError)) console.error(e);
    return { ok: false };
  }
}
