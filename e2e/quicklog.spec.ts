import { expect, test } from "./test";

import { accountMenu, signUpAndConfirm } from "./helpers";

test("quick log: search with typos, one-click log, detailed log, undo", async ({ page }) => {
  test.setTimeout(120_000);
  const user = await signUpAndConfirm(page);

  // --- Open from the header button --------------------------------------------
  await page.goto("/en");
  const dialog = page.getByRole("dialog", { name: "Quick log" });
  await expect(async () => {
    await page.getByRole("button", { name: "Log", exact: true }).click();
    await expect(dialog).toBeVisible({ timeout: 1_500 });
  }).toPass();
  const search = dialog.getByRole("combobox", { name: "Search a fragrance to log or add..." });
  await expect(search).toBeFocused();

  // Typo tolerant: "aventis cred" finds Creed Aventus, ranked first.
  await search.fill("aventis cred");
  const first = dialog.getByRole("option").first();
  await expect(first).toContainText("Aventus");
  await expect(first).toContainText("Creed");

  // --- One click: log today, nothing else ---------------------------------------
  await first.getByRole("button", { name: /^Log .* today$/ }).click();
  await expect(dialog.getByRole("status")).toContainText("Wear logged");
  await expect(page).toHaveURL(/\/en$/); // never left the page

  // --- Keyboard: log another, arrows + Enter open the details ---------------------
  await dialog.getByRole("button", { name: "Log another" }).click();
  await expect(search).toBeFocused();
  await search.fill("tobaco vanile");
  await expect(dialog.getByRole("option").first()).toContainText("Tobacco Vanille");
  await search.press("Enter");
  const form = dialog.getByRole("form", { name: "Log fragrance" });
  await expect(form).toBeVisible();
  await form.getByRole("radio", { name: "4.5 stars", exact: true }).locator("xpath=..").click();
  await form.getByLabel(/Review/).fill("Honeyed tobacco, perfect for winter nights.");
  await form.getByRole("button", { name: "Log wear", exact: true }).click();
  await expect(dialog.getByRole("status")).toContainText("Wear logged");

  // Escape closes; "L" opens again from anywhere (outside text fields).
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await page.goto("/en/fragrances");
  // The shortcut listens once the header knows who is signed in.
  await expect(accountMenu(page)).toBeVisible();
  await page.locator("body").press("l");
  await expect(page.getByRole("dialog", { name: "Quick log" })).toBeVisible();
  // A click on the backdrop closes it too.
  await page.mouse.click(5, 5);
  await expect(page.getByRole("dialog", { name: "Quick log" })).toBeHidden();

  // --- Same data as logging from the fragrance page --------------------------------
  await page.goto(`/en/${user.username}/diary`);
  await expect(page.getByRole("main")).toContainText("Aventus");
  await expect(page.getByRole("main")).toContainText("Tobacco Vanille");
  await page.goto(`/en/${user.username}/reviews`);
  await expect(page.getByText("Honeyed tobacco, perfect for winter nights.")).toBeVisible();
  await page.goto(`/en/${user.username}/ratings`);
  await expect(page.getByRole("main")).toContainText("Tobacco Vanille");
  // Wears are private by default: no public activity for the one-click log,
  // and a visitor does not see it in the diary.
  await page.goto(`/en/${user.username}/activity`);
  await expect(page.getByRole("main")).not.toContainText("Aventus");
  const visitor = await page.context().browser()!.newPage();
  await visitor.goto(`/en/${user.username}/diary`);
  await expect(visitor.getByRole("main")).not.toContainText("Aventus");
  await visitor.close();

  // --- Undo removes the log ------------------------------------------------------
  await page.getByRole("button", { name: "Log", exact: true }).first().click();
  const again = page.getByRole("dialog", { name: "Quick log" });
  await again.getByRole("combobox").fill("philosykos");
  await again
    .getByRole("option")
    .first()
    .getByRole("button", { name: /^Log .* today$/ })
    .click();
  await expect(again.getByRole("status")).toContainText("Wear logged");
  await again.getByRole("button", { name: "Undo" }).click();
  await expect(again.getByRole("combobox")).toBeFocused();
  await page.keyboard.press("Escape");
  await page.goto(`/en/${user.username}/diary`);
  await expect(page.getByRole("main")).not.toContainText("Philosykos");
});

test("quick log: add to collection, log a wear, or both", async ({ page }) => {
  test.setTimeout(150_000);
  const user = await signUpAndConfirm(page);
  const dialog = page.getByRole("dialog", { name: "Quick log" });
  const search = dialog.getByRole("combobox");
  const collectionStat = page
    .getByRole("main")
    .locator(`a[href$="/${user.username}/collection"]`, { hasText: /\d/ })
    .first();
  const diaryStat = page
    .getByRole("main")
    .locator(`a[href$="/${user.username}/diary"]`, { hasText: /\d/ })
    .first();
  // Retried: a click that lands before the page has hydrated does nothing.
  const openQuickLog = () =>
    expect(async () => {
      await page.getByRole("button", { name: "Log", exact: true }).first().click();
      await expect(dialog).toBeVisible({ timeout: 1_500 });
    }).toPass();
  const pick = async (query: string, name: string) => {
    await search.fill(query);
    await expect(dialog.getByRole("option").first()).toContainText(name);
    await search.press("Enter");
    return dialog.getByRole("form", { name: "Log fragrance" });
  };

  // --- A) Add to collection only ------------------------------------------------
  await page.goto(`/en/${user.username}`);
  await expect(collectionStat).toHaveText("0");
  await openQuickLog();
  let form = await pick("arabians tonka", "Arabians Tonka");
  // The three options, with the wear log as the default.
  await expect(form.getByRole("radio", { name: "Add to collection" })).toBeVisible();
  await expect(form.getByRole("radio", { name: "Log a wear" })).toBeChecked();
  await expect(form.getByRole("radio", { name: "Both" })).toBeVisible();
  await form.getByText("Add to collection", { exact: true }).click();
  // No date / rating / review: adding to the collection logs nothing.
  await expect(form.getByLabel("Date")).toHaveCount(0);
  await form.getByRole("button", { name: "Add to collection", exact: true }).click();
  await expect(dialog.getByRole("status")).toContainText("Added to your collection");
  await expect(page).toHaveURL(new RegExp(`/en/${user.username}$`)); // never left the page

  await dialog.getByRole("button", { name: "Log another" }).click();
  // Now marked in the results, and the form only offers logging a wear.
  await search.fill("arabians tonka");
  await expect(dialog.getByRole("option").first()).toContainText("In your collection");
  await expect(
    dialog
      .getByRole("option")
      .first()
      .getByRole("button", { name: /to your collection$/ }),
  ).toHaveCount(0);
  await page.keyboard.press("Escape");

  await page.reload();
  await expect(collectionStat).toHaveText("1");
  await expect(diaryStat).toHaveText("0");
  await page.goto(`/en/${user.username}/collection`);
  await expect(page.getByRole("main")).toContainText("Arabians Tonka");

  // --- B) Log a wear of a fragrance already in the collection ----------------------
  await openQuickLog();
  form = await pick("arabians tonka", "Arabians Tonka");
  await expect(form.getByText("In your collection").first()).toBeVisible();
  await expect(form.getByRole("radio", { name: "In your collection" })).toBeDisabled();
  await expect(form.getByRole("radio", { name: "Both" })).toBeDisabled();
  await expect(form.getByRole("radio", { name: "Log a wear" })).toBeChecked();
  await form.getByRole("button", { name: "Log wear", exact: true }).click();
  await expect(dialog.getByRole("status")).toContainText("Wear logged");
  // Wears can be logged again and again.
  await dialog.getByRole("button", { name: "Log another" }).click();
  form = await pick("arabians tonka", "Arabians Tonka");
  await expect(form).toContainText("You already logged it today");
  await form.getByRole("button", { name: "Log wear", exact: true }).click();
  await expect(dialog.getByRole("status")).toContainText("Wear logged");
  await page.keyboard.press("Escape");

  // --- C) Both at once, with a rating -------------------------------------------
  await openQuickLog();
  form = await pick("aventis cred", "Aventus");
  await form.getByText("Both", { exact: true }).click();
  await form.getByRole("radio", { name: "4 stars", exact: true }).locator("xpath=..").click();
  await form.getByRole("button", { name: "Add and log", exact: true }).click();
  await expect(dialog.getByRole("status")).toContainText("Added and logged");
  await dialog.getByRole("link", { name: "View my collection" }).click();
  await expect(page).toHaveURL(new RegExp(`/en/${user.username}/collection$`));
  await expect(page.getByRole("main")).toContainText("Aventus");
  await expect(page.getByRole("main")).toContainText("Arabians Tonka");

  // Stats: 2 in the collection, 3 wears; the rating and the activity are there.
  await page.goto(`/en/${user.username}`);
  await expect(collectionStat).toHaveText("2");
  await expect(diaryStat).toHaveText("3");
  await page.goto(`/en/${user.username}/diary`);
  await expect(page.getByRole("main")).toContainText("Arabians Tonka");
  await expect(page.getByRole("main")).toContainText("Aventus");
  await page.goto(`/en/${user.username}/ratings`);
  await expect(page.getByRole("main")).toContainText("Aventus");
  await page.goto(`/en/${user.username}/activity`);
  await expect(page.getByRole("main")).toContainText("Aventus");
  await expect(page.getByRole("main")).toContainText("Arabians Tonka");

  // --- One-click add from the results: a double click adds it once; undo -------------
  await openQuickLog();
  await search.fill("philosykos");
  await dialog
    .getByRole("option")
    .first()
    .getByRole("button", { name: /to your collection$/ })
    .dblclick();
  await expect(dialog.getByRole("status")).toContainText("Added to your collection");
  await page.keyboard.press("Escape");
  await page.reload();
  await expect(collectionStat).toHaveText("3");
  await expect(diaryStat).toHaveText("3");

  await openQuickLog();
  await search.fill("tobaco vanile");
  await dialog
    .getByRole("option")
    .first()
    .getByRole("button", { name: /to your collection$/ })
    .click();
  await expect(dialog.getByRole("status")).toContainText("Added to your collection");
  await dialog.getByRole("button", { name: "Undo" }).click();
  await expect(search).toBeFocused();
  await page.keyboard.press("Escape");
  await page.goto(`/en/${user.username}/collection`);
  await expect(page.getByRole("main")).toContainText("Philosykos");
  await expect(page.getByRole("main")).not.toContainText("Tobacco Vanille");
});

test("quick log button sends visitors to sign in", async ({ page }) => {
  await page.goto("/en/fragrances");
  const log = page.getByRole("link", { name: "Log", exact: true });
  await expect(log).toHaveAttribute("title", "Sign in to log fragrances");
  await log.click();
  await expect(page).toHaveURL(/\/en\/login/);
});
