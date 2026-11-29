import { expect, test } from "@playwright/test";
import postgres from "postgres";

/**
 * Runs against a second server started with PAYMENTS_REQUIRED=true and
 * MANUAL_PAYMENT_TELEBIRR set (see docs/SETUP.md, "payments e2e").
 */
const PAID_BASE = process.env.E2E_PAID_BASE_URL ?? "http://localhost:3001";
test.use({ baseURL: PAID_BASE });

const REF = `CJK${Date.now().toString(36).toUpperCase()}`;

test("publish needs a package → manual Telebirr → admin approves → publish works", async ({ page, browser }) => {
  test.skip(test.info().project.name !== "desktop", "one device is enough for the payment flow");
  const id = Date.now();
  await page.goto("/en/register");
  await page.getByLabel("Your full name").fill("Paying Couple");
  await page.getByLabel("Email").fill(`pay-${id}@example.com`);
  await page.getByLabel("Password").fill("a good long password");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByLabel("Bride's name").fill("Eden");
  await page.getByLabel("Groom's name").fill("Kaleb");
  await page.getByLabel("Wedding date (Gregorian)").fill("2027-06-12");
  await page.getByRole("button", { name: "Continue to the editor" }).click();
  await page.locator("[data-editor-ready]").waitFor();
  const editorUrl = page.url();

  // Publish goes to checkout
  await page.getByRole("link", { name: "Publish" }).click();
  await expect(page.getByRole("heading", { name: "Choose your package" })).toBeVisible();
  await page.getByRole("radio", { name: /Essential/ }).click();
  await page.getByRole("button", { name: "Continue to payment" }).click();
  await expect(page.getByRole("heading", { name: "Pay by Telebirr" })).toBeVisible();
  await expect(page.getByText(/Send ETB\s?1,499 by Telebirr to 0911000000/)).toBeVisible();
  await page.getByLabel("Telebirr transaction ID").fill("ABC-12");
  await page.getByRole("button", { name: "Submit for verification" }).click();
  await expect(page.getByText(/doesn't look like a Telebirr transaction ID/)).toBeVisible();
  await page.getByLabel("Telebirr transaction ID").fill(REF);
  await page.getByRole("button", { name: "Submit for verification" }).click();
  await expect(page.getByText(/We're checking your payment/)).toBeVisible();

  // An admin approves it
  const adminEmail = `admin-${id}@example.com`;
  const ctx = await browser.newContext({ baseURL: PAID_BASE });
  const admin = await ctx.newPage();
  await admin.goto("/en/register");
  await admin.getByLabel("Your full name").fill("Platform Admin");
  await admin.getByLabel("Email").fill(adminEmail);
  await admin.getByLabel("Password").fill("a good long password");
  await admin.getByRole("button", { name: "Create account" }).click();
  await expect(admin).toHaveURL(/weddings\/new/);
  const sql = postgres(process.env.DATABASE_URL ?? "postgres://postgres@localhost:5432/wedding", { max: 1 });
  await sql`update users set role = 'admin' where email = ${adminEmail}`;
  await sql.end();
  await admin.goto("/en/admin?tab=orders");
  const row = admin.getByRole("row", { name: new RegExp(REF) });
  await expect(row).toContainText("awaiting_verification");
  admin.on("dialog", (d) => d.accept());
  await row.getByRole("button", { name: "Approve payment" }).click();
  await expect(admin.getByRole("row", { name: new RegExp(REF) })).toContainText("paid");
  await admin.goto("/en/admin?tab=audit");
  await expect(admin.getByText("payment.manual.approve").first()).toBeVisible();
  await ctx.close();

  // The couple can publish now, and has a receipt
  await page.goto(editorUrl);
  await page.locator("[data-editor-ready]").waitFor();
  await page.getByRole("button", { name: "Publish" }).first().click();
  await page.getByRole("dialog").getByRole("button", { name: "Publish" }).click();
  await expect(page.getByText("Your wedding page is live")).toBeVisible();
  await page.goto("/en/dashboard/billing");
  await page.getByRole("link", { name: "Receipt" }).click();
  await expect(page.getByRole("heading", { name: "Payment receipt" })).toBeVisible();
  await expect(page.getByText(`Telebirr · ${REF}`)).toBeVisible();
});

test("non-admins get a 404 for the admin area", async ({ page }) => {
  test.skip(test.info().project.name !== "desktop", "one device is enough");
  await page.goto("/en/register");
  await page.getByLabel("Your full name").fill("Curious Couple");
  await page.getByLabel("Email").fill(`curious-${Date.now()}@example.com`);
  await page.getByLabel("Password").fill("a good long password");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/weddings\/new/);
  await page.goto("/en/admin?tab=orders");
  await expect(page.getByText("Page not found.")).toBeVisible();
  await expect(page.getByText("awaiting_verification")).toHaveCount(0);
});
