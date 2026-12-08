import path from "node:path";

import { expect, test } from "@playwright/test";

import { signUpAndConfirm } from "./helpers";

const fixture = (name: string) => path.join(__dirname, "fixtures", name);
const slug = "montale-arabians-tonka-edp";

test("photos in reviews: add, reorder, view, community gallery, edit and delete", async ({
  page,
  request,
}) => {
  test.setTimeout(150_000);
  const user = await signUpAndConfirm(page);

  // --- Write a review with two photos ----------------------------------------------
  await page.goto(`/en/fragrances/${slug}`);
  const editor = page.getByRole("form", { name: "Write a review" });
  await editor.getByLabel("Review").fill("Smoky tonka and oud; my bottle lives on the desk.");
  await editor
    .locator('input[type="file"]')
    .setInputFiles([fixture("banner.jpg"), fixture("avatar.png")]);
  const selected = editor.getByRole("list", { name: "Selected photos" }).getByRole("listitem");
  await expect(selected).toHaveCount(2);
  await expect(editor.getByText("2 of 6")).toBeVisible();
  // Reorder: the square one first (it becomes the cover).
  await editor.getByRole("button", { name: "Move photo 2 left" }).click();
  await expect(selected.first()).toContainText("Cover");

  // Wrong type is refused in the browser.
  await editor.locator('input[type="file"]').setInputFiles({
    name: "notes.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("not an image"),
  });
  await expect(editor.getByRole("alert")).toContainText("Only JPG, PNG or WEBP");

  await editor.getByRole("button", { name: "Publish review" }).click();
  await expect(page.getByRole("form", { name: "Your review" }).getByRole("status")).toHaveText(
    "Review published.",
  );

  // --- Shown in the review, in order, opening in the viewer -------------------------
  const review = page.locator("article", { hasText: "Smoky tonka and oud" });
  const photos = review.getByRole("list", { name: "2 photos" }).getByRole("img");
  await expect(photos).toHaveCount(2);
  const firstSrc = await photos.first().getAttribute("src");
  expect(firstSrc).toContain("/review-photos/");
  expect(firstSrc).toMatch(/-t\.(webp|jpg)$/); // thumbnails in the grid
  // The square 64×64 PNG was resized and re-encoded (never enlarged).
  await expect(photos.first()).toHaveAttribute("width", "64");

  await review.getByRole("button", { name: "Enlarge photo 1" }).click();
  const viewer = page.getByRole("dialog", { name: "Photo viewer" });
  await expect(viewer).toBeVisible();
  await expect(viewer.getByText("1 / 2")).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(viewer.getByText("2 / 2")).toBeVisible();
  const large = await viewer.getByRole("img").getAttribute("src");
  expect(large).not.toMatch(/-t\.(webp|jpg)$/); // the large version in the viewer
  await page.keyboard.press("Escape");
  await expect(viewer).toBeHidden();

  // --- Community photos on the fragrance page --------------------------------------
  await expect(page.getByRole("heading", { name: "Community photos" })).toBeVisible();
  await page
    .getByRole("button", { name: /Enlarge the photo by/ })
    .first()
    .click();
  await expect(viewer.getByRole("link", { name: "View the review" })).toBeVisible();
  await expect(viewer.getByRole("link", { name: user.username })).toBeVisible();
  await viewer.getByRole("link", { name: "View the review" }).click();
  await expect(page).toHaveURL(/\/en\/reviews\/[0-9a-f-]+$/);
  await expect(page.getByRole("list", { name: "2 photos" })).toBeVisible();

  await page.goto(`/en/fragrances/${slug}/photos`);
  await expect(page.getByRole("heading", { name: "Community photos", level: 1 })).toBeVisible();

  // --- Edit: remove one photo; its files are deleted from storage -------------------
  await page.goto(`/en/fragrances/${slug}`);
  const removed = await page
    .locator("article", { hasText: "Smoky tonka and oud" })
    .getByRole("img")
    .nth(1)
    .getAttribute("src");
  expect((await request.get(removed!)).status()).toBe(200);
  const edit = page.getByRole("form", { name: "Your review" });
  await edit.getByRole("button", { name: "Remove photo 2" }).click();
  await edit.getByRole("button", { name: "Update review" }).click();
  await expect(edit.getByRole("status")).toHaveText("Review published.");
  await expect(
    page
      .locator("article", { hasText: "Smoky tonka and oud" })
      .getByRole("list", { name: "1 photo" }),
  ).toBeVisible();
  await expect.poll(async () => (await request.get(removed!)).status()).not.toBe(200);

  // --- Deleting the review deletes the remaining files ------------------------------
  const kept = await page
    .locator("article", { hasText: "Smoky tonka and oud" })
    .getByRole("img")
    .first()
    .getAttribute("src");
  page.once("dialog", (dialog) => dialog.accept());
  await page
    .locator("article", { hasText: "Smoky tonka and oud" })
    .getByRole("button", { name: "Delete review" })
    .click();
  await expect(page.locator("article", { hasText: "Smoky tonka and oud" })).toHaveCount(0);
  await expect
    .poll(async () => (await request.get(kept!.replace("-t.", "."))).status())
    .not.toBe(200);
  // Other users' photos may remain in the gallery; this author's are gone.
  await expect(
    page.getByRole("button", { name: `Enlarge the photo by ${user.username}` }),
  ).toHaveCount(0);
});
