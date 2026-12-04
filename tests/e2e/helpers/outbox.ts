import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

/**
 * Reads emails the e2e servers wrote to EMAIL_OUTBOX_DIR (no SMTP in tests) and returns the
 * first link in the newest one to `to` whose subject matches.
 */
export const OUTBOX = process.env.EMAIL_OUTBOX_DIR ?? "/tmp/e2e-outbox";

export async function emailLink(to: string, subject: RegExp, timeoutMs = 10_000): Promise<string> {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    const files = (await readdir(OUTBOX).catch(() => [] as string[])).filter((f) => f.endsWith(".json")).sort().reverse();
    for (const f of files) {
      const mail = JSON.parse(await readFile(path.join(OUTBOX, f), "utf8")) as { to: string; subject: string; text: string };
      if (mail.to.toLowerCase() === to.toLowerCase() && subject.test(mail.subject)) {
        const link = mail.text.match(/https?:\/\/\S+/)?.[0];
        if (link) return new URL(link).pathname + new URL(link).search;
      }
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`No email to ${to} matching ${subject}`);
}
