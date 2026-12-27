import AxeBuilder from "@axe-core/playwright";
import { addToCart, expect, test } from "./fixtures";

const PAGES = ["/", "/products", "/products?q=nothing-matches", "/products/e2e-1", "/cart", "/checkout", "/checkout/success", "/nope"];

for (const theme of ["dark", "light"]) {
  test(`${theme} pages have no detectable accessibility problems or overflow`, async ({ page, product, context, baseURL }) => {
    await context.addCookies([{ name: "theme", value: theme, url: baseURL! }]);
    await addToCart(page, product);
    for (const url of PAGES) {
      await page.goto(url);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      const { violations } = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"])
        .analyze();
      expect(violations.map((v) => [v.id, v.nodes.map((n) => n.html)]), url).toEqual([]);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth
      );
      expect(overflow, `${url} scrolls sideways`).toBeLessThanOrEqual(0);
    }
  });
}

test("pages work under the Content-Security-Policy", async ({ page, product }) => {
  const problems: string[] = [];
  page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
  page.on("pageerror", (e) => problems.push(e.message));
  await addToCart(page, product);
  for (const url of PAGES.filter((p) => p !== "/nope")) {
    const csp = (await page.goto(url))!.headers()["content-security-policy"];
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).not.toMatch(/script-src[^;]*unsafe/);
    await page.waitForLoadState("networkidle");
  }
  expect(problems).toEqual([]);
});

test("the policy blocks injected inline scripts", async ({ page }) => {
  await page.goto("/");
  const ran = await page.evaluate(() => {
    const div = document.createElement("div");
    div.innerHTML = `<img src="data:," onerror="window.hacked = true">`;
    document.body.append(div);
    return new Promise((done) =>
      setTimeout(() => done("hacked" in window), 300)
    );
  });
  expect(ran).toBe(false);
});

test("sends security headers and a fresh nonce", async ({ request }) => {
  const [first, second] = [await request.get("/"), await request.get("/")];
  expect(first.headers()).toMatchObject({
    "x-content-type-options": "nosniff",
    "x-frame-options": "DENY",
    "referrer-policy": "strict-origin-when-cross-origin",
    "strict-transport-security": expect.stringContaining("max-age="),
    "cache-control": expect.stringContaining("no-store"),
  });
  expect(first.headers()).not.toHaveProperty("x-powered-by");
  expect(first.headers()["content-security-policy"]).not.toBe(
    second.headers()["content-security-policy"]
  );
});

test("the main flow works with the keyboard", async ({ page, product }) => {
  await page.goto(`/products/${product.id}`);
  const add = page.getByRole("button", { name: "Add to Cart", exact: true });
  await expect(add).toBeEnabled();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Increase quantity" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(add).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByText(`${product.name} added. 1 in cart.`)).toBeAttached();
});

test("publishes metadata for search engines", async ({ page, request }) => {
  await page.goto("/products/e2e-1");
  await expect(page).toHaveTitle("Test Coffee 1 | Coffeein");
  await expect(page.locator("link[rel=canonical]")).toHaveAttribute(
    "href", "http://localhost:3100/products/e2e-1"
  );
  const data = await page.locator("script[type='application/ld+json']").textContent();
  expect(JSON.parse(data!).offers).toMatchObject({ price: "10.01", priceCurrency: "USD" });
  expect(await (await request.get("/sitemap.xml")).text()).toContain("/products/e2e-1");
  expect(await (await request.get("/robots.txt")).text()).toContain("Sitemap:");
});
