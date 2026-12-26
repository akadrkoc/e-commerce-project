import { randomUUID } from "node:crypto";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as checkout } from "@/app/api/checkout/route";
import { POST as quote } from "@/app/api/cart/quote/route";
import { POST as webhook } from "@/app/api/webhooks/stripe/route";
import { getOrderBySession } from "@/lib/orders";
import { getPrisma } from "@/lib/prisma";
import { isRateLimited } from "@/lib/rate-limit";
import { FakeStripe, signEvent, type FakeSession } from "../support/fake-stripe";
import { assertDisposable } from "../support/test-database";

const stripe = new FakeStripe();
const prisma = getPrisma();

const shipping = {
  email: "buyer@example.com",
  name: "Test Buyer",
  address: "1 Test Street",
  city: "Testville",
  postalCode: "12345",
  country: "Testland",
};

const product = (id: string, priceCents: number, active = true) => ({
  id,
  priceCents,
  active,
  name: `Coffee ${id}`,
  description: "Test",
  image: "https://images.unsplash.com/photo-1",
  category: "Test",
});

function post(
  handler: (request: Request) => Promise<Response>,
  body: unknown,
  headers: Record<string, string> = {}
) {
  return handler(
    new Request("https://shop.test/api", {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: typeof body === "string" ? body : JSON.stringify(body),
    })
  );
}

const payload = (change: object = {}) => ({
  idempotencyKey: randomUUID(),
  items: [{ id: "a", quantity: 2 }],
  expectedTotalCents: 3798,
  shipping,
  ...change,
});

/** Places an order and returns it with its Stripe session. */
async function placeOrder() {
  const res = await post(checkout, payload());
  expect(res.status).toBe(200);
  const order = await prisma.order.findFirstOrThrow();
  return { order, session: stripe.sessions.get(order.stripeSessionId!)! };
}

let eventId = 0;
function sendEvent(type: string, session: object, id = `evt_${++eventId}`) {
  const { body, signature } = signEvent(type, session, id);
  return post(webhook, body, { "stripe-signature": signature });
}

const status = async () => (await prisma.order.findFirstOrThrow()).status;

beforeAll(async () => {
  assertDisposable(process.env.DATABASE_URL!);
  vi.stubEnv("STRIPE_MOCK_URL", await stripe.start());
  for (const level of ["info", "warn", "error"] as const) {
    vi.spyOn(console, level).mockImplementation(() => {});
  }
});

beforeEach(async () => {
  stripe.sessions.clear();
  stripe.failNext = 0;
  await prisma.$executeRaw`TRUNCATE "Product", "Order", "OrderItem", "WebhookEvent", "RateLimit" CASCADE`;
  await prisma.product.createMany({
    data: [product("a", 1899), product("b", 1499), product("off", 999, false)],
  });
});

afterEach(() => {
  vi.useRealTimers();
});

afterAll(async () => {
  stripe.stop();
  await prisma.$disconnect();
});

describe("pricing", () => {
  it("charges the database price and stores a matching order", async () => {
    const { order, session } = await placeOrder();

    expect(order).toMatchObject({ status: "PENDING", totalCents: 3798 });
    expect(session.amount_total).toBe(3798);
    expect(session.request).toMatchObject({
      "line_items[0][price_data][unit_amount]": "1899",
      "line_items[0][price_data][product_data][name]": "Coffee a",
      "line_items[0][quantity]": "2",
    });
  });

  it("rejects a tampered price before contacting Stripe", async () => {
    const res = await post(
      checkout,
      payload({ items: [{ id: "a", name: "Coffee a", price: 0.01, quantity: 2 }] })
    );
    expect(res.status).toBe(400);
    expect(stripe.sessions.size).toBe(0);
    expect(await prisma.order.count()).toBe(0);
  });

  it("rejects an outdated total and returns the current one", async () => {
    await prisma.product.update({ where: { id: "a" }, data: { priceCents: 2000 } });
    const res = await post(checkout, payload());
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({
      code: "cart_changed",
      quote: { totalCents: 4000, items: [{ id: "a", priceCents: 2000 }] },
    });
    expect(await prisma.order.count()).toBe(0);
  });

  it.each(["off", "missing"])("refuses unavailable product %s", async (id) => {
    const res = await post(
      checkout,
      payload({ items: [{ id: "a", quantity: 2 }, { id, quantity: 1 }] })
    );
    expect(res.status).toBe(409);
    expect((await res.json()).quote.unavailable).toEqual([id]);
    expect(stripe.sessions.size).toBe(0);
  });

  it("quotes current prices and availability", async () => {
    const res = await post(quote, {
      items: [{ id: "b", quantity: 3 }, { id: "off", quantity: 1 }],
    });
    expect(await res.json()).toMatchObject({
      totalCents: 4497,
      unavailable: ["off"],
    });
  });

  it("keeps the ordered price when the catalogue changes later", async () => {
    await placeOrder();
    await prisma.product.update({ where: { id: "a" }, data: { priceCents: 1 } });
    const item = await prisma.orderItem.findFirstOrThrow();
    expect(item.unitPriceCents).toBe(1899);
  });
});

describe("request handling", () => {
  it("ignores the caller's Origin when building redirect URLs", async () => {
    await post(checkout, payload(), { origin: "https://evil.example" });
    const [session] = stripe.sessions.values();
    expect(session.success_url).toBe(
      "https://shop.test/checkout/success?session_id={CHECKOUT_SESSION_ID}"
    );
    expect(session.cancel_url).toBe("https://shop.test/cart");
  });

  it("does not send the shipping address to Stripe", async () => {
    const { session } = await placeOrder();
    expect(JSON.stringify(session.request)).not.toContain(shipping.address);
  });

  it("rejects malformed, oversized and non-JSON bodies", async () => {
    expect((await post(checkout, "{")).status).toBe(400);
    expect((await post(checkout, `"${"x".repeat(40_000)}"`)).status).toBe(413);
    const form = await post(checkout, "a=b", { "content-type": "text/plain" });
    expect(form.status).toBe(415);
  });

  it("names invalid fields without echoing their values", async () => {
    const res = await post(
      checkout,
      payload({ shipping: { ...shipping, email: "<script>" } })
    );
    const text = await res.text();
    expect(JSON.parse(text).fields).toEqual(["shipping.email"]);
    expect(text).not.toContain("<script>");
  });

  it("treats SQL in input as plain data", async () => {
    const name = `'; DROP TABLE "Order"; --`;
    const res = await post(checkout, payload({ shipping: { ...shipping, name } }));
    expect(res.status).toBe(200);
    expect((await prisma.order.findFirstOrThrow()).name).toBe(name);
  });

  it("hides internal errors", async () => {
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", "");
    const res = await post(webhook, "{}");
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_local_tests_only");
    expect(res.status).toBe(500);
    expect(await res.text()).not.toMatch(/WEBHOOK|stack/i);
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  it("limits checkout attempts per address", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2030-01-01T00:00:10Z") });
    const from = (ip: string) => post(checkout, {}, { "x-forwarded-for": ip });
    const codes = [];
    for (let i = 0; i < 11; i++) codes.push((await from("203.0.113.1")).status);
    expect(codes).toEqual([...Array(10).fill(400), 429]);
    expect((await from("203.0.113.2")).status).toBe(400);
  });

  it("counts simultaneous requests exactly", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2030-01-01T00:00:10Z") });
    const request = new Request("https://shop.test");
    const results = await Promise.all(
      Array.from({ length: 25 }, () => isRateLimited(request, "test", 10))
    );
    expect(results.filter(Boolean)).toHaveLength(15);

    vi.setSystemTime(new Date("2030-01-01T00:01:10Z"));
    expect(await isRateLimited(request, "test", 10)).toBe(false);
  });
});

describe("idempotency and concurrency", () => {
  it("creates one order for simultaneous duplicate submissions", async () => {
    const body = payload();
    const responses = await Promise.all(
      Array.from({ length: 8 }, () => post(checkout, body))
    );
    expect(responses.map((r) => r.status)).toEqual(Array(8).fill(200));
    const urls = await Promise.all(responses.map(async (r) => (await r.json()).url));
    expect(new Set(urls).size).toBe(1);
    expect(await prisma.order.count()).toBe(1);
    expect(await prisma.orderItem.count()).toBe(1);
    expect(stripe.sessions.size).toBe(1);
  });

  it("rejects a reused key with different contents", async () => {
    const body = payload();
    await post(checkout, body);
    const res = await post(checkout, {
      ...body,
      items: [{ id: "b", quantity: 1 }],
      expectedTotalCents: 1499,
    });
    expect(res.status).toBe(409);
    expect((await res.json()).code).toBe("idempotency_conflict");
  });

  it("recovers when Stripe fails, without a second order", async () => {
    const body = payload();
    stripe.failNext = 1;
    const failed = await post(checkout, body);
    expect(failed.status).toBe(502);
    expect(await failed.text()).not.toContain("simulated");

    expect((await post(checkout, body)).status).toBe(200);
    expect(await prisma.order.count()).toBe(1);
  });

  it("does not reopen an order that was already paid", async () => {
    const body = payload();
    await post(checkout, body);
    const [session] = stripe.sessions.values();
    await sendEvent("checkout.session.completed", stripe.complete(session.id));
    const res = await post(checkout, body);
    expect(res.status).toBe(409);
    expect((await res.json()).code).toBe("order_closed");
  });

  it("stores neither order nor items when one item is invalid", async () => {
    const order = {
      ...shipping,
      idempotencyKey: randomUUID(),
      requestHash: "x",
      totalCents: 100,
    };
    const line = { name: "x", unitPriceCents: 100 };
    await expect(
      prisma.order.create({
        data: {
          ...order,
          items: {
            create: [
              { ...line, productId: "a", quantity: 1 },
              { ...line, productId: "b", quantity: 100 },
            ],
          },
        },
      })
    ).rejects.toThrow();
    expect(await prisma.order.count()).toBe(0);
    expect(await prisma.orderItem.count()).toBe(0);
  });
});

describe("payment webhook", () => {
  it("rejects missing, forged and altered signatures", async () => {
    const { session } = await placeOrder();
    const { body, signature } = signEvent(
      "checkout.session.completed",
      { ...session, payment_status: "paid" },
      "evt_forged"
    );
    expect((await post(webhook, body)).status).toBe(400);
    expect(
      (await post(webhook, body, { "stripe-signature": "t=1,v1=00" })).status
    ).toBe(400);
    expect(
      (await post(webhook, body + " ", { "stripe-signature": signature })).status
    ).toBe(400);
    expect(await status()).toBe("PENDING");
  });

  it("marks the order paid exactly once for simultaneous deliveries", async () => {
    const { session } = await placeOrder();
    stripe.complete(session.id);
    const responses = await Promise.all(
      Array.from({ length: 6 }, () =>
        sendEvent("checkout.session.completed", session, "evt_same")
      )
    );
    expect(responses.map((r) => r.status)).toEqual(Array(6).fill(200));
    expect(await status()).toBe("PAID");
    expect(await prisma.webhookEvent.count()).toBe(1);
    const paidLogs = vi
      .mocked(console.info)
      .mock.calls.filter(([line]) => String(line).includes(`"order.paid"`))
      .filter(([line]) => String(line).includes(session.metadata.orderId));
    expect(paidLogs).toHaveLength(1);
  });

  it.each<[string, Partial<FakeSession>]>([
    ["amount", { amount_total: 1 }],
    ["currency", { currency: "try" }],
    ["session", { id: "cs_test_other" }],
    ["order", { metadata: { orderId: "unknown" } }],
  ])("does not mark an order paid when the %s differs", async (_, change) => {
    const { session } = await placeOrder();
    const res = await sendEvent("checkout.session.completed", {
      ...session,
      payment_status: "paid",
      ...change,
    });
    expect(res.status).toBe(200);
    expect(await status()).toBe("PENDING");
  });

  it("waits for delayed payment methods", async () => {
    const { session } = await placeOrder();
    await sendEvent("checkout.session.completed", session);
    expect(await status()).toBe("PENDING");
    await sendEvent("checkout.session.async_payment_succeeded", session);
    expect(await status()).toBe("PAID");
  });

  it.each([
    ["checkout.session.async_payment_failed", "FAILED"],
    ["checkout.session.expired", "EXPIRED"],
  ])("handles %s", async (type, expected) => {
    const { session } = await placeOrder();
    await sendEvent(type, session);
    expect(await status()).toBe(expected);
  });

  it("never moves a paid order backwards", async () => {
    const { session } = await placeOrder();
    await sendEvent("checkout.session.completed", stripe.complete(session.id));
    await sendEvent("checkout.session.expired", session);
    await sendEvent("checkout.session.async_payment_failed", session);
    expect(await status()).toBe("PAID");
  });

  it("can be retried after a failure half way through", async () => {
    const { session } = await placeOrder();
    stripe.complete(session.id);
    await prisma.$executeRaw`ALTER TABLE "Order" ADD CONSTRAINT "test_block" CHECK ("status" <> 'PAID')`;
    try {
      const res = await sendEvent("checkout.session.completed", session, "evt_retry");
      expect(res.status).toBe(500);
      expect(await prisma.webhookEvent.count()).toBe(0);
    } finally {
      await prisma.$executeRaw`ALTER TABLE "Order" DROP CONSTRAINT "test_block"`;
    }
    await sendEvent("checkout.session.completed", session, "evt_retry");
    expect(await status()).toBe("PAID");
  });
});

describe("confirmation page data", () => {
  it("does not confirm an order that was not paid", async () => {
    const { session } = await placeOrder();
    expect(await getOrderBySession(session.id)).toMatchObject({ status: "PENDING" });
    expect(await getOrderBySession("cs_test_unknown")).toBeNull();
  });

  it("confirms with Stripe when the webhook is late", async () => {
    const { session } = await placeOrder();
    stripe.complete(session.id);
    expect(await getOrderBySession(session.id)).toMatchObject({ status: "PAID" });
    expect(await status()).toBe("PAID");
  });

  it("does not expose customer details", async () => {
    const { session } = await placeOrder();
    const text = JSON.stringify(await getOrderBySession(session.id));
    expect(text).not.toMatch(/buyer@example|Test Street|Test Buyer/);
  });
});

describe("database constraints", () => {
  it("rejects a non-positive price", async () => {
    await expect(
      prisma.product.update({ where: { id: "a" }, data: { priceCents: 0 } })
    ).rejects.toThrow();
  });

  it("rejects a paid order without a payment date", async () => {
    const { order } = await placeOrder();
    await expect(
      prisma.order.update({ where: { id: order.id }, data: { status: "PAID" } })
    ).rejects.toThrow();
  });

  it("keeps products that were ordered", async () => {
    await placeOrder();
    await expect(prisma.product.delete({ where: { id: "a" } })).rejects.toThrow();
  });

  it("enables row level security on every application table", async () => {
    const open = await prisma.$queryRaw`
      SELECT relname FROM pg_class
      WHERE relnamespace = 'public'::regnamespace AND relkind = 'r'
        AND NOT relrowsecurity AND relname <> '_prisma_migrations'`;
    expect(open).toEqual([]);
  });
});
