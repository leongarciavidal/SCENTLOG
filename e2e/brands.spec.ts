import { expect, test, type Page } from "./test";

import { rate, signUpAndConfirm } from "./helpers";

/** The number shown under a stat label in the brand header (0 when hidden). */
async function stat(page: Page, label: string) {
  const term = page.locator("main dl dt", { hasText: new RegExp(`^${label}$`) });
  if ((await term.count()) === 0) return 0;
  const value = await term.locator("xpath=following-sibling::dd[1]").innerText();
  return Number(value.replace(/[^\d]/g, ""));
}

const resultCount = async (page: Page) =>
  Number(
    (await page.locator("main #catalogue p[aria-live]").innerText()).replace(/[^\d]/g, "") || "0",
  );

test("a large house: header, stats, shelves, filters, sorting and navigation", async ({ page }) => {
  await page.goto("/en/brands/xerjoff");
  await expect(page).toHaveTitle(/Xerjoff: fragrances, reviews and ratings/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Xerjoff");
  await expect(page.getByRole("main").getByText("Italy", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: /xerjoff\.com/ })).toHaveAttribute(
    "href",
    "https://www.xerjoff.com",
  );
  // Breadcrumb back to all houses.
  await expect(
    page.getByRole("navigation", { name: "Breadcrumb" }).getByRole("link", { name: "Brands" }),
  ).toHaveAttribute("href", "/en/brands");

  // The headline count is the whole catalogue of the house.
  const total = await stat(page, "Fragrances");
  expect(total).toBeGreaterThan(50);
  expect(await resultCount(page)).toBe(total);

  // Structured data for search engines.
  const jsonLd = JSON.parse(
    (await page.locator('script[type="application/ld+json"]').first().textContent()) ?? "{}",
  );
  expect(jsonLd["@graph"][0]).toMatchObject({ "@type": "Brand", name: "Xerjoff" });
  expect(await page.locator('meta[property="og:title"]').getAttribute("content")).toContain(
    "Xerjoff",
  );

  // --- Filter by concentration (the select only offers what the house has) ---
  const catalogue = page.locator("main #catalogue");
  await catalogue.getByLabel("Concentration").selectOption("parfum");
  await expect(page).toHaveURL(/\/en\/brands\/xerjoff\?.*concentration=parfum/);
  const parfums = await resultCount(page);
  expect(parfums).toBeGreaterThan(0);
  expect(parfums).toBeLessThan(total);
  const lines = catalogue.locator("article p.text-xs.text-fg-muted");
  for (const text of await lines.allInnerTexts()) expect(text).toMatch(/^Parfum/);
  // Shelves give way to the results while browsing; the brand filter is fixed.
  await expect(page.getByRole("heading", { name: "Most popular" })).toHaveCount(0);
  await expect(catalogue.getByLabel("Brand")).toHaveCount(0);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);

  // --- Sort A–Z ---------------------------------------------------------------
  await catalogue.getByLabel("Sort by").selectOption("az");
  await expect(page).toHaveURL(/sort=az/);
  const names = await catalogue.locator("article h3").allInnerTexts();
  expect(names.length).toBeGreaterThan(1);
  expect([...names].sort((a, b) => a.localeCompare(b, "en"))).toEqual(names);
  // Every sort is offered, including the new one.
  await expect(catalogue.getByLabel("Sort by").locator("option")).toHaveText([
    "Most popular",
    "Highest rated",
    "Most reviewed",
    "Newest",
    "Recently added",
    "A–Z",
  ]);

  // --- Into a fragrance and back to the house ---------------------------------
  const first = names[0];
  await catalogue.getByRole("link", { name: first, exact: true }).first().click();
  await expect(page).toHaveURL(/\/en\/fragrances\/xerjoff-/);
  await page.getByRole("link", { name: "Xerjoff" }).first().click();
  await expect(page).toHaveURL(/\/en\/brands\/xerjoff$/);

  // --- Clearing filters returns the full catalogue ----------------------------
  await page.goto("/en/brands/xerjoff?concentration=parfum");
  await page.getByRole("main").getByRole("link", { name: "Clear filters" }).click();
  await expect(page).toHaveURL(/\/en\/brands\/xerjoff$/);
  expect(await resultCount(page)).toBe(total);
});

test("lines: filter a house by a fragrance and its editions", async ({ page }) => {
  await page.goto("/es/brands/issey-miyake");
  const select = page.locator("main #catalogue").getByLabel("Línea");
  const option = select.locator("option").nth(1);
  const label = await option.innerText();
  const expected = Number(label.match(/\((\d+)\)$/)?.[1]);
  await select.selectOption({ index: 1 });
  await expect(page).toHaveURL(/line=/);
  expect(await resultCount(page)).toBe(expected);
});

test("a small house: no empty sections, a working page", async ({ page }) => {
  await page.goto("/es/brands/acqua-di-parma");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Acqua di Parma");
  expect(await stat(page, "Perfumes")).toBe(2);
  expect(await resultCount(page)).toBe(2);
  for (const heading of ["Los más populares", "Mejor valorados", "Lanzamientos recientes"]) {
    await expect(page.getByRole("heading", { name: heading })).toHaveCount(0);
  }
  // Stats without data are not shown (no zero rows).
  // (Checked on every stat, so it holds whether or not the house has reviews.)
  const values = await page.locator("main dl dd").allInnerTexts();
  expect(values.map((v) => v.trim())).not.toContain("0");

  const missing = await page.goto("/es/brands/no-existe");
  expect(missing?.status()).toBe(404);
});

test("community activity shows up in the house's stats", async ({ page }) => {
  await signUpAndConfirm(page);
  await page.goto("/en/brands/xerjoff");
  const before = await stat(page, "Ratings");

  await page.goto("/en/fragrances/xerjoff-naxos-edp");
  await rate(page, "4 stars");

  await page.goto("/en/brands/xerjoff");
  expect(await stat(page, "Ratings")).toBe(before + 1);
  await expect(page.locator("main dl dt", { hasText: /^Average$/ })).toBeVisible();
});
