import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// Runs against a database with supabase/demo/seed-demo.sql loaded. Without it
// the demo profile does not exist and these checks are skipped.
const DEMO_PROFILE = "/es/nicho_marta";
const BADGE = 'span[title^="Cuenta de demostración"]';

test.describe("demo content", () => {
  test.beforeEach(async ({ request }) => {
    const res = await request.get(DEMO_PROFILE);
    test.skip(res.status() === 404, "demo content not loaded");
  });

  test("demo profiles are labelled and kept out of search engines", async ({ page }) => {
    await page.goto(DEMO_PROFILE);
    await expect(
      page.getByText("Cuenta de demostración: su contenido es de ejemplo"),
    ).toBeVisible();
    await expect(page.locator(BADGE).first()).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  });

  test("demo reviews and lists carry the label on Discover", async ({ page }) => {
    await page.goto("/es/discover");
    expect(await page.locator(BADGE).count()).toBeGreaterThan(3);
  });

  test("demo lists and reviews open from Discover", async ({ page }) => {
    await page.goto("/es/discover");
    const list = page.locator('a[href*="/lists/"]').first();
    const listHref = await list.getAttribute("href");
    await page.goto(listHref!);
    await expect(page.locator(BADGE).first()).toBeVisible();
    await expect(page.locator("h1")).not.toHaveText(/evaporado/i);

    await page.goto("/es/discover");
    const review = page.locator('a[href*="/reviews/"]').first();
    await page.goto((await review.getAttribute("href"))!);
    await expect(page.locator("h1")).toContainText("Reseña de");
  });

  test("ratings that include demo accounts say so and are not offered to search engines", async ({
    page,
  }) => {
    await page.goto("/es/fragrances/lattafa-khamrah-edp");
    await expect(page.getByText("Incluye valoraciones de cuentas de demostración.")).toBeVisible();
    const jsonLd = await page.locator('script[type="application/ld+json"]').allTextContents();
    expect(jsonLd.join("")).not.toContain("aggregateRating");
  });

  test("the sitemap leaves demo profiles and lists out", async ({ request }) => {
    const xml = await (await request.get("/sitemap.xml")).text();
    expect(xml).not.toContain("/nicho_marta");
    expect(xml).not.toContain("/oud_karim");
  });

  for (const path of [
    DEMO_PROFILE,
    "/es/oud_karim/lists",
    "/es/rankings",
    "/en/samplehunter_tom/reviews",
  ]) {
    test(`accessible with demo content: ${path}`, async ({ page }) => {
      await page.goto(path);
      const { violations } = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .exclude("nextjs-portal")
        .analyze();
      expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.target.join(" ")}`)).toEqual([]);
    });
  }
});
