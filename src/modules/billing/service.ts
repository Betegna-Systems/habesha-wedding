import "server-only";
import { randomBytes } from "node:crypto";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { newId } from "@/lib/crypto";
import { audit } from "@/modules/audit";
import { templateMeta, isTemplateKey } from "@/templates/registry";
import { assertWeddingAccess, WeddingNotFoundError, type Actor } from "@/modules/wedding/service";
import { ChapaProvider } from "./chapa";

/**
 * Payment settings come from the environment:
 * - PAYMENTS_REQUIRED: "true" makes publishing require a paid plan (default: true in production).
 * - CHAPA_SECRET_KEY / CHAPA_WEBHOOK_SECRET: enables online payment through Chapa.
 * - MANUAL_PAYMENT_TELEBIRR: a merchant/phone number; enables "pay by Telebirr, admin verifies".
 * - VENDOR_PAYMENTS_REQUIRED: "true" hides approved vendors whose listing time has run out.
 * - VENDOR_FOUNDING_DAYS: free listing days a vendor gets on first approval (default 90; 0 = none).
 */
export const billingConfig = () => ({
  required: process.env.PAYMENTS_REQUIRED ? process.env.PAYMENTS_REQUIRED === "true" : process.env.NODE_ENV === "production",
  chapa: process.env.CHAPA_SECRET_KEY ? { secretKey: process.env.CHAPA_SECRET_KEY, webhookSecret: process.env.CHAPA_WEBHOOK_SECRET, baseUrl: process.env.CHAPA_BASE_URL } : null,
  manualTelebirr: process.env.MANUAL_PAYMENT_TELEBIRR ?? null,
  appUrl: process.env.APP_URL ?? "http://localhost:3000",
  vendorRequired: process.env.VENDOR_PAYMENTS_REQUIRED === "true",
  foundingDays: Math.max(0, Number(process.env.VENDOR_FOUNDING_DAYS ?? 90) || 0),
});

let providerOverride: ChapaProvider | null = null;
/** Tests inject a provider with a fake HTTP client. */
export const setChapaProviderForTests = (p: ChapaProvider | null) => (providerOverride = p);
const chapa = () => {
  if (providerOverride) return providerOverride;
  const cfg = billingConfig().chapa;
  return cfg ? new ChapaProvider(cfg) : null;
};

export class PaymentRequiredError extends Error {}
export class BillingError extends Error {
  constructor(public code: "plan" | "provider" | "state" | "reference") {
    super(code);
  }
}

export async function listPlans({ includeInactive = false, audience = "wedding" }: { includeInactive?: boolean; audience?: "wedding" | "vendor" | "all" } = {}) {
  const rows = await db.select().from(schema.plans).orderBy(asc(schema.plans.sort));
  return rows.filter((p) => (includeInactive || p.active === 1) && (audience === "all" || p.audience === audience));
}

/**
 * The publish gate. Free while payments aren't required (development, pilots). Otherwise
 * the wedding needs a paid plan, and premium designs need a plan that includes them.
 */
export async function canPublish(wedding: { paidAt: Date | null; planId: string | null; templateKey: string }) {
  if (!billingConfig().required) return { ok: true as const };
  if (!wedding.paidAt || !wedding.planId) return { ok: false as const, reason: "unpaid" as const };
  const [plan] = await db.select({ features: schema.plans.features }).from(schema.plans).where(eq(schema.plans.id, wedding.planId));
  const premium = isTemplateKey(wedding.templateKey) && templateMeta[wedding.templateKey].tier === "premium";
  if (premium && !plan?.features.premiumTemplates) return { ok: false as const, reason: "premiumTemplate" as const };
  return { ok: true as const };
}

const newTxRef = () => `hw-${Date.now().toString(36)}-${randomBytes(6).toString("hex")}`;

export const checkoutSchema = z.object({ planCode: z.string().min(1).max(40), method: z.enum(["chapa", "manual"]) });

export async function createOrder(actor: Actor, weddingId: string, input: z.input<typeof checkoutSchema>) {
  await assertWeddingAccess(actor, weddingId, "owner");
  const { planCode, method } = checkoutSchema.parse(input);
  const cfg = billingConfig();
  if (method === "chapa" && !chapa()) throw new BillingError("provider");
  if (method === "manual" && !cfg.manualTelebirr) throw new BillingError("provider");
  const [plan] = await db
    .select()
    .from(schema.plans)
    .where(and(eq(schema.plans.code, planCode), eq(schema.plans.active, 1), eq(schema.plans.audience, "wedding")));
  if (!plan) throw new BillingError("plan");
  const order = { id: newId(), userId: actor.id, weddingId, planId: plan.id, amountSantim: plan.priceSantim, currency: plan.currency, provider: method, txRef: newTxRef() };
  await db.insert(schema.orders).values(order);
  return { ...order, plan };
}

/** A vendor buying listing time for their own (approved) listing. */
export async function createVendorOrder(actor: Actor, input: z.input<typeof checkoutSchema>) {
  const { planCode, method } = checkoutSchema.parse(input);
  const [vendor] = await db.select().from(schema.vendors).where(eq(schema.vendors.ownerId, actor.id)).limit(1);
  if (!vendor || vendor.status !== "approved" || vendor.isSample) throw new BillingError("state");
  const cfg = billingConfig();
  if (method === "chapa" && !chapa()) throw new BillingError("provider");
  if (method === "manual" && !cfg.manualTelebirr) throw new BillingError("provider");
  const [plan] = await db
    .select()
    .from(schema.plans)
    .where(and(eq(schema.plans.code, planCode), eq(schema.plans.active, 1), eq(schema.plans.audience, "vendor")));
  if (!plan) throw new BillingError("plan");
  const order = { id: newId(), userId: actor.id, vendorId: vendor.id, planId: plan.id, amountSantim: plan.priceSantim, currency: plan.currency, provider: method, txRef: newTxRef() };
  await db.insert(schema.orders).values(order);
  return { ...order, plan };
}

/** Starts a Chapa checkout and returns the hosted payment page URL. */
export async function startChapaCheckout(actor: Actor & { email: string; fullName: string }, orderId: string, locale: string) {
  const order = await orderForOwner(actor, orderId);
  if (order.provider !== "chapa" || order.status !== "pending") throw new BillingError("state");
  const provider = chapa();
  if (!provider) throw new BillingError("provider");
  const [first, ...rest] = actor.fullName.split(" ");
  const base = billingConfig().appUrl;
  const { checkoutUrl } = await provider.initialize({
    txRef: order.txRef,
    amountSantim: order.amountSantim,
    email: actor.email,
    firstName: first || "Guest",
    lastName: rest.join(" ") || "-",
    returnUrl: order.vendorId
      ? `${base}/${locale}/dashboard/business/plan/return?tx_ref=${order.txRef}`
      : `${base}/${locale}/dashboard/weddings/${order.weddingId}/checkout/return?tx_ref=${order.txRef}`,
    callbackUrl: `${base}/api/v1/payments/chapa/webhook`,
    title: order.vendorId ? "Vendor plan" : "Wedding",
  });
  return checkoutUrl;
}

/**
 * Called from the return page, the callback and the webhook. Asks Chapa, then marks paid
 * only if everything matches. Safe to call many times (idempotent).
 */
export async function confirmChapaPayment(txRef: string) {
  const [order] = await db.select().from(schema.orders).where(eq(schema.orders.txRef, txRef)).limit(1);
  if (!order || order.provider !== "chapa") return { status: "unknown" as const };
  if (order.status === "paid") return { status: "paid" as const, weddingId: order.weddingId };
  const provider = chapa();
  if (!provider) return { status: "unknown" as const };
  const v = await provider.verify(txRef);
  if (!v.ok) return { status: "pending" as const, weddingId: order.weddingId, reason: v.reason };
  if (v.currency !== order.currency || v.amountSantim < order.amountSantim) {
    await db.update(schema.orders).set({ status: "failed", updatedAt: new Date() }).where(eq(schema.orders.id, order.id));
    await audit({ actorId: null, action: "payment.mismatch", targetType: "order", targetId: order.id, details: { expected: order.amountSantim, got: v.amountSantim, currency: v.currency } });
    return { status: "failed" as const, weddingId: order.weddingId };
  }
  await markPaid(order.id, { provider: "chapa", providerRef: v.reference, amountSantim: v.amountSantim, raw: v.raw, verifiedBy: null });
  return { status: "paid" as const, weddingId: order.weddingId };
}

/** Manual Telebirr: the couple enters the transaction ID from their Telebirr SMS. */
export async function submitManualReference(actor: Actor, orderId: string, reference: string) {
  const ref = reference.trim().toUpperCase();
  if (!/^[A-Z0-9]{6,32}$/.test(ref)) throw new BillingError("reference");
  const order = await orderForOwner(actor, orderId);
  if (order.provider !== "manual" || !["pending", "awaiting_verification"].includes(order.status)) throw new BillingError("state");
  // One Telebirr transaction can only pay for one order (stops reusing a real receipt).
  const [reused] = await db
    .select({ id: schema.orders.id })
    .from(schema.orders)
    .where(and(eq(schema.orders.manualReference, ref), inArray(schema.orders.status, ["awaiting_verification", "paid"])))
    .limit(1);
  if (reused && reused.id !== orderId) throw new BillingError("reference");
  await db.update(schema.orders).set({ manualReference: ref, status: "awaiting_verification", updatedAt: new Date() }).where(eq(schema.orders.id, orderId));
}

/** Admin checks the Telebirr merchant statement, then approves or rejects. */
export async function reviewManualPayment(admin: Actor, orderId: string, approve: boolean) {
  if (admin.role !== "admin") throw new WeddingNotFoundError();
  const [order] = await db.select().from(schema.orders).where(eq(schema.orders.id, orderId)).limit(1);
  if (!order || order.provider !== "manual" || order.status !== "awaiting_verification" || !order.manualReference) throw new BillingError("state");
  if (approve) {
    await markPaid(order.id, { provider: "manual", providerRef: order.manualReference, amountSantim: order.amountSantim, raw: null, verifiedBy: admin.id });
  } else {
    await db.update(schema.orders).set({ status: "failed", updatedAt: new Date() }).where(eq(schema.orders.id, orderId));
  }
  await audit({ actorId: admin.id, action: approve ? "payment.manual.approve" : "payment.manual.reject", targetType: "order", targetId: orderId });
}

async function markPaid(orderId: string, p: { provider: string; providerRef: string; amountSantim: number; raw: unknown; verifiedBy: string | null }) {
  await db.transaction(async (tx) => {
    const [order] = await tx.select().from(schema.orders).where(eq(schema.orders.id, orderId)).for("update");
    if (!order || order.status === "paid") return; // already done (webhook + return page race)
    const now = new Date();
    await tx.insert(schema.payments).values({ id: newId(), orderId, provider: p.provider, providerRef: p.providerRef, amountSantim: p.amountSantim, raw: p.raw as object, verifiedAt: now, verifiedBy: p.verifiedBy });
    await tx.update(schema.orders).set({ status: "paid", updatedAt: now }).where(eq(schema.orders.id, orderId));
    if (order.weddingId) {
      await tx.update(schema.weddings).set({ paidAt: now, planId: order.planId, updatedAt: now }).where(eq(schema.weddings.id, order.weddingId));
    } else if (order.vendorId) {
      // Each purchase adds its days on top of any time still left (founding or earlier plans).
      const [plan] = await tx.select().from(schema.plans).where(eq(schema.plans.id, order.planId));
      const [v] = await tx.select().from(schema.vendors).where(eq(schema.vendors.id, order.vendorId)).for("update");
      const days = (plan?.durationDays ?? 30) * 86_400_000;
      const extend = (until: Date | null) => new Date(Math.max(now.getTime(), until?.getTime() ?? 0) + days);
      await tx
        .update(schema.vendors)
        .set({
          listedUntil: extend(v.listedUntil),
          ...(plan?.features.featured ? { featuredUntil: extend(v.featuredUntil) } : {}),
          updatedAt: now,
        })
        .where(eq(schema.vendors.id, order.vendorId));
    }
  });
  await audit({ actorId: p.verifiedBy, action: "payment.paid", targetType: "order", targetId: orderId, details: { provider: p.provider, ref: p.providerRef } });
}

async function orderForOwner(actor: Actor, orderId: string) {
  if (!z.uuid().safeParse(orderId).success) throw new WeddingNotFoundError();
  const [order] = await db.select().from(schema.orders).where(eq(schema.orders.id, orderId)).limit(1);
  if (!order) throw new WeddingNotFoundError();
  if (actor.role !== "admin" && order.userId !== actor.id) throw new WeddingNotFoundError();
  return order;
}

export async function getOrderForOwner(actor: Actor, orderId: string) {
  const order = await orderForOwner(actor, orderId);
  const [plan] = await db.select().from(schema.plans).where(eq(schema.plans.id, order.planId));
  const [payment] = await db.select().from(schema.payments).where(eq(schema.payments.orderId, order.id));
  return { order, plan, payment: payment ?? null };
}

export async function listOrdersForUser(actor: Actor) {
  return db
    .select({ order: schema.orders, planName: schema.plans.nameEn, planNameAm: schema.plans.nameAm, config: schema.weddings.config, vendorName: schema.vendors.name })
    .from(schema.orders)
    .innerJoin(schema.plans, eq(schema.plans.id, schema.orders.planId))
    .leftJoin(schema.weddings, eq(schema.weddings.id, schema.orders.weddingId))
    .leftJoin(schema.vendors, eq(schema.vendors.id, schema.orders.vendorId))
    .where(eq(schema.orders.userId, actor.id))
    .orderBy(desc(schema.orders.createdAt));
}

export async function listOrdersForAdmin(statuses?: Array<(typeof schema.orderStatus.enumValues)[number]>) {
  const q = db
    .select({ order: schema.orders, planName: schema.plans.nameEn, email: schema.users.email, slug: schema.weddings.slug, vendorSlug: schema.vendors.slug, vendorName: schema.vendors.name })
    .from(schema.orders)
    .innerJoin(schema.plans, eq(schema.plans.id, schema.orders.planId))
    .innerJoin(schema.users, eq(schema.users.id, schema.orders.userId))
    .leftJoin(schema.weddings, eq(schema.weddings.id, schema.orders.weddingId))
    .leftJoin(schema.vendors, eq(schema.vendors.id, schema.orders.vendorId))
    .orderBy(desc(schema.orders.createdAt))
    .limit(200);
  return statuses ? q.where(inArray(schema.orders.status, statuses)) : q;
}

export const planUpdateSchema = z.object({ priceEtb: z.coerce.number().min(0).max(1_000_000), active: z.boolean() });

export async function updatePlan(admin: Actor, planId: string, input: z.input<typeof planUpdateSchema>) {
  if (admin.role !== "admin") throw new WeddingNotFoundError();
  const d = planUpdateSchema.parse(input);
  await db.update(schema.plans).set({ priceSantim: Math.round(d.priceEtb * 100), active: d.active ? 1 : 0, updatedAt: new Date() }).where(eq(schema.plans.id, planId));
  await audit({ actorId: admin.id, action: "plan.update", targetType: "plan", targetId: planId, details: d });
}

export const formatEtb = (santim: number, locale: string) =>
  new Intl.NumberFormat(locale === "am" ? "am-ET" : "en-ET", { style: "currency", currency: "ETB", maximumFractionDigits: santim % 100 ? 2 : 0 }).format(santim / 100);
