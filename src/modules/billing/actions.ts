"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { isLocale } from "@/lib/i18n";
import { currentUser } from "@/modules/identity";
import { BillingError, createOrder, createVendorOrder, reviewManualPayment, startChapaCheckout, submitManualReference, updatePlan } from "./service";

export type CheckoutState = { error?: "provider" | "plan" | "generic" };

export async function startCheckoutAction(_: CheckoutState, form: FormData): Promise<CheckoutState> {
  const l = form.get("locale");
  const locale = isLocale(l) ? l : "en";
  const user = await currentUser();
  if (!user) redirect(`/${locale}/login`);
  const weddingId = String(form.get("weddingId") ?? "");
  const forVendor = form.get("target") === "vendor";
  const input = { planCode: String(form.get("planCode") ?? ""), method: form.get("method") === "manual" ? ("manual" as const) : ("chapa" as const) };
  let target: string;
  try {
    const order = forVendor ? await createVendorOrder(user, input) : await createOrder(user, weddingId, input);
    target =
      order.provider === "chapa"
        ? await startChapaCheckout(user, order.id, locale)
        : forVendor
          ? `/${locale}/dashboard/business/plan?order=${order.id}`
          : `/${locale}/dashboard/weddings/${weddingId}/checkout?order=${order.id}`;
  } catch (e) {
    if (e instanceof BillingError) return { error: e.code === "plan" ? "plan" : "provider" };
    console.error(e);
    return { error: "generic" };
  }
  redirect(target);
}

export type ManualState = { status: "idle" | "submitted" | "error" };

export async function submitManualAction(_: ManualState, form: FormData): Promise<ManualState> {
  const user = await currentUser();
  if (!user) return { status: "error" };
  try {
    await submitManualReference(user, String(form.get("orderId") ?? ""), String(form.get("reference") ?? ""));
    refresh();
    return { status: "submitted" };
  } catch {
    return { status: "error" };
  }
}

export async function reviewManualAction(orderId: string, approve: boolean) {
  const user = await currentUser();
  if (!user || user.role !== "admin") return { ok: false };
  await reviewManualPayment(user, orderId, approve);
  refresh();
  return { ok: true };
}

export async function updatePlanAction(form: FormData) {
  const user = await currentUser();
  if (!user || user.role !== "admin") return;
  await updatePlan(user, String(form.get("planId")), { priceEtb: form.get("priceEtb") as string, active: form.get("active") === "on" });
  refresh();
}
