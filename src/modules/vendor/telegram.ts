import "server-only";

/**
 * Minimal Telegram Bot API client for vendor notifications.
 *
 * Setup (see docs/VENDORS.md): create a bot with @BotFather, set TELEGRAM_BOT_TOKEN and
 * TELEGRAM_BOT_USERNAME, pick a random TELEGRAM_WEBHOOK_SECRET, then register the webhook
 * (https://<APP_URL>/api/v1/telegram/webhook) with that secret. Without a token, everything
 * here is a no-op and vendors simply see requests in their dashboard.
 */

const apiBase = () => process.env.TELEGRAM_API_BASE ?? "https://api.telegram.org";

export const telegramEnabled = () => !!process.env.TELEGRAM_BOT_TOKEN && !!process.env.TELEGRAM_BOT_USERNAME;
export const telegramBotUsername = () => process.env.TELEGRAM_BOT_USERNAME ?? "";

/** Sends a plain-text message. Never throws: a failed notification must not fail the request. */
export async function sendTelegram(chatId: string, text: string): Promise<boolean> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return false;
  try {
    const res = await fetch(`${apiBase()}/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text, disable_web_page_preview: true }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) console.error("telegram sendMessage failed", res.status);
    return res.ok;
  } catch (e) {
    console.error("telegram sendMessage error", e);
    return false;
  }
}

/** Constant-time check of the X-Telegram-Bot-Api-Secret-Token header. */
export function isTelegramWebhookAuthorized(header: string | null): boolean {
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (!secret || !header || header.length !== secret.length) return false;
  let diff = 0;
  for (let i = 0; i < secret.length; i++) diff |= secret.charCodeAt(i) ^ header.charCodeAt(i);
  return diff === 0;
}
