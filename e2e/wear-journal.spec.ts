import { expect, test } from "@playwright/test";

import { signUpAndConfirm } from "./helpers";

test("wear journal: details, calendar, history, stats and privacy", async ({ page, browser }) => {
  test.setTimeout(90_000);
  const user = await signUpAndConfirm(page);
  const slug = "lattafa-khamrah-edp";

  // --- Log a wear with the optional details -------------------------------------
  await page.goto(`/en/fragrances/${slug}`);
  const log = page.getByRole("form", { name: "Log a wear" });
  await expect(log.getByLabel("Show on my profile")).not.toBeChecked();
  await log.getByText("More details").click();
  await log.getByLabel("Time").fill("19:30");
  await log.getByLabel("Weather").selectOption("rainy");
  await log.getByLabel("Temperature (°C)").fill("9");
  await log.getByText("Cozy", { exact: true }).click();
  await log.getByText("Confident", { exact: true }).click();
  await log.getByRole("button", { name: "Log it" }).click();
  await expect(log.getByRole("status")).toHaveText("Saved to your diary.");

  // Out-of-range temperatures are refused by the server.
  await log.getByLabel("Temperature (°C)").evaluate((el) => el.removeAttribute("max"));
  await log.getByLabel("Temperature (°C)").fill("80");
  await log.getByRole("button", { name: "Log it" }).click();
  await expect(log.getByText("Temperature must be between -40 and 55 °C.")).toBeVisible();

  // --- Calendar (default view): today is marked and lists the entry ---------------
  await page.getByRole("link", { name: "View history" }).click();
  await expect(page).toHaveURL(new RegExp(`/${user.username}/diary\\?fragrance=${slug}$`));
  await expect(page.getByRole("heading", { name: "Khamrah history" })).toBeVisible();
  await expect(page.getByText("1 wear logged")).toBeVisible();
  await expect(page.getByText("Private", { exact: true })).toBeVisible();

  await page.goto(`/en/${user.username}/diary`);
  const views = page.getByRole("navigation", { name: "Diary views" });
  await expect(views.getByRole("link", { name: "Calendar" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(page.getByText(/Logged 1 of \d+ days/)).toBeVisible();
  const main = page.getByRole("main");
  await expect(main).toContainText("19:30");
  await expect(main).toContainText("Rainy");
  await expect(main).toContainText("Cozy");

  // --- Stats --------------------------------------------------------------------
  await views.getByRole("link", { name: "Stats" }).click();
  await expect(page).toHaveURL(/view=stats/);
  await expect(page.getByText("Wears logged")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Most worn" })).toBeVisible();
  await expect(page.getByText("At least 8 entries are needed to show seasons.")).toBeVisible();

  // --- A visitor sees none of it: wears are private by default ---------------------
  const visitor = await browser.newPage();
  await visitor.goto(`/en/${user.username}/diary`);
  await expect(visitor.getByRole("main")).not.toContainText("Khamrah");
  await visitor.goto(`/en/${user.username}/diary?view=stats`);
  await expect(visitor.getByText("Your diary is empty", { exact: false })).toHaveCount(0);
  await expect(visitor.getByRole("main")).not.toContainText("Khamrah");
  await visitor.close();
});
