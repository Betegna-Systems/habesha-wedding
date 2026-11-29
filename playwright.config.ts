import { existsSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";

// Use the same DATABASE_URL as the dev server (.env) when the shell does not set one.
if (existsSync(".env")) process.loadEnvFile(".env");

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  fullyParallel: false,
  reporter: [["list"]],
  globalSetup: "./tests/e2e/global-setup.ts",
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    trace: "retain-on-failure",
    // Use a system Chrome when Playwright's own browser can't be downloaded.
    launchOptions: process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {},
  },
  projects: [
    { name: "mobile", use: { ...devices["Pixel 7"] } },
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
  ],
});
