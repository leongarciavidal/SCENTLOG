import { expect, test, type Page } from "@playwright/test";

import { makeAdmin, signUpAndConfirm } from "./helpers";

// Fake logo host, answered by the test itself (no external request).
const HOST = "https://logos.scentlog.test";
const SQUARE = `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120"><rect width="120" height="120" fill="#7a5c3a"/></svg>`;
const TINY = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><rect width="32" height="32" fill="#7a5c3a"/></svg>`;
const WIDE = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="100"><rect width="600" height="100" fill="#7a5c3a"/></svg>`;

async function serveLogos(page: Page) {
  await page.route(`${HOST}/**`, (route) =>
    route.request().url().endsWith("/square.svg")
      ? route.fulfill({ contentType: "image/svg+xml", body: SQUARE })
      : route.request().url().endsWith("/wide.svg")
        ? route.fulfill({ contentType: "image/svg+xml", body: WIDE })
        : route.request().url().endsWith("/tiny.svg")
          ? route.fulfill({ contentType: "image/svg+xml", body: TINY })
          : route.fulfill({ status: 404, body: "" }),
  );
}

async function setLogo(page: Page, source: string, url = "") {
  await page.goto("/en/admin/brands?q=Nishane");
  const row = page.locator("li", { has: page.getByRole("link", { name: "Nishane" }) }).first();
  await row.getByLabel("Logo source").selectOption(source);
  if (source === "official") await row.getByLabel(/Logo URL/).fill(url);
  await row.getByRole("button", { name: "Save" }).click();
  await expect(row.getByRole("status")).toHaveText("Saved.");
}

const logo = (page: Page) => page.locator("main .brand-logo");
/** The written name inside the heading, and whether it is only for screen readers. */
const nameIsHidden = (page: Page) =>
  page
    .getByRole("heading", { level: 1 })
    .locator("span", { hasText: "Nishane" })
    .evaluate((el) => el.classList.contains("sr-only"));
const visibleLogoBox = async (page: Page) => {
  const img = logo(page).locator("img:visible");
  await expect(img).toHaveCSS("opacity", "1");
  return img.boundingBox();
};

test("a brand header shows only its logo, or only its name when there is no usable logo", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const user = await signUpAndConfirm(page);
  expect((await page.goto("/en/admin/brands"))?.status()).toBe(404);

  await makeAdmin(user.username);
  await serveLogos(page);
  try {
    // Official file: the logo replaces the written name, which stays in the
    // heading for screen readers and search engines. No layout jump.
    await setLogo(page, "official", `${HOST}/square.svg`);
    await page.goto("/en/brands/nishane");
    const heading = page.getByRole("heading", { level: 1, name: "Nishane" });
    const before = await heading.boundingBox();
    expect(await nameIsHidden(page)).toBe(true);
    await expect(page).toHaveTitle(/Nishane/);
    await expect(logo(page).locator("img:visible")).toHaveJSProperty("complete", true);
    expect(
      await logo(page)
        .locator("img:visible")
        .evaluate((i: HTMLImageElement) => i.naturalWidth),
    ).toBeGreaterThan(0);
    expect(await heading.boundingBox()).toEqual(before);

    // Optical size: a square emblem is taller than a long wordmark, which is
    // wider; neither is stretched (both keep their own proportions).
    const square = await visibleLogoBox(page);
    await setLogo(page, "official", `${HOST}/wide.svg`);
    await page.goto("/en/brands/nishane");
    const wide = await visibleLogoBox(page);
    expect(square!.height).toBeGreaterThan(wide!.height);
    expect(wide!.width).toBeGreaterThan(square!.width);
    expect(Math.round(square!.width / square!.height)).toBe(1);
    expect(Math.round(wide!.width / wide!.height)).toBe(6);

    // Broken link: the written name instead of a broken image or empty space.
    await setLogo(page, "official", `${HOST}/missing.svg`);
    await page.goto("/en/brands/nishane");
    await expect(heading).toBeVisible();
    await expect(logo(page)).toHaveCount(0);
    expect(await nameIsHidden(page)).toBe(false);

    // A favicon-sized thumbnail would look broken blown up: the name instead.
    await setLogo(page, "official", `${HOST}/tiny.svg`);
    await page.goto("/en/brands/nishane");
    await expect(heading).toBeVisible();
    await expect(logo(page)).toHaveCount(0);
    expect(await nameIsHidden(page)).toBe(false);

    // "No logo": only the name.
    await setLogo(page, "none");
    await page.goto("/en/brands/nishane");
    await expect(heading).toBeVisible();
    await expect(logo(page)).toHaveCount(0);
    expect(await nameIsHidden(page)).toBe(false);
  } finally {
    await setLogo(page, "brandfetch");
  }
});
