import { expect, test } from "@playwright/test";

import { signUpAndConfirm } from "./helpers";

test("create, share, like, save, edit and delete a layering", async ({ browser }) => {
  test.setTimeout(120_000);
  const ownerContext = await browser.newContext();
  const owner = await ownerContext.newPage();
  const ownerUser = await signUpAndConfirm(owner);

  // --- Start from a fragrance page -------------------------------------------
  await owner.goto("/en/fragrances/diptyque-philosykos-edt");
  await owner.getByRole("link", { name: /Create a layering with this fragrance/ }).click();
  await expect(owner).toHaveURL(/\/en\/layering\/new\?with=/);
  await expect(owner.getByText("Add at least 2 fragrances.").first()).toBeVisible();
  const save = owner.getByRole("button", { name: "Save layering" });
  await expect(save).toBeDisabled();

  // --- Add two more via search -------------------------------------------------
  const search = owner.getByRole("searchbox", { name: "Search a fragrance" });
  await search.fill("jardin sur le nil");
  await owner.getByRole("button", { name: "+ Add" }).first().click();
  await search.fill("terre d'hermes");
  await owner.getByRole("button", { name: "+ Add" }).first().click();

  // Three fragrances split evenly (33 / 33 / 34).
  const shares = owner.getByRole("spinbutton");
  await expect(shares).toHaveCount(3);
  await expect(shares.nth(0)).toHaveValue("33");
  await expect(shares.nth(2)).toHaveValue("34");

  // Setting one share rebalances the others so the total stays 100.
  await shares.nth(0).fill("60");
  await expect(shares.nth(0)).toHaveValue("60");
  await expect(owner.getByText("Total: 100 %")).toBeVisible();

  await owner.getByLabel("Layering name").fill("Fig garden at noon");
  await owner.getByLabel("Description").fill("Milky fig over green citrus.");
  await owner.getByLabel("How to apply it").fill("Fig on the chest, the rest on the wrists.");
  await save.click();

  // --- Detail page ---------------------------------------------------------------
  await expect(owner).toHaveURL(/\/en\/layering\/[0-9a-f-]+$/);
  await expect(owner.getByRole("heading", { level: 1 })).toHaveText("Fig garden at noon");
  await expect(owner.getByText("Milky fig over green citrus.")).toBeVisible();
  await expect(owner.locator("main ol > li").first()).toContainText("60 %");
  const url = owner.url();

  // It shows on the owner's profile tab and on the fragrance page.
  await owner.goto(`/en/${ownerUser.username}/layering`);
  await expect(owner.getByRole("link", { name: "Fig garden at noon" })).toBeVisible();
  await owner.goto("/en/fragrances/diptyque-philosykos-edt");
  await expect(owner.getByRole("link", { name: "Fig garden at noon" })).toBeVisible();

  // --- A visitor sees it read-only ------------------------------------------------
  const visitorContext = await browser.newContext();
  const visitor = await visitorContext.newPage();
  await visitor.goto(url.replace(/^.*\/en\//, "/en/"));
  await expect(visitor.getByRole("link", { name: "Sign in to like or save" })).toBeVisible();

  // --- Another member likes and saves it --------------------------------------------
  const fanContext = await browser.newContext();
  const fan = await fanContext.newPage();
  await signUpAndConfirm(fan);
  await fan.goto(url.replace(/^.*\/en\//, "/en/"));
  await fan.getByRole("button", { name: /^Like · 0/ }).click();
  await expect(fan.getByRole("button", { name: /^Liked · 1/ })).toBeVisible();
  await fan.getByRole("button", { name: /^Save · 0/ }).click();
  await expect(fan.getByRole("button", { name: /^Saved · 1/ })).toBeVisible();
  await fan.goto("/en/layering");
  await expect(
    fan.getByRole("region", { name: "Saved" }).getByRole("link", { name: "Fig garden at noon" }),
  ).toBeVisible();

  // --- Owner edits: remove one fragrance, make it private ----------------------------
  await owner.goto(`${url.replace(/^.*\/en\//, "/en/")}/edit`);
  await owner.getByRole("button", { name: /Remove: Hermès Terre d'Hermès/ }).click();
  await expect(owner.getByRole("spinbutton")).toHaveCount(2);
  await expect(owner.getByText("Total: 100 %")).toBeVisible();
  await owner.getByLabel(/^Public/).uncheck();
  await owner.getByRole("button", { name: "Save layering" }).click();
  await expect(owner).toHaveURL(/\/en\/layering\/[0-9a-f-]+$/);
  await expect(owner.getByText("Private", { exact: true })).toBeVisible();
  await expect(owner.locator("main ol > li")).toHaveCount(2);

  // Private now: the fan no longer sees it.
  const response = await fan.goto(url.replace(/^.*\/en\//, "/en/"));
  expect(response?.status()).toBe(404);

  // --- Delete ---------------------------------------------------------------------------
  await owner.goto(`${url.replace(/^.*\/en\//, "/en/")}/edit`);
  owner.once("dialog", (dialog) => dialog.accept());
  await owner.getByRole("button", { name: "Delete" }).click();
  await expect(owner).toHaveURL(new RegExp(`/en/${ownerUser.username}/layering$`));
  await expect(owner.getByText("You haven't created any layering yet.")).toBeVisible();

  await Promise.all([ownerContext.close(), visitorContext.close(), fanContext.close()]);
});
