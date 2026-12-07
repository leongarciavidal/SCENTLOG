import { expect, test } from "@playwright/test";

// The whole fragrance card is a link: clicking the artwork panel (not only
// the name below it) opens the fragrance page.
test("clicking the artwork of a fragrance card opens its page", async ({ page }) => {
  await page.goto("/es/fragrances");
  const card = page.locator("main article").first();
  const href = await card.locator("h3 a").getAttribute("href");
  const artwork = card.locator("[data-tilt]");
  const box = await artwork.boundingBox();
  if (!box) throw new Error("artwork not visible");
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(page).toHaveURL(new RegExp(`${href}$`));
});
