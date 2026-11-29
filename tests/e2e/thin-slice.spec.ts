import { expect, test } from "@playwright/test";

/**
 * Milestone 1 end to end: a couple registers, creates a wedding, edits it, publishes it;
 * a guest opens the link on a phone and RSVPs; the couple sees the answer and exports CSV;
 * another account cannot open the couple's editor.
 */
test("create → publish → RSVP → see it in the dashboard", async ({ page, browser }, info) => {
  const id = `${info.project.name}-${Date.now()}`;
  const email = `couple-${id}@example.com`;

  // Register
  await page.goto("/en/register");
  await page.getByLabel("Your full name").fill("Hana Tesfaye");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("a good long password");
  await page.getByRole("button", { name: "Create account" }).click();

  // Create wedding
  await expect(page).toHaveURL(/\/en\/dashboard\/weddings\/new/);
  await page.getByLabel("Bride's name").fill("Hana");
  await page.getByLabel("Groom's name").fill("Abel");
  await page.getByLabel("Wedding date (Gregorian)").fill("2027-01-23");
  await page.getByRole("button", { name: "Continue to the editor" }).click();

  // Edit: autosave and live preview
  await expect(page).toHaveURL(/\/en\/dashboard\/weddings\/[0-9a-f-]{36}$/);
  await page.locator("[data-editor-ready]").waitFor();
  await page.getByText("Ceremony & reception").click();
  await page.getByLabel("Ceremony venue").fill("St. Gabriel Church");
  await expect(page.getByRole("status").filter({ hasText: "Saved" })).toBeVisible({ timeout: 10_000 });
  await page.reload();
  await page.locator("[data-editor-ready]").waitFor();
  await page.getByText("Ceremony & reception").click();
  await expect(page.getByLabel("Ceremony venue")).toHaveValue("St. Gabriel Church");

  // Publish
  await page.getByRole("button", { name: "Publish" }).first().click();
  await page.getByRole("dialog").getByRole("button", { name: "Publish" }).click();
  const link = page.getByRole("link", { name: /\/w\/hana-and-abel/ });
  await expect(link).toBeVisible();
  const publicUrl = (await link.getAttribute("href"))!;
  const path = new URL(publicUrl).pathname;

  // Guest RSVPs in a fresh browser context (no account)
  const guestCtx = await browser.newContext();
  const guest = await guestCtx.newPage();
  await guest.goto(path);
  await expect(guest.getByRole("heading", { level: 1 })).toContainText("Hana");
  await expect(guest.getByText("E.C.").first()).toBeVisible();
  await guest.getByLabel("Your name").fill("Mekdes Alemu");
  await guest.getByLabel("How many people, including you?").fill("2");
  await guest.getByRole("button", { name: "Send my answer" }).click();
  await expect(guest.getByText("Thank you, Mekdes Alemu!")).toBeVisible();

  // The guest's phone remembers the answer and offers to update it
  await guest.reload();
  await expect(guest.getByRole("button", { name: "Update my answer" })).toBeVisible();
  await expect(guest.getByLabel("Your name")).toHaveValue("Mekdes Alemu");

  // Amharic version of the same page
  await guest.goto(`${path}?lang=am`);
  await expect(guest.getByText("ዓ.ም.").first()).toBeVisible();
  await guestCtx.close();

  // Couple sees the RSVP and can export it
  await page.goto("/en/dashboard");
  await expect(page.getByText("1 responses · 2 attending")).toBeVisible();
  await page.getByRole("link", { name: "RSVPs" }).first().click();
  await expect(page.getByRole("cell", { name: "Mekdes Alemu" })).toBeVisible();
  const editorUrl = page.url().replace(/\/rsvps$/, "");
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download CSV" }).click();
  expect((await download).suggestedFilename()).toMatch(/^rsvps-.*\.csv$/);

  // Another account cannot open this wedding's editor
  const otherCtx = await browser.newContext();
  const other = await otherCtx.newPage();
  await other.goto("/en/register");
  await other.getByLabel("Your full name").fill("Someone Else");
  await other.getByLabel("Email").fill(`other-${id}@example.com`);
  await other.getByLabel("Password").fill("another long password");
  await other.getByRole("button", { name: "Create account" }).click();
  await expect(other).toHaveURL(/weddings\/new/);
  await other.goto(new URL(editorUrl).pathname);
  await expect(other.getByLabel("Ceremony venue")).toHaveCount(0);
  await expect(other.getByText(/not found/i).first()).toBeVisible();
  await otherCtx.close();
});

test("landing and demo render in both languages", async ({ page }) => {
  await page.goto("/am");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("ሰርጋችሁን");
  await page.goto("/en/demo");
  await expect(page.getByText("This is a demo wedding with a fictional couple.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Send my answer" })).toBeDisabled();
});
