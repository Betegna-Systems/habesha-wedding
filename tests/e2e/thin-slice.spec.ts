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

test("personal invitation link → guest RSVP shows on the guest list", async ({ page, browser }, info) => {
  const id = `${info.project.name}-g-${Date.now()}`;
  await page.goto("/en/register");
  await page.getByLabel("Your full name").fill("Selam Tadesse");
  await page.getByLabel("Email").fill(`guests-${id}@example.com`);
  await page.getByLabel("Password").fill("a good long password");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByLabel("Bride's name").fill("Selam");
  await page.getByLabel("Groom's name").fill("Yonas");
  await page.getByLabel("Wedding date (Gregorian)").fill("2027-02-13");
  await page.getByRole("button", { name: "Continue to the editor" }).click();
  await page.locator("[data-editor-ready]").waitFor();
  await page.getByRole("button", { name: "Publish" }).first().click();
  await page.getByRole("dialog").getByRole("button", { name: "Publish" }).click();
  await expect(page.getByText("Your wedding page is live")).toBeVisible();

  // Paste a guest list
  const editorUrl = page.url();
  await page.goto(`${editorUrl}/guests`);
  await page.getByLabel("Add many at once").fill("Abebe Kebede, 0911 223344, 3\nሰላም ታደሰ");
  await page.getByRole("button", { name: "Add guests" }).click();
  await expect(page.getByText("Added 2 guests.")).toBeVisible();
  await expect(page.getByRole("cell", { name: /Abebe Kebede/ })).toBeVisible();
  const tg = await page.getByRole("link", { name: "Telegram" }).first().getAttribute("href");
  const personal = new URL(new URL(tg!).searchParams.get("url")!).pathname;
  expect(personal).toMatch(/^\/i\/[A-Za-z0-9_-]{22}$/);

  // Printable cards: one per guest, A5, each with its own QR
  const { PDFDocument } = await import("pdf-lib");
  const weddingId = editorUrl.split("/").pop();
  const pdfRes = await page.request.get(`/api/v1/weddings/${weddingId}/print.pdf?guests=all`);
  expect(pdfRes.status()).toBe(200);
  const pdf = await PDFDocument.load(await pdfRes.body());
  expect(pdf.getPageCount()).toBe(2);
  expect(Math.round(pdf.getPage(0).getWidth())).toBe(420); // 148 mm
  const share = await page.request.get(`/api/v1/weddings/${weddingId}/share.png`);
  expect(share.headers()["content-type"]).toBe("image/png");

  // The guest opens their own link
  const ctx = await browser.newContext();
  const guest = await ctx.newPage();
  await guest.goto(personal);
  await expect(guest.getByText("Dear Abebe Kebede,")).toBeVisible();
  await expect(guest.getByText("This invitation is for 3 people.")).toBeVisible();
  await expect(guest.getByLabel("Your name")).toHaveValue("Abebe Kebede");
  await expect(guest.getByLabel("How many people, including you?")).toHaveValue("3");
  await guest.getByRole("button", { name: "Send my answer" }).click();
  await expect(guest.getByText("Thank you, Abebe Kebede!")).toBeVisible();
  await ctx.close();

  // The couple sees it against that guest
  await page.reload();
  await expect(page.getByText("Joyfully accept · 3")).toBeVisible();
  await expect(page.getByText("Link opened")).toBeVisible();
});

test("couple photo: pick, crop, upload, show on the published page", async ({ page, browser }, info) => {
  const sharp = (await import("sharp")).default;
  const photo = await sharp({ create: { width: 1600, height: 1200, channels: 3, background: "#8b5a2b" } }).jpeg().toBuffer();
  const id = `${info.project.name}-p-${Date.now()}`;

  await page.goto("/en/register");
  await page.getByLabel("Your full name").fill("Liya Haile");
  await page.getByLabel("Email").fill(`photo-${id}@example.com`);
  await page.getByLabel("Password").fill("a good long password");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByLabel("Bride's name").fill("Liya");
  await page.getByLabel("Groom's name").fill("Natnael");
  await page.getByLabel("Wedding date (Gregorian)").fill("2027-04-10");
  await page.getByRole("button", { name: "Continue to the editor" }).click();
  await page.locator("[data-editor-ready]").waitFor();

  await page.getByText("Couple photo", { exact: true }).click();
  await page.locator('input[type="file"]').setInputFiles({ name: "us.jpg", mimeType: "image/jpeg", buffer: photo });
  const dialog = page.getByRole("dialog", { name: "Position your photo" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Use this photo" }).click();
  await expect(dialog.getByText("Please confirm you have the right to use this photo.")).toBeVisible();
  await dialog.getByRole("checkbox").check();
  await dialog.getByRole("button", { name: "Use this photo" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("button", { name: "Remove photo" })).toBeVisible();

  // Survives a reload (stored on the wedding, not just in the editor)
  await page.reload();
  await page.locator("[data-editor-ready]").waitFor();
  await page.getByText("Couple photo", { exact: true }).click();
  await expect(page.getByRole("button", { name: "Remove photo" })).toBeVisible();

  await page.getByRole("button", { name: "Publish" }).first().click();
  await page.getByRole("dialog").getByRole("button", { name: "Publish" }).click();
  const path = new URL((await page.getByRole("link", { name: /\/w\// }).getAttribute("href"))!).pathname;

  const ctx = await browser.newContext();
  const guest = await ctx.newPage();
  await guest.goto(path);
  const img = guest.getByRole("img", { name: "Liya & Natnael" });
  await expect(img).toBeVisible();
  await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth)).toBeGreaterThan(0);

  // Link preview for Telegram/WhatsApp
  const ogUrl = await guest.locator('meta[property="og:image"]').getAttribute("content");
  const og = await guest.request.get(new URL(ogUrl!).pathname + new URL(ogUrl!).search);
  expect(og.status()).toBe(200);
  expect(og.headers()["content-type"]).toBe("image/png");
  await ctx.close();
});

test("guest sends a card → couple approves → it appears on the wishes wall", async ({ page, browser }, info) => {
  const id = `${info.project.name}-c-${Date.now()}`;
  await page.goto("/en/register");
  await page.getByLabel("Your full name").fill("Ruth Bekele");
  await page.getByLabel("Email").fill(`cards-${id}@example.com`);
  await page.getByLabel("Password").fill("a good long password");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByLabel("Bride's name").fill("Ruth");
  await page.getByLabel("Groom's name").fill("Henok");
  await page.getByLabel("Wedding date (Gregorian)").fill("2027-05-01");
  await page.getByRole("button", { name: "Continue to the editor" }).click();
  await page.locator("[data-editor-ready]").waitFor();
  const editorUrl = page.url();
  await page.getByRole("button", { name: "Publish" }).first().click();
  await page.getByRole("dialog").getByRole("button", { name: "Publish" }).click();
  const path = new URL((await page.getByRole("link", { name: /\/w\// }).getAttribute("href"))!).pathname;

  // Guest writes a card
  const ctx = await browser.newContext();
  const guest = await ctx.newPage();
  await guest.goto(path);
  await guest.getByRole("link", { name: "Send your congratulations" }).click();
  await expect(guest.getByRole("heading", { name: "Send your congratulations" })).toBeVisible();
  await guest.getByText("Gold", { exact: true }).click();
  // Next keeps the previous page mounted (hidden) after navigation, so target visible fields by role.
  await guest.getByRole("textbox", { name: "Your name" }).fill("Tigist");
  await guest.getByRole("textbox", { name: "Your message" }).fill("May your home be full of laughter and love.");
  await guest.getByRole("button", { name: "Send to the couple" }).click();
  await expect(guest.getByText("Thank you, Tigist!")).toBeVisible();
  // Not public yet
  await guest.goto(path);
  await expect(guest.getByText("May your home be full of laughter and love.")).toHaveCount(0);

  // Couple approves it
  await page.goto(`${editorUrl}/messages`);
  await expect(page.getByRole("link", { name: /Waiting · 1/ })).toBeVisible();
  const download = await page.request.get(await page.getByRole("link", { name: "Download" }).first().getAttribute("href").then((h) => h!));
  expect(download.headers()["content-type"]).toBe("image/png");
  await page.getByRole("button", { name: "Approve" }).click();
  await expect(page.getByRole("link", { name: /Waiting · 0/ })).toBeVisible();

  // Now on the wall, and reportable
  await guest.reload();
  await expect(guest.getByRole("img", { name: /Tigist: May your home/ })).toBeVisible();
  await guest.getByRole("button", { name: "Report" }).click();
  await guest.getByRole("button", { name: "Send report" }).click();
  await expect(guest.getByText("Thanks. The couple will review it.")).toBeVisible();
  await ctx.close();

  await page.goto(`${editorUrl}/messages?status=approved`);
  await expect(page.getByText("Reported 1×")).toBeVisible();
});
