import { defineConfig } from "vitest/config";
import path from "path";
import { WEBHOOK_SECRET } from "./tests/support/fake-stripe";
import { INTEGRATION_DATABASE_URL } from "./tests/support/test-database";

const resolve = { alias: { "@": path.resolve(__dirname, "./src") } };

export default defineConfig({
  test: {
    projects: [
      {
        resolve,
        test: {
          name: "unit",
          environment: "jsdom",
          include: ["src/**/*.test.{ts,tsx}"],
          setupFiles: ["./src/__tests__/setup.ts"],
        },
      },
      {
        resolve,
        test: {
          name: "integration",
          environment: "node",
          include: ["tests/integration/**/*.test.ts"],
          globalSetup: ["./tests/integration/global-setup.ts"],
          // The files share one database.
          fileParallelism: false,
          env: {
            DATABASE_URL: INTEGRATION_DATABASE_URL,
            STRIPE_SECRET_KEY: "sk_test_fake",
            STRIPE_WEBHOOK_SECRET: WEBHOOK_SECRET,
            APP_URL: "https://shop.test",
          },
        },
      },
    ],
  },
});
