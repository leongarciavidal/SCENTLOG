import { expect, test } from "@playwright/test";

import { signUpAndConfirm } from "./helpers";

const SLUG = "creed-aventus-edp";

test("review editor: draft survives a reload, preview, rating and wear votes persist", async ({
  page,
}) => {
  const user = await signUpAndConfirm(page);
  const text = `Smoky pineapple and birch for ${user.username}.`;
  await page.goto(`/en/fragrances/${SLUG}`);
  const editor = page.getByRole("form", { name: "Write a review" });
  await expect(editor.getByRole("button", { name: "Publish review" })).toBeDisabled();

  // Draft: typed text is kept locally and offered back after a reload.
  await editor.getByLabel("Review").fill(text);
  await page.waitForTimeout(900);
  await page.reload();
  await expect(editor.getByText("We brought back the draft")).toBeVisible();
  await expect(editor.getByLabel("Review")).toHaveValue(text);

  // Preview shows the text as it will be published.
  await editor.getByRole("tab", { name: "Preview" }).click();
  await expect(editor.getByText("How your review will look")).toBeVisible();
  await expect(editor.getByRole("paragraph").filter({ hasText: text })).toBeVisible();
  await editor.getByRole("tab", { name: "Write" }).click();

  // Rating (half stars), performance and wear votes, all optional.
  await editor.getByRole("radio", { name: "4.5 stars", exact: true }).locator("xpath=..").click();
  await editor.getByLabel("Longevity: 4/5").check({ force: true });
  await editor.getByText("Summer", { exact: true }).click();
  await editor.getByText("Daytime", { exact: true }).click();
  await editor.getByRole("button", { name: "Publish review" }).click();
  await expect(page.getByRole("form", { name: "Your review" }).getByRole("status")).toHaveText(
    "Review published.",
  );

  // Persisted: after a reload the review shows the votes, the rating widget
  // has the rating, and the draft is gone.
  await page.reload();
  const card = page.locator("article", { hasText: text });
  await expect(card.getByText("Recommends it for")).toBeVisible();
  await expect(card.getByText("Summer", { exact: true })).toBeVisible();
  await expect(card.getByText("Daytime", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("group", { name: "Your rating" }).first().getByText("4.5"),
  ).toBeVisible();
  const edit = page.getByRole("form", { name: "Your review" });
  await expect(edit.getByText("We brought back the draft")).toHaveCount(0);
  await expect(edit.getByRole("checkbox", { name: "Summer" })).toBeChecked();
});
