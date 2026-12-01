import { expect, test } from "@playwright/test";

import { signUpAndConfirm } from "./helpers";

test("diary logs, tags, likes, activity and the profile sections", async ({ page, browser }) => {
  const user = await signUpAndConfirm(page);
  const slug = "lattafa-khamrah-edp";

  // --- Location shows in the profile header ----------------------------------
  await page.goto("/en/settings/profile");
  await page.getByLabel("Location").fill("Málaga, Spain");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("status")).toBeVisible();

  // --- Log a wear with tags and like the fragrance --------------------------
  await page.goto(`/en/fragrances/${slug}`);
  const log = page.getByRole("form", { name: "Log a wear" });
  await log.getByLabel("Context").selectOption("evening");
  await log.getByLabel("Comment").fill("Dinner with friends.");
  await log.getByLabel("Tags").fill("Winter, Night Out");
  await log.getByRole("button", { name: "Log it" }).click();
  await expect(log.getByRole("status")).toHaveText("Saved to your diary.");
  await expect(page.getByText("You logged it once")).toBeVisible();

  // Invalid tags are rejected with a clear message.
  await log.getByLabel("Tags").fill(Array.from({ length: 11 }, (_, i) => `t${i}`).join(", "));
  await log.getByRole("button", { name: "Log it" }).click();
  await expect(log.getByText(/Tags: up to 10/)).toBeVisible();

  await page.getByRole("button", { name: "Like" }).click();
  await expect(page.getByRole("button", { name: "Liked" })).toHaveAttribute("aria-pressed", "true");

  // Re-rating a fragrance in the collection appears as its own activity.
  const collection = page.getByRole("form", { name: "Your collection" });
  await collection.getByText("Owned", { exact: true }).click();
  await collection.getByLabel("3 stars", { exact: true }).check({ force: true });
  await collection.getByLabel("Tags").fill("Winter, Signature");
  await collection.getByRole("button", { name: "Add to collection" }).click();
  await expect(collection.getByRole("status")).toHaveText("Saved to your collection.");
  await collection.getByLabel("5 stars", { exact: true }).check({ force: true });
  await collection.getByRole("button", { name: "Update" }).click();
  await expect(collection.getByRole("status")).toHaveText("Saved to your collection.");

  // --- Profile header and navigation -----------------------------------------
  await page.goto(`/en/${user.username}`);
  await expect(page.getByText("Málaga, Spain")).toBeVisible();
  const nav = page.getByRole("navigation", { name: "Profile sections" });
  for (const tab of [
    "Overview",
    "Activity",
    "Collection",
    "Diary",
    "Reviews",
    "Wishlist",
    "Lists",
    "Likes",
    "Tags",
    "Network",
  ]) {
    await expect(nav.getByRole("link", { name: tab, exact: true })).toBeVisible();
  }
  await expect(page.locator(`dl a[href="/en/${user.username}/diary"]`)).toHaveText("1");

  // --- Diary: chronological, with the log's details ----------------------------
  await nav.getByRole("link", { name: "Diary", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/${user.username}/diary$`));
  await expect(page.getByText("1 entry")).toBeVisible();
  await expect(page.locator("p", { hasText: "Dinner with friends." })).toBeVisible();
  await expect(page.locator("span", { hasText: /^Evening out$/ })).toBeVisible();

  // Tags were normalised and link to their page.
  await page.getByRole("link", { name: "#night-out" }).click();
  await expect(page.getByRole("heading", { name: "#night-out" })).toBeVisible();
  await expect(page.getByText("1 diary entry")).toBeVisible();
  await nav.getByRole("link", { name: "Tags", exact: true }).click();
  // "winter" is used by the diary log and the collection entry.
  await expect(page.getByRole("link", { name: /#winter\s*2/ })).toBeVisible();
  await page.getByRole("link", { name: /#signature/ }).click();
  await expect(page.getByRole("heading", { name: "In the collection" })).toBeVisible();
  await expect(page.locator("main article")).toHaveCount(1);

  // --- Likes and activity --------------------------------------------------------
  await nav.getByRole("link", { name: "Likes", exact: true }).click();
  await expect(page.getByRole("heading", { name: "1 fragrance" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Khamrah" })).toBeVisible();

  await nav.getByRole("link", { name: "Activity", exact: true }).click();
  await expect(page.getByText(/You logged a wear of/)).toBeVisible();
  await expect(page.getByText(/You liked/)).toBeVisible();
  await expect(page.getByText(/You rated/)).toBeVisible();
  await page.getByRole("link", { name: "Ratings", exact: true }).click();
  await expect(page).toHaveURL(/type=ratings/);
  await expect(page.getByText(/You rated/)).toBeVisible();
  await expect(page.getByText(/You liked/)).toHaveCount(0);
  await page.getByRole("link", { name: "Diary", exact: true }).last().click();
  await expect(page).toHaveURL(/type=diary/);
  await expect(page.getByText(/You liked/)).toHaveCount(0);

  // --- Edit then delete the log ---------------------------------------------------
  await page.goto(`/en/${user.username}/diary`);
  await page.getByText("Edit", { exact: true }).click();
  const edit = page.getByRole("form", { name: "Edit diary entry" });
  await edit.getByLabel("Comment").fill("Dinner with friends — great projection.");
  await edit.getByRole("button", { name: "Save changes" }).click();
  await expect(edit.getByRole("status")).toHaveText("Saved to your diary.");
  await page.reload();
  await expect(page.locator("p", { hasText: "great projection" })).toBeVisible();

  // A visitor sees the public profile but no owner controls.
  const visitor = await browser.newPage();
  await visitor.goto(`/en/${user.username}/diary`);
  await expect(visitor.locator("p", { hasText: "great projection" })).toBeVisible();
  await expect(visitor.getByText("Edit", { exact: true })).toHaveCount(0);
  await expect(visitor.getByRole("link", { name: "Edit profile" })).toHaveCount(0);
  await visitor.close();

  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("Your diary is empty.", { exact: false })).toBeVisible();
});
