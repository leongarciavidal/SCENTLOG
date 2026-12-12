import { expect, test, type Page } from "@playwright/test";

import { makeAdmin, signUpAndConfirm } from "./helpers";

// Fake logo host, answered by the test itself (no external request).
const HOST = "https://logos.scentlog.test";
const SQUARE = `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120"><rect width="120" height="120" fill="#7a5c3a"/></svg>`;

async function serveLogos(page: Page) {
  await page.route(`${HOST}/**`, (route) =>
    route.request().url().endsWith("/square.svg")
      ? route.fulfill({ contentType: "image/svg+xml", body: SQUARE })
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

test("admins correct a brand logo; missing or broken logos leave only the name", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const user = await signUpAndConfirm(page);
  expect((await page.goto("/en/admin/brands"))?.status()).toBe(404);

  await makeAdmin(user.username);
  await serveLogos(page);
  try {
    // Official file: shown next to the name, loaded, no layout jump of the heading.
    await setLogo(page, "official", `${HOST}/square.svg`);
    await page.goto("/en/brands/nishane");
    const heading = page.getByRole("heading", { level: 1, name: "Nishane" });
    const before = await heading.boundingBox();
    await expect(logo(page).locator("img:visible")).toHaveJSProperty("complete", true);
    expect(
      await logo(page)
        .locator("img:visible")
        .evaluate((i: HTMLImageElement) => i.naturalWidth),
    ).toBeGreaterThan(0);
    expect(await heading.boundingBox()).toEqual(before);

    // Broken link: the logo disappears instead of a broken image.
    await setLogo(page, "official", `${HOST}/missing.svg`);
    await page.goto("/en/brands/nishane");
    await expect(heading).toBeVisible();
    await expect(logo(page)).toHaveCount(0);

    // "No logo": only the name.
    await setLogo(page, "none");
    await page.goto("/en/brands/nishane");
    await expect(heading).toBeVisible();
    await expect(logo(page)).toHaveCount(0);
  } finally {
    await setLogo(page, "brandfetch");
  }
});
