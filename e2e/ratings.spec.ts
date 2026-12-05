import { expect, test } from "@playwright/test";

import { rate, signUpAndConfirm } from "./helpers";

const SLUG = "hermes-terre-d-hermes-edt";

test("rate, change and remove a rating; community stats, profile and rankings follow", async ({
  page,
  browser,
}) => {
  const user = await signUpAndConfirm(page);
  await page.goto(`/en/fragrances/${SLUG}`);
  const community = page.locator('section[aria-labelledby="community-rating-title"]');
  await expect(community.getByRole("heading", { name: "Community rating" })).toBeVisible();
  const countText = community.getByText(/^\d+ ratings?$/);
  const baseCount =
    (await countText.count()) > 0 ? Number.parseInt((await countText.textContent()) ?? "0", 10) : 0;

  // Rate without adding to the collection.
  await rate(page, "4 stars");
  await page.reload();
  await expect(
    community.getByText(`${baseCount + 1} rating${baseCount + 1 === 1 ? "" : "s"}`, {
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("group", { name: "Your rating" }).first().getByText("4.0"),
  ).toBeVisible();
  await expect(community.getByRole("figure")).toBeVisible();

  // Change it: still one rating from this user.
  await rate(page, "2.5 stars");
  await page.reload();
  await expect(
    community.getByText(`${baseCount + 1} rating${baseCount + 1 === 1 ? "" : "s"}`, {
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("group", { name: "Your rating" }).first().getByText("2.5"),
  ).toBeVisible();

  // It is not part of the collection.
  await page.goto(`/en/${user.username}`);
  await expect(page.locator(`dl a[href="/en/${user.username}/collection"]`)).toHaveText("0");
  await expect(page.locator(`dl a[href="/en/${user.username}/ratings"]`)).toHaveText("1");

  // Profile → Ratings: list, mean, date.
  await page
    .getByRole("navigation", { name: "Profile sections" })
    .getByRole("link", { name: "Ratings", exact: true })
    .click();
  await expect(page).toHaveURL(new RegExp(`/${user.username}/ratings$`));
  await expect(page.getByText("1 fragrance rated")).toBeVisible();
  await expect(page.getByRole("link", { name: /Terre d'Hermès/ })).toBeVisible();
  await expect(page.getByRole("img", { name: "Rating: 2.5 out of 5" })).toBeVisible();

  // Rankings: the fragrance is ranked; filters work.
  await page.goto("/en/rankings?kind=popular&brand=hermes");
  await expect(page.getByRole("link", { name: /Terre d'Hermès/ }).first()).toBeVisible();
  await page.goto("/en/rankings?kind=popular&brand=hermes&gender=feminine&concentration=extrait");
  await expect(page.getByText("No rated fragrance matches these filters.")).toBeVisible();

  // Visitors see the community block but must sign in to rate.
  const visitor = await browser.newPage();
  await visitor.goto(`/en/fragrances/${SLUG}`);
  await expect(visitor.getByRole("link", { name: "Sign in to rate this fragrance" })).toBeVisible();
  await expect(visitor.getByRole("group", { name: "Your rating" })).toHaveCount(0);
  await visitor.close();

  // Remove the rating.
  await page.goto(`/en/fragrances/${SLUG}`);
  await page
    .getByRole("group", { name: "Your rating" })
    .getByRole("button", { name: "Remove" })
    .click();
  await expect(
    page.getByRole("group", { name: "Your rating" }).first().getByText("Rate this fragrance"),
  ).toBeVisible();
  await page.goto(`/en/${user.username}/ratings`);
  await expect(
    page.getByText("You haven't rated any fragrances yet.", { exact: false }),
  ).toBeVisible();
});
