import { addToCart, expect, fillShipping, payButton, test } from "./fixtures";

test("buys a product from listing to confirmation", async ({ page, db }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Shop", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("All Products");
  await page.getByRole("link", { name: /Test Coffee 3/ }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Test Coffee 3");
  await expect(page.getByText("$10.03")).toBeVisible();

  await page.getByRole("button", { name: "Add to Cart", exact: true }).click();
  await page.getByRole("link", { name: "Cart 1 item" }).click();
  await page.getByRole("button", { name: "Increase quantity" }).click();
  await expect(page.getByRole("main").getByText("2 items", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Proceed to Checkout" }).click();

  await fillShipping(page);
  await payButton(page).click();
  await expect(page.getByText("Total 2006")).toBeVisible();
  await page.getByRole("link", { name: "Pay", exact: true }).click();

  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Order confirmed!");
  await expect(page.getByText("$20.06").first()).toBeVisible();
  const reference = await page.getByText("Order reference").textContent();
  const { rows } = await db.query(
    `SELECT "status", "totalCents" FROM "Order" WHERE "id" = $1`,
    [reference!.split(": ")[1]]
  );
  expect(rows).toEqual([{ status: "PAID", totalCents: 2006 }]);
  await expect(page.getByRole("link", { name: "Cart", exact: true })).toBeVisible();
});

test("updates, removes and persists cart items", async ({ page, product }) => {
  await addToCart(page, product);
  await page.goto("/cart");
  await page.getByRole("button", { name: "Increase quantity" }).click();
  await page.getByRole("button", { name: "Increase quantity" }).click();
  await page.getByRole("button", { name: "Decrease quantity" }).click();
  await expect(page.getByText("$24.68").first()).toBeVisible();

  await page.reload();
  await expect(page.getByRole("main").getByText("2 items", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: `Remove ${product.name}` }).click();
  const empty = page.getByRole("heading", { name: "Your cart is empty" });
  await expect(empty).toBeVisible();
  await expect(empty).toBeFocused();
  await page.goto("/checkout");
  await expect(page.getByText("Nothing to checkout")).toBeVisible();
});

test("keeps the cart when payment is cancelled", async ({ page, product, ordersFor }) => {
  await addToCart(page, product);
  await page.goto("/checkout");
  await fillShipping(page);
  await payButton(page).click();
  await page.getByRole("link", { name: "Cancel" }).click();
  await expect(page).toHaveURL(/\/cart$/);
  await expect(page.getByText(product.name)).toBeVisible();
  expect(await ordersFor(product)).toEqual([{ status: "PENDING" }]);
});

test("confirms a payment whose webhook is delayed", async ({ page, product, ordersFor }) => {
  await addToCart(page, product);
  await page.goto("/checkout");
  await fillShipping(page);
  await payButton(page).click();
  await page.getByRole("link", { name: "Pay, webhook delayed" }).click();
  await expect(page.getByText("Order confirmed!")).toBeVisible();
  expect(await ordersFor(product)).toEqual([{ status: "PAID" }]);
});

test("does not confirm or clear the cart without payment", async ({ page, product, db }) => {
  await addToCart(page, product);
  for (const url of ["/checkout/success", "/checkout/success?session_id=cs_test_made_up"]) {
    await page.goto(url);
    await expect(page.getByText("Order not found")).toBeVisible();
  }

  await page.goto("/checkout");
  await fillShipping(page);
  await payButton(page).click();
  await expect(page.getByText("Total 1234")).toBeVisible();
  const { rows } = await db.query(
    `SELECT "stripeSessionId" AS id FROM "Order" o JOIN "OrderItem" i ON i."orderId" = o."id"
     WHERE i."productId" = $1`,
    [product.id]
  );
  await page.goto(`/checkout/success?session_id=${rows[0].id}`);
  await expect(page.getByText("Payment not confirmed yet")).toBeVisible();
  await expect(page.getByRole("link", { name: "Cart 1 item" })).toBeVisible();
});

test("announces price changes and unavailable products", async ({ page, product, db }) => {
  await addToCart(page, product);
  await db.query(`UPDATE "Product" SET "priceCents" = 1500 WHERE "id" = $1`, [product.id]);
  await page.goto("/cart");
  await expect(page.getByText(`Price updated: ${product.name}.`)).toBeVisible();
  await expect(page.getByText("$15.00").first()).toBeVisible();

  await db.query(`UPDATE "Product" SET "active" = false WHERE "id" = $1`, [product.id]);
  await page.reload();
  await expect(page.getByText(`removed: ${product.name}.`)).toBeVisible();
  await expect(page.getByText("Your cart is empty")).toBeVisible();
  expect((await page.goto(`/products/${product.id}`))?.status()).toBe(404);
});

test("asks for confirmation when the price changes during checkout", async ({
  page, product, db, ordersFor,
}) => {
  await addToCart(page, product);
  const synced = page.waitForResponse("**/api/cart/quote");
  await page.goto("/checkout");
  await synced;
  await fillShipping(page);
  await db.query(`UPDATE "Product" SET "priceCents" = 9900 WHERE "id" = $1`, [product.id]);
  await payButton(page).click();
  await expect(page.getByText("Prices or availability changed")).toBeVisible();
  await expect(page.getByText("$99.00").first()).toBeVisible();
  expect(await ordersFor(product)).toEqual([]);

  await payButton(page).click();
  await expect(page.getByText("Total 9900")).toBeVisible();
});

test("creates one order for a double click", async ({ page, product, ordersFor }) => {
  await addToCart(page, product);
  await page.goto("/checkout");
  await fillShipping(page);
  await payButton(page).dblclick();
  await expect(page.getByText("Total 1234")).toBeVisible();
  expect(await ordersFor(product)).toHaveLength(1);
});

test("retries safely when the response is lost", async ({ page, product, ordersFor }) => {
  await addToCart(page, product);
  await page.goto("/checkout");
  await fillShipping(page);
  let lost = false;
  await page.route("**/api/checkout", async (route) => {
    if (lost) return route.continue();
    lost = true;
    await route.fetch(); // The server handles it, but the browser never knows.
    await route.abort();
  });
  await payButton(page).click();
  await expect(page.getByText(/you have not been charged/)).toBeVisible();
  expect(await ordersFor(product)).toHaveLength(1);

  await payButton(page).click();
  await expect(page.getByText("Total 1234")).toBeVisible();
  expect(await ordersFor(product)).toHaveLength(1);
});

test("shows which field the server rejected", async ({ page, product }) => {
  await addToCart(page, product);
  await page.goto("/checkout");
  await fillShipping(page, "buyer@localhost"); // Valid for browsers only.
  await payButton(page).click();
  await expect(page.getByText("Enter a valid email.")).toBeVisible();
  await expect(page.getByLabel("Email")).toHaveAttribute("aria-invalid", "true");
  await expect(payButton(page)).toBeEnabled();
});

test("returns 404 for unknown products and pages", async ({ page }) => {
  for (const url of ["/products/unknown", "/products/%00", "/nope"]) {
    const response = await page.goto(url);
    expect(response?.status(), url).toBe(404);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Page not found");
  }
});

test("shows a placeholder when an image fails", async ({ page, product }) => {
  await page.route("**/_next/image*", (route) => route.abort());
  await page.goto(`/products/${product.id}`);
  await expect(page.locator("span[role=img]")).toHaveAttribute("aria-label", product.name);
});
