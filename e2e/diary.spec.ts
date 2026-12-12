import { expect, test, type Page } from "@playwright/test";

import { accountMenu, rate, signOut, signUpAndConfirm } from "./helpers";

const diaryForm = (page: Page) => page.getByRole("form", { name: "Your collection" });

test("visitors are invited to sign in and come back to the fragrance", async ({ page }) => {
  const user = await signUpAndConfirm(page);
  await signOut(page);

  await page.goto("/en/fragrances/diptyque-tam-dao-edt");
  await expect(diaryForm(page)).toHaveCount(0);
  await page.locator("main").getByRole("link", { name: "Sign in", exact: true }).click();
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill(user.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/en\/fragrances\/diptyque-tam-dao-edt$/);
  await expect(diaryForm(page)).toBeVisible();
});

test("log, rate, make private, pick as favourite and remove a fragrance", async ({
  page,
  browser,
}) => {
  const user = await signUpAndConfirm(page);
  const slug = "guerlain-habit-rouge-edt";

  // --- Log it as Owned with 4.5 stars ------------------------------------
  await page.goto(`/en/fragrances/${slug}`);
  const form = diaryForm(page);
  // Only "Owned" and "Wishlist" are offered.
  await expect(form.locator(`input[name="status"]`)).toHaveCount(2);
  await expect(form.getByText("Tested", { exact: true })).toHaveCount(0);
  await expect(form.getByText("Finished", { exact: true })).toHaveCount(0);
  await form.getByText("Owned", { exact: true }).click();
  await form.getByLabel("Personal notes").fill("Grandfather's coat, in the best way.");
  await form.getByRole("button", { name: "Add to collection" }).click();
  await expect(form.getByRole("status")).toHaveText("Saved to your collection.");
  await expect(form.getByRole("button", { name: "Update" })).toBeVisible();
  await expect(page.getByText(/In \d+ diar(y|ies)/)).toBeVisible();
  // The rating is separate from the collection form and saves on click.
  await rate(page, "4.5 stars");
  await expect(
    page.getByRole("group", { name: "Your rating" }).first().getByText("4.5"),
  ).toBeVisible();

  // --- Profile and collection --------------------------------------------
  // The account menu closes after choosing an item, even on the same page.
  const menu = page.locator("header details");
  await accountMenu(page).click();
  await expect(menu).toHaveAttribute("open", "");
  await page.locator("header").getByRole("link", { name: "Profile", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/en/${user.username}$`));
  await expect(menu).not.toHaveAttribute("open", "");
  await accountMenu(page).click();
  await page.locator("header").getByRole("link", { name: "Profile", exact: true }).click();
  await expect(menu).not.toHaveAttribute("open", "");
  // Escape and clicks outside close it too.
  await accountMenu(page).click();
  await page.keyboard.press("Escape");
  await expect(menu).not.toHaveAttribute("open", "");
  await accountMenu(page).click();
  await page.locator("main").click({ position: { x: 5, y: 5 } });
  await expect(menu).not.toHaveAttribute("open", "");

  const collectionStat = page.locator(`dl a[href="/en/${user.username}/collection"]`);
  await expect(collectionStat).toHaveText("1");
  await expect(page.getByText(/Tested|Finished/)).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Habit Rouge" })).toBeVisible();

  await page.getByRole("link", { name: "View full collection" }).click();
  await expect(page).toHaveURL(new RegExp(`/en/${user.username}/collection$`));
  await expect(page.locator("main article")).toHaveCount(1);
  const profileNav = page.getByRole("navigation", { name: "Profile sections" });
  await profileNav.getByRole("link", { name: "Wishlist" }).click();
  await expect(page).toHaveURL(new RegExp(`/en/${user.username}/wishlist$`));
  await expect(page.locator("main article")).toHaveCount(0);

  // --- Validation: a future date is rejected by the server ----------------
  await page.goto(`/en/fragrances/${slug}`);
  await form.getByLabel("Date added").evaluate((el) => el.removeAttribute("max"));
  await form.getByLabel("Date added").fill("2999-01-01");
  await form.getByRole("button", { name: "Update" }).click();
  await expect(form.getByText("Choose a valid date that is not in the future.")).toBeVisible();

  // --- Make it a private wishlist entry -----------------------------------
  await page.reload();
  await form.getByText("Wishlist", { exact: true }).click();
  await form.getByLabel("Keep this entry private").check();
  await form.getByRole("button", { name: "Update" }).click();
  await expect(form.getByRole("status")).toHaveText("Saved to your collection.");

  // The owner still sees it (marked private)…
  await page.goto(`/en/${user.username}/wishlist`);
  await expect(page.locator("main article")).toHaveCount(1);
  await expect(page.locator("main article").getByText("Private")).toBeVisible();

  // …but a signed-out visitor does not.
  const visitor = await browser.newPage();
  await visitor.goto(`/en/${user.username}/collection`);
  await expect(visitor.getByText("Nothing here yet.")).toBeVisible();
  await visitor.goto(`/en/${user.username}/wishlist`);
  await expect(visitor.locator("main article")).toHaveCount(0);
  await visitor.close();

  // --- Top four --------------------------------------------------------------
  await page.goto("/en/settings/favorites");
  // Search the whole catalogue, add two, reorder, remove one and save.
  await page.getByLabel("Search the catalogue").fill("habit rouge");
  await page.getByRole("button", { name: /Guerlain — Habit Rouge EDT/ }).click();
  await page.getByLabel("Search the catalogue").fill("aventus creed");
  await page
    .getByRole("button", { name: /Creed — Aventus/ })
    .first()
    .click();
  await page.getByRole("button", { name: "Move favourite 2 left" }).click();
  await page.getByRole("button", { name: "Remove Aventus" }).click();
  await page.getByRole("button", { name: "Save top four" }).click();
  await expect(page.getByRole("status")).toHaveText("Top four saved.");
  await page.goto(`/en/${user.username}`);
  await expect(page.getByRole("link", { name: "Guerlain Habit Rouge", exact: true })).toBeVisible();

  // --- Remove from diary ---------------------------------------------------
  await page.goto(`/en/fragrances/${slug}`);
  page.once("dialog", (dialog) => dialog.accept());
  await form.getByRole("button", { name: "Remove from collection" }).click();
  await expect(form.getByRole("button", { name: "Add to collection" })).toBeVisible();
  await page.goto(`/en/${user.username}/collection`);
  await expect(page.getByText("Nothing here yet.")).toBeVisible();
});

test("several bottles of one fragrance are one entry with quantity and sizes", async ({ page }) => {
  await signUpAndConfirm(page);
  await page.goto("/en/fragrances/ysl-y-edp");
  const form = diaryForm(page);
  await form.getByText("Owned", { exact: true }).click();
  await form.getByLabel("Bottles", { exact: true }).fill("1");
  await form.getByLabel("Size of each bottle (ml)").fill("200, 60");
  await form.getByRole("button", { name: "Add to collection" }).click();
  await expect(form.getByText("There are more sizes than bottles.")).toBeVisible();

  await form.getByLabel("Bottles", { exact: true }).fill("2");
  await form.getByRole("button", { name: "Add to collection" }).click();
  await expect(form.getByRole("status")).toHaveText("Saved to your collection.");

  await page.reload();
  await expect(diaryForm(page).getByLabel("Bottles", { exact: true })).toHaveValue("2");
  await expect(diaryForm(page).getByLabel("Size of each bottle (ml)")).toHaveValue("200, 60");
  // Wishlist entries have no bottles, so the fields are hidden.
  await diaryForm(page).getByText("Wishlist", { exact: true }).click();
  await expect(diaryForm(page).getByLabel("Bottles", { exact: true })).toHaveCount(0);
});

test("collection filters by house and kind, and shows its numbers", async ({ page }) => {
  await page.goto("/en/bolsillo_pablo/collection");
  const stats = page.getByRole("region", { name: "The collection in numbers" });
  await expect(stats).toBeVisible();
  await expect(stats.getByText("Houses with most bottles")).toBeVisible();

  // A house in the stats opens the filtered shelf; the numbers step aside.
  await stats.getByRole("listitem").first().getByRole("link").click();
  await expect(page).toHaveURL(/brand=/);
  await expect(stats).toHaveCount(0);
  await expect(page.getByLabel("House", { exact: true })).not.toHaveValue("");
  await expect(page.getByText(/shown/)).toBeVisible();

  // Kind-of-house chips filter and mark the current one.
  await page.goto("/en/bolsillo_pablo/collection");
  const kinds = page.getByRole("list", { name: "Filter by kind of house" });
  await kinds.getByRole("link", { name: "Middle Eastern" }).click();
  await expect(page).toHaveURL(/segment=middle_eastern/);
  await expect(
    page
      .getByRole("list", { name: "Filter by kind of house" })
      .getByRole("link", { name: "Middle Eastern" }),
  ).toHaveAttribute("aria-current", "true");
});
