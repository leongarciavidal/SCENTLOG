import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

import { rate, settleAnimations, signUpAndConfirm } from "./helpers";

const year = new Date().getUTCFullYear();
const shots = process.env.WRAPPED_SHOTS;

test("wrapped: private, honest when thin, a story and a downloadable card", async ({
  page,
  browser,
}) => {
  test.setTimeout(90_000);
  // Visitors are sent to sign in; the image needs a session too.
  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto("/en/wrapped");
  await expect(visitor).toHaveURL(/\/en\/login/);
  expect((await visitor.request.get(`/api/wrapped/${year}/image`)).status()).toBe(401);

  await signUpAndConfirm(page);
  await page.goto("/en/wrapped");
  await expect(page).toHaveURL(new RegExp(`/en/wrapped/${year}$`));
  await expect(
    page.getByRole("heading", { name: "Your year is still being written" }),
  ).toBeVisible();
  await expect(page.getByText("You have 0.")).toBeVisible();

  const ratings: [string, string][] = [
    ["creed-aventus-edp", "5 stars"],
    ["hermes-terre-d-hermes-edt", "4.5 stars"],
    ["tom-ford-tobacco-vanille-edp", "4 stars"],
    ["diptyque-tam-dao-edt", "3.5 stars"],
    ["chanel-bleu-de-chanel-edp", "4 stars"],
  ];
  for (const [slug, stars] of ratings) {
    await page.goto(`/en/fragrances/${slug}`);
    await rate(page, stars);
  }

  await page.goto(`/en/wrapped/${year}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(`Your ${year} in fragrance`);
  await expect(page.getByText("5 fragrances passed through your diary")).toBeVisible();
  await expect(page.getByText("ratings", { exact: true })).toBeVisible();
  await expect(page.getByText(/Your top ratings · year average 4\.2/)).toBeVisible();
  await expect(page.getByRole("link", { name: /Aventus/ }).first()).toBeVisible();
  // Five houses with one fragrance each: no "house of the year" is claimed.
  await expect(page.getByRole("heading", { name: "The houses you explored." })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Your family of the year: Amber." }),
  ).toBeVisible();
  // No wears were logged, so that part of the story is left out.
  await expect(page.getByText(/What you wore most/)).toHaveCount(0);

  // The card is produced only for the owner and never cached.
  const image = await page.request.get(`/api/wrapped/${year}/image?locale=en`);
  expect(image.status()).toBe(200);
  expect(image.headers()["content-type"]).toBe("image/png");
  expect(image.headers()["cache-control"]).toContain("no-store");
  const download = page.getByRole("link", { name: "Download image" });
  await expect(download).toHaveAttribute("download", `scentlog-wrapped-${year}.png`);

  expect((await page.request.get(`/api/wrapped/1999/image`)).status()).toBe(404);
  await page.goto(`/en/wrapped/${year + 1}`);
  await expect(page.getByRole("heading", { level: 1 })).not.toHaveText(/in fragrance/);

  // Scroll-driven reveals leave off-screen text mid-fade; check the final state.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`/en/wrapped/${year}`);
  await settleAnimations(page);
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .exclude("nextjs-portal")
    .analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.target.join(" ")}`)).toEqual([]);

  if (shots) {
    await page.screenshot({ path: `${shots}/wrapped-desktop.png`, fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: `${shots}/wrapped-mobile.png`, fullPage: true });
    const fs = await import("node:fs/promises");
    await fs.writeFile(`${shots}/wrapped-card.png`, await image.body());
  }
});
