import { addToCart, expect, test } from "./fixtures";

const names = (count: number) => Array.from({ length: count }, (_, i) => `Test Coffee ${i + 1}`);

test("searches, sorts and keeps the filters in the URL", async ({ page }) => {
  await page.goto("/products");
  const cards = page.getByRole("main").getByRole("heading", { level: 2 });
  await page.getByLabel("Search coffee").fill("test coffee");
  await page.getByRole("button", { name: "Search" }).click();
  await expect(page).toHaveURL(/\?q=test\+coffee$/);
  await expect(cards).toHaveCount(6);

  await page.getByLabel("Sort by").selectOption("price-desc");
  await expect(cards).toHaveText(names(6).reverse());
  await page.reload();
  await expect(cards).toHaveText(names(6).reverse());
  await expect(page.getByLabel("Search coffee")).toHaveValue("test coffee");

  await page.goBack();
  await expect(page.getByLabel("Sort by")).toHaveValue("newest");
});

test("filters by category and recovers from no results", async ({ page }) => {
  await page.goto("/products?q=nothing-matches");
  // While streaming, React briefly keeps a hidden copy outside <main>.
  await expect(
    page.getByRole("main").getByText("No coffee matches your search.")
  ).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page).toHaveURL(/\/products$/);
  await expect(page.getByLabel("Search coffee")).toHaveValue("");

  const category = page.getByRole("button", { name: "Fixture", exact: true });
  await category.click();
  await expect(category).toHaveAttribute("aria-pressed", "true");
  await expect(page).toHaveURL(/\?category=Fixture$/);

  await page.getByRole("link", { name: "Shop", exact: true }).click();
  await expect(category).toHaveAttribute("aria-pressed", "false");
});

test("adds a product from its card without leaving the listing", async ({ page }) => {
  await page.goto("/products?q=test+coffee+2");
  await page.getByRole("button", { name: "Add to Cart Test Coffee 2" }).click();
  await expect(page.getByRole("link", { name: "Cart 1 item" })).toBeVisible();
  await expect(page).toHaveURL(/\/products\?q=/);
});

test("adds the chosen quantity and suggests other products", async ({ page, product }) => {
  await addToCart(page, product);
  await page.getByRole("button", { name: "Increase quantity" }).click();
  await page.getByRole("button", { name: "Increase quantity" }).click();
  await page.getByRole("button", { name: /^(Add to Cart|Added!)$/ }).click();
  await expect(page.getByRole("link", { name: "Cart 4 items" })).toBeVisible();

  const related = page.getByRole("heading", { level: 3 });
  await expect(related).toHaveCount(3);
  await expect(related.filter({ hasText: product.name })).toHaveCount(0);
});

test("keeps both filters when they change in quick succession", async ({ page }) => {
  await page.goto("/products");
  // Waits for hydration, since the cart buttons are disabled until then.
  await expect(page.getByRole("button", { name: "Add to Cart Test Coffee 1" })).toBeEnabled();
  await page.evaluate(() => {
    const category = [...document.querySelectorAll("button")].find((b) => b.textContent === "Fixture")!;
    const sort = document.querySelector<HTMLSelectElement>("#product-sort")!;
    category.click();
    sort.value = "price-desc";
    sort.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await expect(page).toHaveURL(/\?category=Fixture&sort=price-desc$/);
  await expect(page.getByRole("button", { name: "Fixture", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByLabel("Sort by")).toHaveValue("price-desc");
});
