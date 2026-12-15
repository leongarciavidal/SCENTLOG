import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("compare fragrances from a fragrance page, add one by search and share the link", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await page.goto("/en/fragrances/dior-sauvage-edt");
  await page.getByRole("main").getByRole("link", { name: "Compare", exact: true }).click();
  await expect(page).toHaveURL(/\/en\/compare\?f=dior-sauvage-edt$/);
  await expect(page.getByText("Add at least one more fragrance")).toBeVisible();

  // Add a second fragrance through the search.
  const search = page.getByRole("combobox", { name: "Add a fragrance" });
  await search.fill("dior homme");
  const option = page.getByRole("option", { name: /Dior Homme/ }).first();
  await expect(option).toBeVisible();
  await option.click();
  await expect(page).toHaveURL(/f=dior-sauvage-edt,dior-homme-[a-z]+$/);

  // The same fragrance cannot be added twice: it is shown as already added.
  await search.fill("sauvage");
  await expect(
    page.getByRole("option", { name: /Sauvage.*EDT/ }).filter({ hasText: "Added" }),
  ).toBeVisible();
  await search.press("Escape");

  await expect(page.getByRole("heading", { name: "What they share" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Side by side" })).toBeVisible();
  // Links to each fragrance page.
  await expect(page.getByRole("link", { name: "Open page →" })).toHaveCount(2);

  // The shared URL opens exactly the same comparison in a fresh context.
  const url = page.url();
  const other = await page.context().browser()!.newContext();
  const visitor = await other.newPage();
  await visitor.goto(url);
  await expect(visitor.getByRole("heading", { name: "Sauvage", level: 2 })).toBeVisible();
  await expect(visitor.getByRole("heading", { name: "Dior Homme", level: 2 })).toBeVisible();
  await other.close();

  // Removing one goes back to a single fragrance.
  await page.getByRole("link", { name: /Remove Dior Homme/ }).click();
  await expect(page).toHaveURL(/\/en\/compare\?f=dior-sauvage-edt$/);
});

test("compare URLs are cleaned: duplicates, unknown slugs and repeated parameters", async ({
  page,
}) => {
  await page.goto("/en/compare?f=dior-sauvage-edt,dior-sauvage-edt,DIOR-HOMME-EDT");
  await expect(page).toHaveURL(/\/en\/compare\?f=dior-sauvage-edt,dior-homme-edt$/);

  await page.goto("/en/compare?f=dior-sauvage-edt&f=dior-homme-edt");
  await expect(page).toHaveURL(/\/en\/compare\?f=dior-sauvage-edt,dior-homme-edt$/);

  await page.goto("/en/compare?f=dior-sauvage-edt,not-a-real-fragrance-xyz");
  await expect(page.getByText("One fragrance in this link is no longer")).toBeVisible();
  await page.getByRole("link", { name: "Clean up the link" }).click();
  await expect(page).toHaveURL(/\/en\/compare\?f=dior-sauvage-edt$/);
});

test("compare page is accessible", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/en/compare?f=dior-sauvage-edt,dior-sauvage-edp,dior-homme-edt");
  await expect(page.getByRole("heading", { name: "What they share" })).toBeVisible();
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .exclude("nextjs-portal")
    .analyze();
  expect(results.violations).toEqual([]);
});
