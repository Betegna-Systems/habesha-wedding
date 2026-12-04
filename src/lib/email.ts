import "server-only";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { createTransport, type Transporter } from "nodemailer";

/**
 * Outgoing email over plain SMTP, so any provider works (Resend, Brevo, Mailgun, Gmail, …):
 *   SMTP_URL=smtps://user:password@smtp.example.com:465
 *   EMAIL_FROM="Selamta <hello@example.com>"
 *
 * Without SMTP_URL (development, tests), each message is written as JSON to EMAIL_OUTBOX_DIR
 * (default ./.data/outbox) and its links are printed to the server log, so you can click them.
 */

export type Email = { to: string; subject: string; text: string; html: string };

let transport: Transporter | null = null;

export const emailConfigured = () => !!process.env.SMTP_URL;

export async function sendEmail(mail: Email): Promise<void> {
  const from = process.env.EMAIL_FROM ?? "Selamta <no-reply@localhost>";
  if (process.env.SMTP_URL) {
    transport ??= createTransport(process.env.SMTP_URL);
    await transport.sendMail({ from, ...mail });
    return;
  }
  if (process.env.NODE_ENV === "production") {
    console.error("SMTP_URL is not set: email to %s was not sent (%s)", mail.to, mail.subject);
  }
  const dir = process.env.EMAIL_OUTBOX_DIR ?? path.join(process.cwd(), ".data", "outbox");
  await mkdir(dir, { recursive: true });
  const file = path.join(dir, `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.json`);
  await writeFile(file, JSON.stringify({ from, ...mail, sentAt: new Date().toISOString() }, null, 2));
  const links = mail.text.match(/https?:\/\/\S+/g) ?? [];
  console.info(`[email outbox] to=${mail.to} subject="${mail.subject}"${links.length ? `\n  ${links.join("\n  ")}` : ""}`);
}

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** One plain, mobile-friendly layout for every transactional email: heading, text, one button. */
export function simpleEmail(opts: { to: string; subject: string; heading: string; body: string[]; button: { label: string; url: string }; footer: string; lang: string }): Email {
  const text = [opts.heading, "", ...opts.body, "", `${opts.button.label}: ${opts.button.url}`, "", opts.footer].join("\n");
  const html = `<!doctype html><html lang="${opts.lang}"><body style="margin:0;background:#FAF7F2;font-family:Arial,'Noto Sans Ethiopic',sans-serif;color:#2B2826">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" style="max-width:520px;background:#ffffff;border:1px solid #E8E1D6;border-radius:12px" cellpadding="0" cellspacing="0"><tr><td style="padding:32px">
<h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;color:#641C35">${escape(opts.heading)}</h1>
${opts.body.map((p) => `<p style="margin:0 0 14px;font-size:16px;line-height:1.6">${escape(p)}</p>`).join("")}
<p style="margin:24px 0"><a href="${escape(opts.button.url)}" style="display:inline-block;background:#641C35;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:8px;font-weight:bold">${escape(opts.button.label)}</a></p>
<p style="margin:0;font-size:13px;line-height:1.5;color:#6B6762;word-break:break-all">${escape(opts.button.url)}</p>
</td></tr></table>
<p style="margin:16px 0 0;font-size:12px;color:#6B6762">${escape(opts.footer)}</p>
</td></tr></table></body></html>`;
  return { to: opts.to, subject: opts.subject, text, html };
}
