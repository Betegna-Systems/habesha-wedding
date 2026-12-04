import { expect, test } from "@playwright/test";
import { emailLink } from "./helpers/outbox";

test("forgotten password: email link → new password → signed out elsewhere → old password no longer works", async ({ page, browser }, info) => {
  const email = `reset-${info.project.name}-${Date.now()}@example.com`;
  await page.goto("/en/register");
  await page.getByLabel("Your full name").fill("Hiwot Girma");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("my old long password");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL(/\/en\/dashboard\//);

  // A second, unrelated visitor asks for a reset link.
  const other = await browser.newContext();
  const visitor = await other.newPage();
  await visitor.goto("/en/login");
  await visitor.getByRole("link", { name: "Forgot your password?" }).click();
  await visitor.waitForURL(/\/en\/forgot-password$/);
  // Next keeps the login page mounted but hidden after navigating: only fill visible fields.
  await visitor.getByLabel("Email").filter({ visible: true }).fill(email);
  await visitor.getByRole("button", { name: "Send reset link" }).click();
  await expect(visitor.getByRole("status")).toContainText("a reset link is on its way");

  // Same answer for an address with no account (no way to find out who has one).
  await visitor.goto("/en/forgot-password");
  await visitor.getByLabel("Email").fill(`nobody-${Date.now()}@example.com`);
  await visitor.getByRole("button", { name: "Send reset link" }).click();
  await expect(visitor.getByRole("status")).toContainText("a reset link is on its way");

  const link = await emailLink(email, /Reset your password/);
  await visitor.goto(link);
  await visitor.getByLabel("New password").fill("short");
  await visitor.getByRole("button", { name: "Save new password" }).click();
  await expect(visitor.getByText("At least 10 characters.").first()).toBeVisible();
  await visitor.getByLabel("New password").fill("my brand new password");
  await visitor.getByRole("button", { name: "Save new password" }).click();
  await expect(visitor.getByRole("status")).toContainText("Your password is changed");
  await visitor.getByRole("link", { name: "Go to my dashboard" }).click();
  await expect(visitor).toHaveURL(/\/en\/dashboard$/);

  // The link works once.
  await visitor.goto(link);
  await expect(visitor.getByText(/expired or was already used/)).toBeVisible();

  // The first browser was signed out by the reset.
  await page.goto("/en/dashboard");
  await expect(page).toHaveURL(/\/en\/login/);

  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("my old long password");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByText("That email and password don't match")).toBeVisible();
  await page.getByLabel("Password").fill("my brand new password");
  await page.getByRole("button", { name: "Log in" }).click();
  await page.waitForURL(/\/en\/dashboard/);
  // A reset proves the inbox, so the email counts as confirmed.
  await expect(page.getByText(/Please confirm your email/)).toHaveCount(0);
  await other.close();
});
