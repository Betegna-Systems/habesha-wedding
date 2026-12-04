import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createHmac } from "node:crypto";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { registerUser } from "@/modules/identity/service";
import { createWedding, deleteWedding, getWeddingForActor, setPublished, updateWedding, WeddingNotFoundError } from "@/modules/wedding/service";
import { addGuests } from "@/modules/guest/service";
import { ChapaProvider } from "@/modules/billing/chapa";
import {
  BillingError,
  PaymentRequiredError,
  confirmChapaPayment,
  createOrder,
  reviewManualPayment,
  setChapaProviderForTests,
  startChapaCheckout,
  submitManualReference,
} from "@/modules/billing/service";

const u = () => Math.random().toString(36).slice(2, 10);
const couple = async () => ({ ...(await registerUser({ fullName: "Hana Tesfaye", email: `b-${u()}@example.com`, password: "long enough pw" })), role: "couple" as const });

/** A fake Chapa: records calls and answers verify() with whatever the test sets. */
function fakeChapa(verifyData: () => Record<string, unknown>) {
  const calls: string[] = [];
  const http = (async (url: string | URL, init?: RequestInit) => {
    calls.push(`${init?.method ?? "GET"} ${String(url)}`);
    if (String(url).endsWith("/initialize")) {
      return new Response(JSON.stringify({ status: "success", data: { checkout_url: "https://checkout.chapa.co/checkout/payment/abc" } }));
    }
    return new Response(JSON.stringify({ status: "success", data: verifyData() }));
  }) as typeof fetch;
  return { provider: new ChapaProvider({ secretKey: "CHASECK_TEST-x", webhookSecret: "whsec" }, http), calls };
}

let owner: Awaited<ReturnType<typeof couple>>;
let stranger: Awaited<ReturnType<typeof couple>>;
let admin: { id: string; role: "admin" };

beforeAll(async () => {
  // This file uses fixed payment references, so it can't rely on another file having cleared
  // the tables first (vitest may run files in any order).
  await db.execute(sql`truncate payments, orders cascade`);
  process.env.PAYMENTS_REQUIRED = "true";
  process.env.MANUAL_PAYMENT_TELEBIRR = "0911000000";
  owner = await couple();
  stranger = await couple();
  admin = { id: (await couple()).id, role: "admin" };
});
afterEach(() => setChapaProviderForTests(null));
afterAll(async () => {
  delete process.env.PAYMENTS_REQUIRED;
  delete process.env.MANUAL_PAYMENT_TELEBIRR;
  await db.$client.end();
});

const newWedding = async (templateKey = "habesha-gold") =>
  (await createWedding(owner, { brideName: "Hana", groomName: "Abel", date: "2027-01-23", templateKey })).id;

describe("publish gate", () => {
  it("blocks publishing until paid", async () => {
    const id = await newWedding();
    await expect(setPublished(owner, id, true)).rejects.toBeInstanceOf(PaymentRequiredError);
  });
});

describe("Chapa", () => {
  it("marks paid only after verify matches, once, and unlocks publishing", async () => {
    const id = await newWedding();
    let data: Record<string, unknown> = {};
    const fake = fakeChapa(() => data);
    setChapaProviderForTests(fake.provider);
    const order = await createOrder(owner, id, { planCode: "essential", method: "chapa" });
    data = { status: "pending", tx_ref: order.txRef, amount: "1499.00", currency: "ETB" };

    expect(await startChapaCheckout({ ...owner }, order.id, "en")).toContain("checkout.chapa.co");
    expect((await confirmChapaPayment(order.txRef)).status).toBe("pending");
    await expect(setPublished(owner, id, true)).rejects.toBeInstanceOf(PaymentRequiredError);

    data = { status: "success", tx_ref: order.txRef, amount: "1499.00", currency: "ETB", reference: "APxyz" };
    expect((await confirmChapaPayment(order.txRef)).status).toBe("paid");
    expect((await confirmChapaPayment(order.txRef)).status).toBe("paid"); // webhook + return page race
    const [{ n }] = await db.execute<{ n: number }>(`select count(*)::int as n from payments where order_id = '${order.id}'` as never);
    expect(n).toBe(1);
    await setPublished(owner, id, true);
  });

  it("refuses an underpayment or a different transaction", async () => {
    const id = await newWedding();
    let txRef = "";
    setChapaProviderForTests(fakeChapa(() => ({ status: "success", tx_ref: txRef, amount: "10.00", currency: "ETB" })).provider);
    const order = await createOrder(owner, id, { planCode: "celebration", method: "chapa" });
    txRef = order.txRef;
    expect((await confirmChapaPayment(order.txRef)).status).toBe("failed");
    await expect(setPublished(owner, id, true)).rejects.toBeInstanceOf(PaymentRequiredError);

    const o2 = await createOrder(owner, id, { planCode: "celebration", method: "chapa" });
    setChapaProviderForTests(fakeChapa(() => ({ status: "success", tx_ref: "someone-else", amount: "2999.00", currency: "ETB" })).provider);
    expect((await confirmChapaPayment(o2.txRef)).status).toBe("pending");
  });

  it("checks webhook signatures", () => {
    const { provider } = fakeChapa(() => ({}));
    const body = JSON.stringify({ event: "charge.success", tx_ref: "x" });
    const good = new Headers({ "x-chapa-signature": createHmac("sha256", "whsec").update(body).digest("hex") });
    expect(provider.isSignedWebhook(body, good)).toBe(true);
    expect(provider.isSignedWebhook(body + " ", good)).toBe(false);
    expect(provider.isSignedWebhook(body, new Headers())).toBe(false);
  });
});

describe("manual Telebirr", () => {
  it("waits for an admin, who can approve or reject", async () => {
    const id = await newWedding("orthodox-blessing");
    const order = await createOrder(owner, id, { planCode: "essential", method: "manual" });
    await expect(submitManualReference(owner, order.id, "x")).rejects.toBeInstanceOf(BillingError);
    await expect(submitManualReference(stranger, order.id, "ABC123XYZ")).rejects.toBeInstanceOf(WeddingNotFoundError);
    await submitManualReference(owner, order.id, "abc123xyz");
    await expect(reviewManualPayment(owner, order.id, true)).rejects.toBeInstanceOf(WeddingNotFoundError); // not an admin
    await reviewManualPayment(admin, order.id, true);
    expect((await getWeddingForActor(owner, id)).paidAt).toBeInstanceOf(Date);
    // Essential doesn't include premium designs.
    await expect(setPublished(owner, id, true)).rejects.toThrow("premiumTemplate");
    const w = await getWeddingForActor(owner, id);
    await updateWedding(owner, id, { templateKey: "habesha-gold", defaultLocale: "en", config: w.config });
    await setPublished(owner, id, true);
  });

  it("won't accept the same Telebirr transaction for two orders", async () => {
    const a = await createOrder(owner, await newWedding(), { planCode: "essential", method: "manual" });
    const b = await createOrder(owner, await newWedding(), { planCode: "essential", method: "manual" });
    await submitManualReference(owner, a.id, "DUPLICATE1");
    await expect(submitManualReference(owner, b.id, "duplicate1")).rejects.toBeInstanceOf(BillingError);
  });

  it("only lets the owner order for their wedding", async () => {
    const id = await newWedding();
    await expect(createOrder(stranger, id, { planCode: "royal", method: "manual" })).rejects.toBeInstanceOf(WeddingNotFoundError);
    await expect(createOrder(owner, id, { planCode: "nope", method: "manual" })).rejects.toBeInstanceOf(BillingError);
  });
});

describe("deleting a paid wedding", () => {
  it("wipes personal data but keeps the payment record", async () => {
    const id = await newWedding();
    await addGuests(owner, id, [{ name: "Private Guest", phone: "0911223344" }]);
    const order = await createOrder(owner, id, { planCode: "essential", method: "manual" });
    await submitManualReference(owner, order.id, "REF123456");
    await reviewManualPayment(admin, order.id, true);
    await deleteWedding(owner, id);
    await expect(getWeddingForActor(owner, id)).rejects.toBeInstanceOf(WeddingNotFoundError);
    const [g] = await db.execute<{ n: number }>(`select count(*)::int as n from guests where wedding_id = '${id}'` as never);
    expect(g.n).toBe(0);
    const [o] = await db.execute<{ status: string }>(`select status from orders where id = '${order.id}'` as never);
    expect(o.status).toBe("paid");
  });
});
