import { expect, test } from "@playwright/test";

import { makeAdmin, signOut, signUpAndConfirm } from "./helpers";

test("the Journal is public; the admin panel is not", async ({ page }) => {
  await page.goto("/en/journal");
  await expect(
    page.getByRole("heading", { level: 1, name: "The latest from the world of fragrance." }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Trends", exact: true })).toBeVisible();

  // Visitors are sent to sign in; signed-in non-admins get a 404.
  await page.goto("/en/admin/journal");
  await expect(page).toHaveURL(/\/en\/login/);
  await signUpAndConfirm(page);
  const response = await page.goto("/en/admin/journal");
  expect(response?.status()).toBe(404);
});

test("editorial workflow: nothing is public until an admin publishes it", async ({ page }) => {
  const user = await signUpAndConfirm(page);
  await makeAdmin(user.username);
  const stamp = Date.now().toString(36);
  const titleEn = `Test story ${stamp}`;
  const sourceUrl = `https://example.com/news/${stamp}`;

  await page.goto("/en/admin/journal/new");
  await page.getByRole("group", { name: "English" }).getByLabel("Title").fill(titleEn);
  await page.getByLabel("Linked fragrances (slugs)").fill("no-such-fragrance");
  await page.getByRole("button", { name: "Create story" }).click();
  await expect(page.getByText("not in the catalogue")).toBeVisible();

  await page.getByLabel("Linked fragrances (slugs)").fill("le-labo-santal-33-edp");
  await page.getByRole("button", { name: "Create story" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Story saved." })).toBeVisible();
  await expect(page.getByText("Status: Pending")).toBeVisible();
  const slug = `test-story-${stamp}`;

  // Publishing a half-written story is refused by the database.
  await page.getByRole("button", { name: "Approve" }).click();
  await page.getByRole("button", { name: "Publish" }).click();
  await expect(page.getByText("To publish, both languages need")).toBeVisible();

  const es = page.getByRole("group", { name: "Spanish" });
  const en = page.getByRole("group", { name: "English" });
  await es.getByLabel("Title").fill(`Noticia de prueba ${stamp}`);
  await es.getByLabel("Summary").fill("Resumen de prueba.");
  await es.getByLabel("Text").fill("Primer párrafo.\n\nSegundo párrafo.");
  await en.getByLabel("Summary").fill("Test summary.");
  await en.getByLabel("Text").fill("First paragraph.\n\nSecond paragraph.");
  await page.getByLabel("Source name").fill("Example News");
  await page.getByLabel("Link to the original story").fill(sourceUrl);
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Story saved." })).toBeVisible();

  // Still a draft: visitors cannot open it.
  await signOut(page);
  expect((await page.goto(`/en/journal/${slug}`))?.status()).toBe(404);

  // Publish.
  await page.goto("/en/login");
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill(user.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).not.toHaveURL(/\/login/);
  await page.goto("/en/admin/journal?status=approved");
  await page.getByRole("link", { name: titleEn }).first().click();
  await page.getByRole("button", { name: "Publish" }).click();
  await expect(page.getByText("Status: Published")).toBeVisible();
  await signOut(page);

  // Public now, with credit, catalogue links and structured data.
  await page.goto(`/en/journal/${slug}`);
  await expect(page.getByRole("heading", { level: 1, name: titleEn })).toBeVisible();
  await expect(page.getByRole("link", { name: "Example News ↗" })).toHaveAttribute(
    "href",
    sourceUrl,
  );
  await expect(page.getByRole("link", { name: /Santal 33/ }).first()).toBeVisible();
  const jsonLd = await page.locator('script[type="application/ld+json"]').textContent();
  expect(JSON.parse(jsonLd ?? "{}")).toMatchObject({ "@type": "NewsArticle", headline: titleEn });

  await page.goto("/es/journal");
  await expect(
    page.getByRole("link", { name: `Noticia de prueba ${stamp}` }).first(),
  ).toBeVisible();
});
