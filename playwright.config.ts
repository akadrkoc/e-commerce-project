import { defineConfig, devices } from "@playwright/test";
import { WEBHOOK_SECRET } from "./tests/support/fake-stripe";
import { E2E_DATABASE_URL, assertDisposable } from "./tests/support/test-database";

const APP_PORT = 3100;
const STRIPE_PORT = 3101;
const appUrl = `http://localhost:${APP_PORT}`;
const stripeUrl = `http://127.0.0.1:${STRIPE_PORT}`;

/** Runs against the production build; run `npm run build` first. */
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 4,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { baseURL: appUrl, trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: devices["Desktop Chrome"] },
    { name: "mobile", use: devices["Pixel 7"] },
  ],
  webServer: [
    {
      command: `npx tsx tests/support/start-fake-stripe.ts ${STRIPE_PORT} ${appUrl}/api/webhooks/stripe`,
      url: `${stripeUrl}/health`,
      reuseExistingServer: false,
    },
    {
      command: `npx tsx tests/support/reset-e2e-database.ts && npx next start -p ${APP_PORT}`,
      url: `${appUrl}/robots.txt`,
      reuseExistingServer: false,
      env: {
        DATABASE_URL: assertDisposable(E2E_DATABASE_URL),
        STRIPE_SECRET_KEY: "sk_test_fake",
        STRIPE_WEBHOOK_SECRET: WEBHOOK_SECRET,
        STRIPE_MOCK_URL: stripeUrl,
        APP_URL: appUrl,
      },
    },
  ],
});
