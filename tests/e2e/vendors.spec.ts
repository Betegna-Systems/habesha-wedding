import { expect, test, type Page } from "@playwright/test";
import postgres from "postgres";
import { emailLink } from "./helpers/outbox";

/**
 * Vendor marketplace, end to end:
 * a decor house lists itself → an admin approves it → a couple finds it, saves it and asks
 * for a quote → the vendor sees the request → the couple books it → it's credited on the
 * published wedding page.
 */

async function register(page: Page, name: string, email: string, next?: string) {
  await page.goto(`/en/register${next ? `?next=${encodeURIComponent(next)}` : ""}`);
  await page.getByLabel("Your full name").fill(name);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("a good long password");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL(/\/en\/dashboard\//);
}

test("vendor lists → admin approves → couple saves, asks for a quote, books → credited on the wedding page", async ({ page, browser }, info) => {
  const sharp = (await import("sharp")).default;
  const photo = (color: string) => sharp({ create: { width: 1200, height: 900, channels: 3, background: color } }).jpeg().toBuffer();
  const id = `${info.project.name}-${Date.now()}`;
  const business = `Meskel Decor ${id.slice(-6)}`;

  // ── 1. The vendor signs up straight into "My business" ────────────────────
  await register(page, "Meskerem Alemu", `vendor-${id}@example.com`, "/en/dashboard/business");
  await expect(page).toHaveURL(/\/en\/dashboard\/business$/);
  // Vendors confirm their email (the link from the sign-up email) before sending for review.
  await expect(page.getByText(/Please confirm your email/)).toBeVisible();
  await page.goto(await emailLink(`vendor-${id}@example.com`, /Confirm your email/));
  await expect(page.getByText("Thank you, your email is confirmed.")).toBeVisible();
  await page.goto("/en/dashboard/business");
  await expect(page.getByText(/Please confirm your email/)).toHaveCount(0);
  await page.getByLabel("Business name").fill(business);
  await page.getByLabel("Category").selectOption("decor");
  await page.getByLabel("Adama").check(); // Addis Ababa is pre-ticked
  await page.getByLabel("About your business").fill("Stage, table and car decor for Habesha weddings.");
  await page.getByLabel("Packages from (ETB)").fill("45,000");
  await page.getByLabel("Phone").fill("0911 445566");
  await page.getByLabel("Telegram username").fill("@meskeldecor");
  await page.getByLabel("TIN").fill("123"); // invalid on purpose
  await page.getByRole("button", { name: "Create my listing" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Please check the highlighted fields." })).toBeVisible();
  await page.getByLabel("TIN").fill("0012345678");
  await page.getByRole("button", { name: "Create my listing" }).click();
  await expect(page.getByRole("heading", { level: 1, name: business })).toBeVisible();
  await expect(page.getByText("Draft ·")).toBeVisible();

  // Sending for review needs photos and consent.
  await page.getByRole("button", { name: "Send for review" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Add at least 3 photos first." })).toBeVisible();
  await page.getByLabel("These photos show our own work").check();
  await page.locator("#vendor-photos").setInputFiles([
    { name: "a.jpg", mimeType: "image/jpeg", buffer: await photo("#7a1f3d") },
    { name: "b.jpg", mimeType: "image/jpeg", buffer: await photo("#c6a46a") },
    { name: "c.jpg", mimeType: "image/jpeg", buffer: await photo("#2f4f4f") },
  ]);
  await expect(page.getByText("3 of 15.")).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Make cover" }).first().click();
  await page.getByRole("button", { name: "Send for review" }).click();
  await expect(page.getByText("Waiting for review ·")).toBeVisible();
  const vendorUrl = await page.getByRole("link", { name: "View public page" }).getAttribute("href");

  // Not public yet.
  const anon = await browser.newContext();
  const anonPage = await anon.newPage();
  // (Streamed pages can't change the status code once sent, so check what's shown.)
  await anonPage.goto(vendorUrl!);
  await expect(anonPage.getByRole("heading", { name: "Page not found." })).toBeVisible();
  await expect(anonPage.getByText(business)).toHaveCount(0);

  // ── 2. An admin approves it ───────────────────────────────────────────────
  const adminEmail = `admin-v-${id}@example.com`;
  const adminCtx = await browser.newContext();
  const admin = await adminCtx.newPage();
  await register(admin, "Platform Admin", adminEmail);
  const sql = postgres(process.env.DATABASE_URL ?? "postgres://postgres@localhost:5432/wedding", { max: 1 });
  await sql`update users set role = 'admin' where email = ${adminEmail}`;
  await sql.end();
  await admin.goto("/en/admin?tab=vendors");
  const row = admin.getByRole("row", { name: new RegExp(business) });
  await expect(row).toContainText("0012345678");
  admin.on("dialog", (d) => d.accept());
  await row.getByRole("button", { name: "Approve" }).click();
  await expect(admin.getByRole("row", { name: new RegExp(business) })).toContainText("Live");
  await adminCtx.close();

  // ── 3. A couple finds it, saves it and asks for a quote ───────────────────
  const coupleCtx = await browser.newContext();
  const couple = await coupleCtx.newPage();
  await register(couple, "Saba Kebede", `couple-v-${id}@example.com`);
  await couple.getByLabel("Bride's name").fill("Saba");
  await couple.getByLabel("Groom's name").fill("Yonas");
  await couple.getByLabel("Wedding date (Gregorian)").fill("2027-05-08");
  await couple.getByRole("button", { name: "Continue to the editor" }).click();
  await couple.locator("[data-editor-ready]").waitFor();
  const editorUrl = couple.url();

  await couple.goto("/en/vendors?category=decor&city=adama");
  await couple.getByRole("link", { name: new RegExp(business) }).click();
  await expect(couple.getByRole("heading", { level: 1, name: business })).toBeVisible();
  await expect(couple.getByText(/From ETB.?45,000/).filter({ visible: true })).toBeVisible();
  await couple.getByRole("button", { name: "Save to my wedding" }).click();
  await expect(couple.getByText("Saved to your wedding")).toBeVisible();
  await couple.getByLabel("Your phone").fill("0922 334455");
  await couple.getByLabel("Number of guests").fill("320");
  await couple.getByLabel("Message (optional)").fill("Stage and table decor for the reception, please.");
  await couple.getByRole("button", { name: "Send request" }).click();
  await expect(couple.getByRole("status").filter({ hasText: "Request sent." })).toBeVisible();

  // ── 4. The vendor sees it and marks it replied ────────────────────────────
  await page.goto("/en/dashboard/business/requests");
  const request = page.getByRole("listitem").filter({ hasText: "Saba Kebede" });
  await expect(request).toContainText("320 guests");
  await expect(request).toContainText("+251922334455");
  await expect(request).toContainText("Stage and table decor");
  await request.getByRole("button", { name: "I replied" }).click();
  await expect(request.getByRole("button", { name: "I replied" })).toHaveAttribute("aria-pressed", "true");

  // ── 5. The couple books it and it's credited on the published page ────────
  await couple.goto(`${editorUrl}/vendors`);
  await expect(couple.getByText("Vendor replied")).toBeVisible();
  await couple.getByRole("button", { name: "Mark as booked" }).click();
  await expect(couple.getByRole("heading", { name: /Booked/ })).toBeVisible();
  await expect(couple.getByLabel("Credit on our wedding page")).toBeChecked();

  await couple.goto(editorUrl);
  await couple.locator("[data-editor-ready]").waitFor();
  await couple.getByRole("button", { name: "Publish" }).first().click();
  await couple.getByRole("dialog").getByRole("button", { name: "Publish" }).click();
  const link = couple.getByRole("link", { name: /\/w\// });
  await expect(link).toBeVisible();
  await anonPage.goto(new URL((await link.getAttribute("href"))!).pathname);
  const credits = anonPage.getByRole("region", { name: "Our wedding vendors" });
  await expect(credits).toContainText("Decor");
  await credits.getByRole("link", { name: business }).click();
  await expect(anonPage.getByRole("heading", { level: 1, name: business })).toBeVisible();
  // Visitors who aren't signed in are asked to log in before saving or asking.
  await expect(anonPage.getByText("Log in to save this vendor")).toBeVisible();

  await anon.close();
  await coupleCtx.close();
});
