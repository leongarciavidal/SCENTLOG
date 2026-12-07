import { expect, test } from "@playwright/test";

import { makeAdmin, signUpAndConfirm } from "./helpers";

// Internal panel for official sources: hidden from regular users, usable by admins.
test("only admins reach the official sources panel and can queue a fragrance", async ({ page }) => {
  test.setTimeout(120_000);
  const user = await signUpAndConfirm(page);

  const denied = await page.goto("/en/admin/sources");
  expect(denied?.status()).toBe(404);

  await makeAdmin(user.username);
  await page.goto("/en/admin/sources?filter=unresearched&q=terre");
  await expect(page.getByRole("heading", { level: 1, name: "Official sources" })).toBeVisible();
  await expect(page.getByText("Coverage by house")).toBeVisible();

  // Any filter: find Terre d'Hermès and send it back to the research queue.
  for (const filter of ["unresearched", "not_found", "pending", "verified"]) {
    await page.goto(`/en/admin/sources?filter=${filter}&q=terre%20d%20hermes`);
    if ((await page.getByRole("link", { name: /Terre d'Hermès/ }).count()) > 0) break;
  }
  const row = page
    .locator("li", { has: page.getByRole("link", { name: /Terre d'Hermès/ }) })
    .first();
  await row.getByRole("button", { name: "Search again" }).click();
  await expect(row.getByRole("status")).toHaveText("Saved.");
});
