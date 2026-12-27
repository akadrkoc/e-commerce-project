import { expect, test } from "./fixtures";

test.use({ colorScheme: "light" }); // The system setting must not matter.

test("starts dark, then remembers the chosen theme", async ({ page }) => {
  await page.goto("/");
  const html = page.locator("html");
  const background = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await expect(html).toHaveAttribute("data-theme", "dark");
  expect(await background()).toBe("rgb(18, 16, 14)");

  await page.getByRole("button", { name: "Switch to light mode" }).click();
  await expect(html).toHaveAttribute("data-theme", "light");
  expect(await background()).toBe("rgb(243, 233, 218)");

  await page.getByRole("link", { name: "Shop", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("All Products");
  await expect(html).toHaveAttribute("data-theme", "light");

  // Rendered by the server already, so there is no flash of the dark theme.
  const response = await page.reload();
  expect(await response!.text()).toContain('data-theme="light"');
  await page.getByRole("button", { name: "Switch to dark mode" }).click();
  await expect(html).toHaveAttribute("data-theme", "dark");
});

test("ignores an unknown theme cookie", async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: "theme", value: "%22onload%3D", url: baseURL! }]);
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});
