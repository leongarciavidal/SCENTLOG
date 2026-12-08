import { expect, test } from "@playwright/test";

import { signUpAndConfirm } from "./helpers";

test("quick log: search with typos, one-click log, detailed log, undo", async ({ page }) => {
  test.setTimeout(120_000);
  const user = await signUpAndConfirm(page);

  // --- Open from the header button --------------------------------------------
  await page.goto("/en");
  await page.getByRole("button", { name: "Log", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Quick log" });
  await expect(dialog).toBeVisible();
  const search = dialog.getByRole("combobox", { name: "Search a fragrance to log..." });
  await expect(search).toBeFocused();

  // Typo tolerant: "aventis cred" finds Creed Aventus, ranked first.
  await search.fill("aventis cred");
  const first = dialog.getByRole("option").first();
  await expect(first).toContainText("Aventus");
  await expect(first).toContainText("Creed");

  // --- One click: log today, nothing else ---------------------------------------
  await first.getByRole("button", { name: /^Log .* today$/ }).click();
  await expect(dialog.getByRole("status")).toContainText("Logged");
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
  await form.getByRole("button", { name: "Log", exact: true }).click();
  await expect(dialog.getByRole("status")).toContainText("Logged");

  // Escape closes; "L" opens again from anywhere (outside text fields).
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await page.goto("/en/fragrances");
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
  await page.goto(`/en/${user.username}/activity`);
  await expect(page.getByRole("main")).toContainText("Aventus");

  // --- Undo removes the log ------------------------------------------------------
  await page.getByRole("button", { name: "Log", exact: true }).first().click();
  const again = page.getByRole("dialog", { name: "Quick log" });
  await again.getByRole("combobox").fill("philosykos");
  await again
    .getByRole("option")
    .first()
    .getByRole("button", { name: /^Log .* today$/ })
    .click();
  await expect(again.getByRole("status")).toContainText("Logged");
  await again.getByRole("button", { name: "Undo" }).click();
  await expect(again.getByRole("combobox")).toBeFocused();
  await page.keyboard.press("Escape");
  await page.goto(`/en/${user.username}/diary`);
  await expect(page.getByRole("main")).not.toContainText("Philosykos");
});

test("quick log button sends visitors to sign in", async ({ page }) => {
  await page.goto("/en/fragrances");
  const log = page.getByRole("link", { name: "Log", exact: true });
  await expect(log).toHaveAttribute("title", "Sign in to log fragrances");
  await log.click();
  await expect(page).toHaveURL(/\/en\/login/);
});
