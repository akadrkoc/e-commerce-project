import { execFileSync } from "node:child_process";

/** Tests delete all rows, so only a local database made for tests qualifies. */
export function assertDisposable(value: string) {
  const url = new URL(value);
  const local = ["localhost", "127.0.0.1"].includes(url.hostname);
  if (!local || !/(test|e2e)/.test(url.pathname)) {
    throw new Error(
      `Refusing to use ${url.hostname}${url.pathname}: tests need a local database with "test" or "e2e" in its name`
    );
  }
  return value;
}

export const INTEGRATION_DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  "postgresql://postgres:postgres@127.0.0.1:5432/coffeein_test";

export const E2E_DATABASE_URL =
  process.env.E2E_DATABASE_URL ??
  "postgresql://postgres:postgres@127.0.0.1:5432/coffeein_e2e";

export function migrate(databaseUrl: string) {
  execFileSync("npx", ["prisma", "migrate", "deploy"], {
    env: { ...process.env, DATABASE_URL: assertDisposable(databaseUrl) },
    stdio: "pipe",
  });
}
