import { z } from "zod";
import { rateLimit } from "@/lib/rate-limit";
import { getTranslator } from "@/lib/i18n";
import { isTelegramWebhookAuthorized, sendTelegram } from "@/modules/vendor/telegram";
import { linkTelegramChat } from "@/modules/vendor/service";

const updateSchema = z.object({
  message: z
    .object({
      chat: z.object({ id: z.union([z.number(), z.string()]) }),
      text: z.string().max(4096).optional(),
      from: z.object({ language_code: z.string().optional() }).optional(),
    })
    .optional(),
});

/**
 * Telegram bot webhook. The only command we act on is "/start <code>" from a vendor's
 * "Connect Telegram" link. Telegram retries non-2xx responses, so we answer 200 for anything
 * we simply ignore.
 */
export async function POST(request: Request) {
  if (!isTelegramWebhookAuthorized(request.headers.get("x-telegram-bot-api-secret-token"))) {
    return Response.json({ error: "forbidden" }, { status: 403 });
  }
  const parsed = updateSchema.safeParse(await request.json().catch(() => null));
  const msg = parsed.success ? parsed.data.message : undefined;
  if (!msg?.text) return Response.json({ ok: true });

  const chatId = String(msg.chat.id);
  if (!(await rateLimit(`tg:${chatId}`, 20, 3600))) return Response.json({ ok: true });
  const t = getTranslator(msg.from?.language_code === "am" ? "am" : "en");
  const match = /^\/start(?:@\w+)?\s+([A-Za-z0-9_-]{16,64})\s*$/.exec(msg.text);
  if (match) {
    const name = await linkTelegramChat(match[1], chatId);
    await sendTelegram(chatId, name ? t("vendors.tgLinked", { name }) : t("vendors.tgBadLink"));
  } else if (msg.text.startsWith("/start")) {
    await sendTelegram(chatId, t("vendors.tgHello"));
  }
  return Response.json({ ok: true });
}
