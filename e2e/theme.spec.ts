import { expect, test } from "./test";

import { signUpAndConfirm } from "./helpers";

const theme = (page: import("@playwright/test").Page) =>
  page.evaluate(() => document.documentElement.getAttribute("data-theme") ?? "dark");
const background = (page: import("@playwright/test").Page) =>
  page.evaluate(() => getComputedStyle(document.body).backgroundColor);

test("dark by default; the header switch changes and remembers the theme", async ({ page }) => {
  await page.goto("/en");
  expect(await theme(page)).toBe("dark");
  expect(await background(page)).toBe("rgb(20, 19, 18)");

  // The header is interactive once React has hydrated it (the visitor's
  // links only appear then).
  await expect(page.getByRole("banner").getByRole("link", { name: "Sign in" })).toBeVisible();
  await page.getByRole("button", { name: "Switch to light mode" }).click();
  // The switch runs inside a view transition, so it lands a frame later.
  await expect.poll(() => theme(page)).toBe("light");
  expect(await background(page)).toBe("rgb(239, 235, 227)");

  // Persists across reloads and navigation, and is applied before React
  // hydrates (the attribute is already there when the HTML is parsed).
  await page.reload({ waitUntil: "domcontentloaded" });
  expect(await theme(page)).toBe("light");
  await page.goto("/en/fragrances", { waitUntil: "domcontentloaded" });
  expect(await theme(page)).toBe("light");
  await page.getByRole("link", { name: "Brands" }).first().click();
  await expect(page).toHaveURL(/\/en\/brands$/);
  expect(await theme(page)).toBe("light");

  await page.getByRole("button", { name: "Switch to dark mode" }).click();
  await expect.poll(() => theme(page)).toBe("dark");
  await page.reload();
  expect(await theme(page)).toBe("dark");
});

test("signed-in users can choose the theme in settings", async ({ page }) => {
  await signUpAndConfirm(page);
  await page.goto("/en/settings/profile");
  const appearance = page.getByRole("radiogroup", { name: "Theme" });
  await expect(appearance.getByRole("radio", { name: "Dark" })).toHaveAttribute(
    "aria-checked",
    "true",
  );

  await appearance.getByRole("radio", { name: "Light" }).click();
  await expect(appearance.getByRole("radio", { name: "Light" })).toHaveAttribute(
    "aria-checked",
    "true",
  );
  expect(await theme(page)).toBe("light");

  await page.reload();
  await expect(
    page.getByRole("radiogroup", { name: "Theme" }).getByRole("radio", { name: "Light" }),
  ).toHaveAttribute("aria-checked", "true");
});
