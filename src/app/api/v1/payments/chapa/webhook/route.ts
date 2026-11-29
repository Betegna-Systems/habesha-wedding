import { ChapaProvider } from "@/modules/billing/chapa";
import { billingConfig, confirmChapaPayment } from "@/modules/billing/service";

/**
 * Chapa webhook (POST) and callback (GET ?trx_ref=). Neither is trusted on its own:
 * both only trigger confirmChapaPayment, which asks Chapa's verify API.
 */
export async function POST(request: Request) {
  const cfg = billingConfig().chapa;
  if (!cfg) return new Response("Not configured", { status: 404 });
  const raw = await request.text();
  if (!new ChapaProvider(cfg).isSignedWebhook(raw, request.headers)) return new Response("Bad signature", { status: 401 });
  let txRef = "";
  try {
    txRef = String((JSON.parse(raw) as { tx_ref?: string }).tx_ref ?? "");
  } catch {
    return new Response("Bad payload", { status: 400 });
  }
  if (txRef) await confirmChapaPayment(txRef);
  return new Response("ok");
}

export async function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const txRef = q.get("trx_ref") ?? q.get("tx_ref");
  if (txRef && /^hw-[a-z0-9-]{8,40}$/.test(txRef)) await confirmChapaPayment(txRef);
  return new Response("ok");
}
