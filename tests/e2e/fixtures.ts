import { randomInt, randomUUID } from "node:crypto";
import { test as base, expect, type Page } from "@playwright/test";
import pg from "pg";
import { E2E_DATABASE_URL } from "../support/test-database";

interface Product {
  id: string;
  name: string;
}

interface Fixtures {
  db: pg.Pool;
  /** A $12.34 product only this test uses, so its price can be changed. */
  product: Product;
  ordersFor: (product: Product) => Promise<{ status: string }[]>;
}

const PIXEL = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64"
);

export const test = base.extend<Fixtures>({
  // Each test gets its own address, so rate limits do not leak between tests.
  extraHTTPHeaders: async ({}, provide) => {
    await provide({ "x-forwarded-for": `198.18.${randomInt(256)}.${randomInt(256)}` });
  },
  page: async ({ page }, provide) => {
    await page.route("**/_next/image*", (route) =>
      route.fulfill({ contentType: "image/png", body: PIXEL })
    );
    await provide(page);
  },
  db: async ({}, provide) => {
    const pool = new pg.Pool({ connectionString: E2E_DATABASE_URL, max: 1 });
    await provide(pool);
    await pool.end();
  },
  product: async ({ db }, provide) => {
    const id = `own-${randomUUID()}`;
    const name = `Own Coffee ${id.slice(4, 12)}`;
    await db.query(
      `INSERT INTO "Product" ("id", "name", "description", "priceCents", "image", "category")
       VALUES ($1, $2, 'Fixture.', 1234, 'https://images.unsplash.com/photo-0', 'Fixture')`,
      [id, name]
    );
    await provide({ id, name });
  },
  ordersFor: async ({ db }, provide) => {
    await provide(async ({ id }) => {
      const { rows } = await db.query(
        `SELECT o."status" FROM "Order" o
         JOIN "OrderItem" i ON i."orderId" = o."id" WHERE i."productId" = $1`,
        [id]
      );
      return rows;
    });
  },
});

export async function addToCart(page: Page, product: Product) {
  await page.goto(`/products/${product.id}`);
  await page.getByRole("button", { name: "Add to Cart", exact: true }).click();
  await expect(page.getByRole("button", { name: "Added!" })).toBeVisible();
}

export async function fillShipping(page: Page, email = "buyer@example.com") {
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Full Name").fill("Test Buyer");
  await page.getByLabel("Address").fill("1 Test Street");
  await page.getByLabel("City").fill("Testville");
  await page.getByLabel("Postal Code").fill("12345");
  await page.getByLabel("Country").fill("Testland");
}

export const payButton = (page: Page) =>
  page.getByRole("button", { name: /Pay with Stripe|Redirecting/ });

export { expect };
