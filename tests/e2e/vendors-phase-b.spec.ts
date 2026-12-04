import { expect, test, type Page } from "@playwright/test";
import postgres from "postgres";
import { emailLink } from "./helpers/outbox";

/**
 * Vendor Phase B on the payments-on server (port 3001): founding period → buy Featured by
 * Telebirr → admin confirms → Featured badge; busy calendar day seen by a couple; a booked
 * couple reviews after the wedding; the vendor replies.
 */
test.use({ baseURL: "http://localhost:3001" });

const sqlClient = () => postgres(process.env.DATABASE_URL ?? "postgres://postgres@localhost:5432/wedding", { max: 1 });

async function register(page: Page, name: string, email: string, next?: string) {
  await page.goto(`/en/register${next ? `?next=${encodeURIComponent(next)}` : ""}`);
  await page.getByLabel("Your full name").fill(name);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("a good long password");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL(/\/en\/dashboard\//);
}

test("plans, calendar and reviews", async ({ page, browser }, info) => {
  test.setTimeout(120_000);
  const sharp = (await import("sharp")).default;
  const photo = (c: string) => sharp({ create: { width: 900, height: 700, channels: 3, background: c } }).jpeg().toBuffer();
  const id = `${info.project.name}-${Date.now()}`;
  const business = `Lalibela Cars ${id.slice(-6)}`;
  const sql = sqlClient();

  // A future day for the calendar: the 15th of next month.
  const now = new Date();
  const next = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 15));
  const busyDay = next.toISOString().slice(0, 10);

  // ── Vendor lists and is approved ───────────────────────────────────────────
  await register(page, "Dawit Bekele", `pb-vendor-${id}@example.com`, "/en/dashboard/business");
  await page.goto(await emailLink(`pb-vendor-${id}@example.com`, /Confirm your email/));
  await page.goto("/en/dashboard/business");
  await page.getByLabel("Business name").fill(business);
  await page.getByLabel("Category").selectOption("cars");
  await page.getByLabel("Phone").fill("0911 778899");
  await page.getByRole("button", { name: "Create my listing" }).click();
  await expect(page.getByRole("heading", { level: 1, name: business })).toBeVisible();
  await page.getByLabel("These photos show our own work").check();
  await page.locator("#vendor-photos").setInputFiles(
    await Promise.all(["#222", "#444", "#666"].map(async (c, i) => ({ name: `${i}.jpg`, mimeType: "image/jpeg", buffer: await photo(c) }))),
  );
  await expect(page.getByText("3 of 15.")).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Send for review" }).click();
  await expect(page.getByText("Waiting for review ·")).toBeVisible();

  const adminEmail = `pb-admin-${id}@example.com`;
  const adminCtx = await browser.newContext({ baseURL: "http://localhost:3001" });
  const admin = await adminCtx.newPage();
  await register(admin, "Admin", adminEmail);
  await sql`update users set role = 'admin' where email = ${adminEmail}`;
  admin.on("dialog", (d) => d.accept());
  await admin.goto("/en/admin?tab=vendors");
  await admin.getByRole("row", { name: new RegExp(business) }).getByRole("button", { name: "Approve" }).click();
  await expect(admin.getByRole("row", { name: new RegExp(business) })).toContainText("Live");

  // ── Plan: founding period, then buy Featured by Telebirr ───────────────────
  await page.goto("/en/dashboard/business/plan");
  await expect(page.getByText(/Founding vendor: listed free until/)).toBeVisible();
  await page.getByRole("radio", { name: /Featured/ }).click();
  await page.getByText("Pay by Telebirr transfer").click();
  await page.getByRole("button", { name: "Continue to payment" }).click();
  await expect(page.getByRole("heading", { name: "Pay by Telebirr" })).toBeVisible();
  await expect(page.getByText(/ETB.?1,500/)).toBeVisible();
  await page.getByLabel("Telebirr transaction ID").fill(`TB${Date.now().toString(36).toUpperCase()}`);
  await page.getByRole("button", { name: "Submit for verification" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Your plan starts" })).toBeVisible();

  await admin.goto("/en/admin?tab=orders");
  await admin.getByRole("row", { name: new RegExp(business) }).getByRole("button", { name: "Approve payment" }).click();
  await expect(admin.getByRole("row", { name: new RegExp(business) })).toContainText("paid");
  await adminCtx.close();

  await page.goto("/en/dashboard/business/plan");
  await expect(page.getByText(/Featured until/)).toBeVisible();
  await page.goto("/en/vendors?category=cars");
  const card = page.getByRole("link", { name: new RegExp(business) });
  await expect(card).toContainText("Featured");

  // ── Calendar: mark the day busy ────────────────────────────────────────────
  await page.goto("/en/dashboard/business/calendar");
  await page.getByRole("button", { name: "Next month" }).click();
  await page.getByRole("button", { name: busyDay, exact: true }).click();
  await expect(page.getByRole("button", { name: `${busyDay} · Busy` })).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await page.getByRole("button", { name: "Next month" }).click();
  await expect(page.getByRole("button", { name: `${busyDay} · Busy` })).toBeVisible();

  // ── Couple on that date sees "busy"; the date filter hides the vendor ──────
  const coupleCtx = await browser.newContext({ baseURL: "http://localhost:3001" });
  const couple = await coupleCtx.newPage();
  await register(couple, "Meron Haile", `pb-couple-${id}@example.com`);
  await couple.getByLabel("Bride's name").fill("Meron");
  await couple.getByLabel("Groom's name").fill("Natnael");
  await couple.getByLabel("Wedding date (Gregorian)").fill(busyDay);
  await couple.getByRole("button", { name: "Continue to the editor" }).click();
  await couple.locator("[data-editor-ready]").waitFor();
  const weddingId = couple.url().split("/").pop()!;

  await couple.goto(`/en/vendors?category=cars&date=${busyDay}`);
  await expect(couple.getByRole("link", { name: new RegExp(business) })).toHaveCount(0);
  await couple.goto(`/en/vendors?category=cars`);
  await couple.getByRole("link", { name: new RegExp(business) }).click();
  await expect(couple.getByText(/Marked busy on your date/).filter({ visible: true })).toBeVisible();
  await couple.getByRole("button", { name: "Save to my wedding" }).click();
  await expect(couple.getByText("Saved to your wedding")).toBeVisible();

  // ── Booked, wedding happened → review; vendor replies ──────────────────────
  await couple.goto(`/en/dashboard/weddings/${weddingId}/vendors`);
  await couple.getByRole("button", { name: "Mark as booked" }).click();
  await expect(couple.getByRole("heading", { name: /Booked/ })).toBeVisible();
  await sql`update weddings set config = jsonb_set(config, '{date}', '"2025-02-01"') where id = ${weddingId}`;
  await couple.reload();
  await couple.getByRole("button", { name: /Write a review/ }).click();
  await couple.getByLabel("5 stars").check({ force: true });
  await couple.getByLabel("Your review").fill("On time, beautiful car, very respectful driver.");
  await couple.getByRole("button", { name: "Post review" }).click();
  // The tab refreshes and shows the saved review in place of the form.
  await expect(couple.getByText("Your review:").filter({ visible: true })).toBeVisible();
  await expect(couple.getByRole("img", { name: "5 stars" }).filter({ visible: true })).toBeVisible();

  await page.goto("/en/dashboard/business/reviews");
  await expect(page.getByText("On time, beautiful car")).toBeVisible();
  await page.getByLabel("Public reply").fill("Thank you Meron, congratulations!");
  await page.getByRole("button", { name: "Post reply" }).click();
  await expect(page.getByText("Your reply")).toBeVisible();

  const anon = await browser.newPage({ baseURL: "http://localhost:3001" });
  await anon.goto("/en/vendors?category=cars");
  await anon.getByRole("link", { name: new RegExp(business) }).click();
  const reviews = anon.getByRole("region", { name: /Reviews/ });
  await expect(reviews).toContainText("Verified booking");
  await expect(reviews).toContainText("Thank you Meron, congratulations!");
  await expect(anon.getByText(/5\.0 out of 5 · 1 review$/).first()).toBeVisible();

  await anon.close();
  await coupleCtx.close();
  await sql.end();
});
