import { execSync } from "node:child_process";

import { expect, test, type Page } from "@playwright/test";

import { signUpAndConfirm } from "./helpers";

// Runs against the local stack with TRANSLATION_FAKE=1 (a deterministic
// stand-in that prefixes "[en] " / "[es] "); production uses Claude.

function sql(query: string) {
  return execSync(
    `psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" -Atc "${query.replace(/"/g, '\\"')}"`,
    { encoding: "utf8" },
  ).trim();
}

async function writeReview(page: Page, slug: string, text: string) {
  await page.goto(`/en/fragrances/${slug}`);
  const editor = page.getByRole("form", { name: "Write a review" });
  await editor.getByLabel("Review").fill(text);
  await editor.getByRole("button", { name: "Publish review" }).click();
  await expect(page.getByRole("form", { name: "Your review" }).getByRole("status")).toHaveText(
    "Review published.",
  );
}

test("reviews are shown in the reader's language, translated once and reused", async ({
  page,
  browser,
}) => {
  const stamp = Date.now().toString(36);
  const spanish = `Me encanta este perfume ${stamp}. La duración es increíble y siempre recibo cumplidos.`;
  const english = `Lovely opening ${stamp}, but the dry down is a skin scent after two hours.`;

  const user = await signUpAndConfirm(page);
  await writeReview(page, "kilian-roses-on-ice-edp", spanish);
  await writeReview(page, "pdm-althair-edp", english);

  // --- A visitor reads the Spanish review in English -----------------------
  const visitor = await browser.newPage();
  await visitor.goto("/en/fragrances/kilian-roses-on-ice-edp");
  const card = visitor.locator("article", { hasText: stamp });
  // The original shows first, then the translation replaces it.
  await expect(card.getByText(`[en] ${spanish}`)).toBeVisible();
  await expect(card.getByText("Translated automatically")).toBeVisible();

  const reviewId = sql(`select id from reviews where body = '${spanish}'`);
  expect(sql(`select count(*) from review_translations where review_id = '${reviewId}'`)).toBe("1");
  expect(sql(`select language from reviews where id = '${reviewId}'`)).toBe("es");

  // Reused: rendered straight from the database, no new translation.
  const before = sql(`select updated_at from review_translations where review_id = '${reviewId}'`);
  await visitor.reload();
  await expect(card.getByText(`[en] ${spanish}`)).toBeVisible();
  expect(sql(`select updated_at from review_translations where review_id = '${reviewId}'`)).toBe(
    before,
  );

  // See original / see translation.
  await card.getByRole("button", { name: "See original" }).click();
  await expect(card.getByText(spanish, { exact: true })).toBeVisible();
  await card.getByRole("button", { name: "See translation" }).click();
  await expect(card.getByText(`[en] ${spanish}`)).toBeVisible();

  // Same language as the original: shown as written, nothing stored.
  await visitor.goto("/es/fragrances/kilian-roses-on-ice-edp");
  await expect(card.getByText(spanish, { exact: true })).toBeVisible();
  await expect(card.getByText("Traducido automáticamente")).toHaveCount(0);
  expect(sql(`select count(*) from review_translations where review_id = '${reviewId}'`)).toBe("1");

  // --- The English review read in Spanish ----------------------------------
  await visitor.goto("/es/fragrances/pdm-althair-edp");
  const enCard = visitor.locator("article", { hasText: stamp });
  await expect(enCard.getByText(`[es] ${english}`)).toBeVisible();
  await expect(enCard.getByText("Traducido automáticamente")).toBeVisible();

  // Other places that show reviews: profile reviews and the review page.
  await visitor.goto(`/es/${user.username}/reviews`);
  await expect(visitor.getByText(`[es] ${english}`)).toBeVisible();
  await expect(visitor.getByText(spanish, { exact: true })).toBeVisible();
  await visitor.goto(`/en/${user.username}/reviews`);
  await expect(visitor.getByText(`[en] ${spanish}`)).toBeVisible();
  await expect(visitor.getByText(english, { exact: true })).toBeVisible();

  // The originals are untouched.
  expect(sql(`select body from reviews where id = '${reviewId}'`)).toBe(spanish);

  // Editing a review regenerates its translations from the new text.
  await page.goto("/en/fragrances/kilian-roses-on-ice-edp");
  const own = page.getByRole("form", { name: "Your review" });
  await own.getByLabel("Review").fill(`${spanish} Actualizada.`);
  await own.getByRole("button", { name: /Save|Update/ }).click();
  // The old translation is gone; any new one is made from the edited text.
  await expect
    .poll(() =>
      sql(
        `select coalesce(string_agg(translated_body, ''), '') from review_translations where review_id = '${reviewId}'`,
      ),
    )
    .not.toBe(`[en] ${spanish}`);
  await expect(page.getByText(`[en] ${spanish} Actualizada.`)).toBeVisible();
  await visitor.close();
});
