import { expect, test } from "@playwright/test";

import { rate, signUpAndConfirm } from "./helpers";

test("discover: instant search tolerates typos and links to houses, notes and fragrances", async ({
  page,
}) => {
  await page.goto("/en/discover");
  const search = page.getByRole("searchbox", { name: "Search fragrances, houses or notes" });
  await search.fill("montal");
  await expect(page.getByRole("link", { name: /House\s*Montale/ })).toBeVisible();
  await search.fill("aventis");
  await expect(page.getByRole("link", { name: /Creed\s*Aventus\b/ }).first()).toBeVisible();
  await search.fill("vanila");
  await page.getByRole("link", { name: /Note\s*Vanilla/ }).click();
  await expect(page).toHaveURL(/\/en\/fragrances\?note=vanilla/);
  await expect(page.getByRole("link", { name: /Remove filter: Note: Vanilla/ })).toBeVisible();

  // Nothing close at all: a designed empty state, no results list.
  await page.goto("/en/discover");
  await search.fill("zzqqxx");
  await expect(page.getByText("Nothing looks like “zzqqxx”.")).toBeVisible();

  // Enter runs the full search; a typo falls back to close matches.
  await search.fill("aventis");
  await search.press("Enter");
  await expect(page).toHaveURL(/\/en\/fragrances\?q=aventis/);
  await expect(page.getByText(/Nothing matches “aventis” exactly/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Aventus", exact: true })).toBeVisible();
});

test("discover: explore links open the filtered catalogue", async ({ page }) => {
  await page.goto("/en/discover");
  const explore = page.locator("section", {
    has: page.getByRole("heading", { name: "Explore by what you like" }),
  });
  await explore.getByRole("link", { name: "France", exact: false }).first().click();
  await expect(page).toHaveURL(/country=FR/);
  await expect(page.getByRole("link", { name: /Remove filter: Country: France/ })).toBeVisible();
  await expect(page.getByText(/^\d[\d,]* fragrances$/)).toBeVisible();

  await page.goto("/en/discover");
  await explore.getByRole("link", { name: "Niche" }).click();
  await expect(page).toHaveURL(/segment=niche/);

  // Sort by date added exists and works.
  await page.goto("/en/fragrances?sort=added");
  await expect(page.locator("article").first()).toBeVisible();
});

test("discover: recommendations need three liked fragrances and explain themselves", async ({
  page,
}) => {
  await signUpAndConfirm(page);
  await page.goto("/en/discover");
  await expect(page.getByText("Almost ready to recommend")).toBeVisible();

  for (const slug of [
    "creed-aventus-edp",
    "hermes-terre-d-hermes-edt",
    "tom-ford-tobacco-vanille-edp",
  ]) {
    await page.goto(`/en/fragrances/${slug}`);
    await rate(page, "4.5 stars");
  }
  await page.goto("/en/discover");
  const forYou = page.getByRole("list", { name: "For you" });
  await expect(forYou).toBeVisible();
  await expect(
    forYou.getByText(/(Shares .+ with|, like|accord, like|By .+, like)/).first(),
  ).toBeVisible();
  // Never recommends what the user has already logged.
  await expect(forYou.getByRole("link", { name: "Aventus", exact: true })).toHaveCount(0);
});
