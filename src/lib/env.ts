import { z } from "zod";

/**
 * Server environment, validated on first use rather than at import time so
 * that `next build` needs no secrets. Error messages name the variable only,
 * never its value.
 */
function read<T>(name: string, schema: z.ZodType<T>, hint: string): T {
  const result = schema.safeParse(process.env[name]);
  if (!result.success) throw new Error(`${name} is missing or invalid: ${hint}`);
  return result.data;
}

const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

export function isLoopback(url: URL) {
  return LOOPBACK_HOSTS.has(url.hostname);
}

export function getDatabaseUrl(): URL {
  return new URL(
    read(
      "DATABASE_URL",
      z.url({ protocol: /^postgres(ql)?$/, hostname: /.+/ }),
      "expected a postgresql:// connection string"
    )
  );
}

/** Only test keys are accepted: the storefront promises that nothing is charged. */
export function getStripeSecretKey() {
  return read(
    "STRIPE_SECRET_KEY",
    z.string().regex(/^(sk|rk)_test_\w+$/),
    "expected a Stripe test mode key (sk_test_...)"
  );
}

export function getStripeWebhookSecret() {
  return read(
    "STRIPE_WEBHOOK_SECRET",
    z.string().startsWith("whsec_"),
    "expected a Stripe webhook signing secret (whsec_...)"
  );
}

/** Lets automated tests replace the Stripe API with a local fake. */
export function getStripeMockUrl(): URL | null {
  const value = process.env.STRIPE_MOCK_URL;
  if (!value) return null;
  const url = new URL(value);
  if (!isLoopback(url) || process.env.VERCEL) {
    throw new Error("STRIPE_MOCK_URL may only point to localhost, for tests");
  }
  return url;
}

/**
 * Canonical origin of the site. It comes from configuration because request
 * headers such as Origin and Host are controlled by the caller.
 */
export function getAppUrl(): string {
  const { APP_URL, VERCEL_ENV, VERCEL_PROJECT_PRODUCTION_URL, VERCEL_URL } =
    process.env;
  if (APP_URL) {
    return new URL(
      read("APP_URL", z.url({ protocol: /^https?$/ }), "expected an absolute URL")
    ).origin;
  }
  if (VERCEL_ENV === "production" && VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${VERCEL_PROJECT_PRODUCTION_URL}`;
  }
  if (VERCEL_URL) return `https://${VERCEL_URL}`;
  if (process.env.NODE_ENV !== "production") return "http://localhost:3000";
  throw new Error("APP_URL is required in production outside Vercel");
}
