import { afterEach, describe, expect, it, vi } from "vitest";
import {
  getAppUrl,
  getDatabaseUrl,
  getStripeMockUrl,
  getStripeSecretKey,
} from "@/lib/env";
import { errorFields } from "@/lib/logger";
import { formatCents, sumCents } from "@/lib/money";

afterEach(() => vi.unstubAllEnvs());

describe("money", () => {
  it("adds exactly where floating point does not", () => {
    expect(0.1 * 3).not.toBe(0.3);
    expect(sumCents([{ priceCents: 10, quantity: 3 }])).toBe(30);
    expect(sumCents([{ priceCents: 1899, quantity: 99 }])).toBe(188_001);
    expect(sumCents([])).toBe(0);
  });

  it("formats cents", () => {
    expect(formatCents(5)).toBe("$0.05");
    expect(formatCents(188_001)).toBe("$1,880.01");
  });
});

describe("environment", () => {
  it("names an invalid variable without revealing its value", () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "hunter2");
    expect(getStripeSecretKey).toThrow(/^STRIPE_SECRET_KEY is missing/);
    expect(getStripeSecretKey).not.toThrow(/hunter2/);
    vi.stubEnv("DATABASE_URL", "mysql://root:hunter2@db/x");
    expect(getDatabaseUrl).toThrow(/^DATABASE_URL is missing/);
    expect(getDatabaseUrl).not.toThrow(/hunter2/);
  });

  it("refuses live Stripe keys", () => {
    vi.stubEnv("STRIPE_SECRET_KEY", ["sk", "live", "abc123"].join("_"));
    expect(getStripeSecretKey).toThrow();
  });

  it("only allows a Stripe mock on localhost, never on Vercel", () => {
    vi.stubEnv("STRIPE_MOCK_URL", "http://evil.example");
    expect(getStripeMockUrl).toThrow();
    vi.stubEnv("STRIPE_MOCK_URL", "http://localhost:1234");
    expect(getStripeMockUrl()?.port).toBe("1234");
    vi.stubEnv("VERCEL", "1");
    expect(getStripeMockUrl).toThrow();
  });

  it("resolves the site URL per environment", () => {
    vi.stubEnv("APP_URL", "https://shop.example/path");
    expect(getAppUrl()).toBe("https://shop.example");
    vi.stubEnv("APP_URL", "");
    vi.stubEnv("VERCEL_URL", "preview.vercel.app");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "coffee-in.vercel.app");
    vi.stubEnv("VERCEL_ENV", "preview");
    expect(getAppUrl()).toBe("https://preview.vercel.app");
    vi.stubEnv("VERCEL_ENV", "production");
    expect(getAppUrl()).toBe("https://coffee-in.vercel.app");
    vi.stubEnv("VERCEL_ENV", "");
    vi.stubEnv("VERCEL_URL", "");
    vi.stubEnv("NODE_ENV", "production");
    expect(getAppUrl).toThrow(/APP_URL is required/);
  });
});

describe("logging", () => {
  it("redacts credentials that libraries put in error messages", () => {
    const key = ["sk", "test", "abc123"].join("_");
    const { message } = errorFields(
      new Error(`${key} failed for postgresql://app:hunter2@db/shop`)
    );
    expect(message).not.toMatch(/abc123|hunter2/);
    expect(message).toContain("[redacted]");
  });
});
