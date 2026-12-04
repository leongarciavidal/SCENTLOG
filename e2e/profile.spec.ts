import path from "node:path";

import { expect, test } from "@playwright/test";

import { signUpAndConfirm } from "./helpers";

test("edit profile details, upload an avatar and switch language", async ({ page }) => {
  const user = await signUpAndConfirm(page);

  await page.goto("/en/settings/profile");
  await page.getByLabel("Display name").fill("Léa Iris");
  await page.getByLabel("Biography").fill("Vetiver, iris and old libraries.");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("status")).toHaveText("Profile saved.");

  // Avatar: the browser resizes the image, the server stores it in Storage.
  await page
    .locator('input[type="file"]')
    .first()
    .setInputFiles(path.join(__dirname, "fixtures/avatar.png"));
  const avatar = page.locator("main img").first();
  await expect(avatar).toHaveAttribute("src", /\/storage\/v1\/object\/public\/avatars\//);
  const avatarUrl = await avatar.getAttribute("src");
  const imageResponse = await page.request.get(avatarUrl!);
  expect(imageResponse.ok()).toBe(true);

  // Public profile shows the new details (also to signed-out visitors).
  await page.goto(`/en/${user.username}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Léa Iris");
  await expect(page.getByText("Vetiver, iris and old libraries.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Edit profile" })).toBeVisible();

  // Too-long display name is rejected on the server (bypassing maxLength).
  await page.goto("/en/settings/profile");
  await page.getByLabel("Display name").evaluate((el) => el.removeAttribute("maxlength"));
  await page.getByLabel("Display name").fill("x".repeat(61));
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Use at most 60 characters.")).toBeVisible();

  // Changing the preferred language moves the interface to Spanish.
  await page.getByLabel("Display name").fill("Léa Iris");
  await page.getByLabel("Preferred language").selectOption("es");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page).toHaveURL(/\/es\/settings\/profile$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Editar perfil");

  // Visitors who are not the owner do not see the edit button.
  await page.context().clearCookies();
  await page.goto(`/es/${user.username}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Léa Iris");
  await expect(page.getByRole("link", { name: "Editar perfil" })).toHaveCount(0);
});

test("upload, frame, replace and remove a profile banner", async ({ page, browser }) => {
  const user = await signUpAndConfirm(page);

  // Without a banner the profile shows the default header; the owner gets a
  // discreet link to the editor.
  await page.goto(`/en/${user.username}`);
  await page.getByRole("link", { name: "Add banner" }).click();
  await expect(page).toHaveURL(/\/en\/settings\/profile#banner$/);

  const editor = page.locator("#banner");
  await expect(editor.getByText(/No banner/)).toBeVisible();

  // Files that are not JPEG, PNG or WebP images are rejected.
  await editor.getByLabel("Upload banner").setInputFiles({
    name: "fake.png",
    mimeType: "text/plain",
    buffer: Buffer.from("not an image"),
  });
  await expect(editor.getByRole("alert")).toHaveText("Choose a JPG, PNG or WebP image.");

  // Choose a photo: preview first, nothing is saved yet.
  await editor
    .getByLabel("Upload banner")
    .setInputFiles(path.join(__dirname, "fixtures/banner.jpg"));
  const frame = editor.getByRole("group", { name: /Banner framing/ });
  await expect(frame).toBeVisible();
  await expect(editor.getByText("Phone", { exact: true })).toBeVisible();

  // Move it with the keyboard (the same as dragging), then save.
  await frame.focus();
  await page.keyboard.press("Shift+ArrowUp");
  await expect(frame.locator("img")).toHaveCSS("object-position", "50% 60%");
  await editor.getByRole("button", { name: "Save banner" }).click();
  await expect(editor.getByRole("status")).toHaveText("Banner saved.");

  // The profile shows it at once, with that framing.
  await page.goto(`/en/${user.username}`);
  const banner = page.locator('img[src*="profile-banners"]');
  await expect(banner).toBeVisible();
  await expect(banner).toHaveCSS("object-position", "50% 60%");
  const firstSrc = await banner.getAttribute("src");
  expect((await page.request.get(firstSrc!)).ok()).toBe(true);
  await expect(page.getByRole("link", { name: "Change banner" })).toBeVisible();

  // Visitors see the banner but no edit controls.
  const visitor = await browser.newPage();
  await visitor.goto(`/en/${user.username}`);
  await expect(visitor.locator('img[src*="profile-banners"]')).toBeVisible();
  await expect(visitor.getByRole("link", { name: /banner/i })).toHaveCount(0);
  await visitor.close();

  // Replace it: the profile points at the new file and the old one is deleted.
  await page.goto("/en/settings/profile#banner");
  await editor
    .getByLabel("Upload banner")
    .setInputFiles(path.join(__dirname, "fixtures/banner.jpg"));
  await editor.getByRole("button", { name: "Save banner" }).click();
  await expect(editor.getByRole("status")).toHaveText("Banner saved.");
  await page.goto(`/en/${user.username}`);
  await expect(banner).not.toHaveAttribute("src", firstSrc!);
  expect((await page.request.get(firstSrc!)).status()).toBe(400);

  // Remove it: back to the default header.
  await page.goto("/en/settings/profile#banner");
  page.once("dialog", (dialog) => dialog.accept());
  await editor.getByRole("button", { name: "Remove banner" }).click();
  await expect(editor.getByRole("status")).toHaveText("Banner removed.");
  await page.goto(`/en/${user.username}`);
  await expect(page.locator('img[src*="profile-banners"]')).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Add banner" })).toBeVisible();
});
