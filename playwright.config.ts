import { defineConfig, devices } from "@playwright/test";

const WEB_PORT = 3100;

/** Runs the production web build against a real database. */
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    trace: "on-first-retry",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "phone", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    command: `npm run build && npx tsx server/withDatabase.ts start --port ${WEB_PORT}`,
    url: `http://localhost:${WEB_PORT}/api/health`,
    env: { LOG_LEVEL: "error" },
    timeout: 180_000,
  },
});
