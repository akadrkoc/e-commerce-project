import { describe, it, expect } from "vitest";
import { checkoutSchema } from "@/lib/checkout-schema";

describe("Checkout validation", () => {
  const item = { id: "cmabc123", quantity: 2 };
  const validPayload = {
    idempotencyKey: crypto.randomUUID(),
    items: [item],
    expectedTotalCents: 3798,
    shipping: {
      email: "test@example.com",
      name: "John Doe",
      address: "123 Main St",
      city: "New York",
      postalCode: "10001",
      country: "United States",
    },
  };
  const accepts = (change: object) =>
    checkoutSchema.safeParse({ ...validPayload, ...change }).success;
  const acceptsShipping = (change: object) =>
    accepts({ shipping: { ...validPayload.shipping, ...change } });

  it("accepts valid checkout data", () => {
    expect(accepts({})).toBe(true);
  });

  it("rejects empty cart", () => {
    expect(accepts({ items: [] })).toBe(false);
  });

  it("rejects a price or name supplied by the client", () => {
    expect(accepts({ items: [{ ...item, price: 0.01 }] })).toBe(false);
    expect(accepts({ items: [{ ...item, name: "Coffee" }] })).toBe(false);
  });

  it("rejects unknown fields", () => {
    expect(accepts({ status: "PAID" })).toBe(false);
    expect(acceptsShipping({ isAdmin: true })).toBe(false);
  });

  it.each([1, 99])("accepts quantity %s", (quantity) => {
    expect(accepts({ items: [{ ...item, quantity }] })).toBe(true);
  });

  it.each([0, -1, 1.5, 100, "2", null, NaN, Infinity])(
    "rejects quantity %s",
    (quantity) => {
      expect(accepts({ items: [{ ...item, quantity }] })).toBe(false);
    }
  );

  it("rejects the same product twice, which would bypass the limit", () => {
    expect(accepts({ items: [item, item] })).toBe(false);
  });

  it("limits the number of lines", () => {
    const lines = (length: number) =>
      Array.from({ length }, (_, i) => ({ id: `p${i}`, quantity: 1 }));
    expect(accepts({ items: lines(50) })).toBe(true);
    expect(accepts({ items: lines(51) })).toBe(false);
  });

  it("rejects negative or fractional totals", () => {
    expect(accepts({ expectedTotalCents: -5 })).toBe(false);
    expect(accepts({ expectedTotalCents: 10.5 })).toBe(false);
  });

  it("rejects invalid email", () => {
    expect(acceptsShipping({ email: "not-an-email" })).toBe(false);
  });

  it("rejects missing shipping fields", () => {
    expect(accepts({ shipping: { email: "test@example.com" } })).toBe(false);
  });

  it("rejects blank, oversized and control character input", () => {
    expect(acceptsShipping({ name: "   " })).toBe(false);
    expect(acceptsShipping({ name: "a".repeat(101) })).toBe(false);
    expect(acceptsShipping({ city: "New\u0000York" })).toBe(false);
  });

  it("accepts international names", () => {
    expect(acceptsShipping({ name: "Şule Çağlayan-O'Neil" })).toBe(true);
  });
});
