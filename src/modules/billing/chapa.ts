import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Chapa (https://developer.chapa.co) — Ethiopian gateway: Telebirr, CBE Birr, cards.
 * We never trust redirects or webhooks on their own: both only trigger a server-side
 * verify call, and an order is paid only if amount, currency and reference match.
 *
 * ⚠ The verify response shape below is taken from Chapa's published examples and SDKs;
 * confirm it with sandbox keys before launch (docs/PAYMENTS.md).
 */
export type ChapaConfig = { secretKey: string; webhookSecret?: string; baseUrl?: string };
type Fetch = typeof fetch;

export type ChapaVerifyResult =
  | { ok: true; reference: string; amountSantim: number; currency: string; raw: unknown }
  | { ok: false; reason: string; raw?: unknown };

export class ChapaProvider {
  constructor(
    private cfg: ChapaConfig,
    private http: Fetch = fetch,
  ) {}

  private get base() {
    return (this.cfg.baseUrl ?? "https://api.chapa.co").replace(/\/$/, "");
  }

  async initialize(input: {
    txRef: string;
    amountSantim: number;
    email: string;
    firstName: string;
    lastName: string;
    returnUrl: string;
    callbackUrl: string;
    title: string;
  }): Promise<{ checkoutUrl: string }> {
    const res = await this.http(`${this.base}/v1/transaction/initialize`, {
      method: "POST",
      headers: { Authorization: `Bearer ${this.cfg.secretKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        amount: (input.amountSantim / 100).toFixed(2),
        currency: "ETB",
        email: input.email,
        first_name: input.firstName,
        last_name: input.lastName,
        tx_ref: input.txRef,
        return_url: input.returnUrl,
        callback_url: input.callbackUrl,
        // Chapa limits title length; keep it short and ASCII-safe.
        customization: { title: input.title.slice(0, 16), description: "Wedding package" },
      }),
      signal: AbortSignal.timeout(15_000),
    });
    const json = (await res.json().catch(() => ({}))) as { status?: string; data?: { checkout_url?: string }; message?: unknown };
    if (!res.ok || json.status !== "success" || !json.data?.checkout_url) {
      throw new Error(`Chapa initialize failed (${res.status}): ${JSON.stringify(json.message ?? json).slice(0, 300)}`);
    }
    return { checkoutUrl: json.data.checkout_url };
  }

  /** Asks Chapa whether a transaction really succeeded. */
  async verify(txRef: string): Promise<ChapaVerifyResult> {
    const res = await this.http(`${this.base}/v1/transaction/verify/${encodeURIComponent(txRef)}`, {
      headers: { Authorization: `Bearer ${this.cfg.secretKey}` },
      signal: AbortSignal.timeout(15_000),
    });
    const json = (await res.json().catch(() => null)) as {
      status?: string;
      data?: { status?: string; tx_ref?: string; amount?: number | string; currency?: string; reference?: string };
    } | null;
    if (!res.ok || !json) return { ok: false, reason: `http_${res.status}`, raw: json };
    const d = json.data;
    if (json.status !== "success" || d?.status !== "success") return { ok: false, reason: "not_successful", raw: json };
    if (d.tx_ref !== txRef) return { ok: false, reason: "tx_ref_mismatch", raw: json };
    const amountSantim = Math.round(Number(d.amount) * 100);
    if (!Number.isFinite(amountSantim)) return { ok: false, reason: "bad_amount", raw: json };
    return { ok: true, reference: String(d.reference ?? txRef), amountSantim, currency: String(d.currency ?? ""), raw: json };
  }

  /**
   * First-pass filter for webhooks. Chapa documents two headers; accept either:
   * x-chapa-signature = HMAC-SHA256(body, secret); chapa-signature = HMAC-SHA256(secret, secret).
   * Verification via verify() is still required before anything is marked paid.
   */
  isSignedWebhook(rawBody: string, headers: Headers): boolean {
    const secret = this.cfg.webhookSecret;
    if (!secret) return false;
    const hmac = (msg: string) => createHmac("sha256", secret).update(msg).digest("hex");
    const eq = (a: string, b: string | null) => !!b && a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
    return eq(hmac(rawBody), headers.get("x-chapa-signature")) || eq(hmac(secret), headers.get("chapa-signature"));
  }
}
