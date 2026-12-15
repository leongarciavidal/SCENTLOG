import path from "node:path";

import { expect, test } from "./test";

import { makeAdmin, signOut, signUpAndConfirm, accountMenu } from "./helpers";

const cards = (page: import("@playwright/test").Page) => page.locator("main article");

// The catalogue grows with every import, so tests read the count shown on the
// page instead of hard-coding it.
async function resultCount(page: import("@playwright/test").Page) {
  const text = await page
    .getByRole("main")
    .getByText(/^[\d,]+ fragrances?$/)
    .first()
    .textContent();
  return Number((text ?? "").replace(/[^\d]/g, ""));
}

test("catalogue lists, searches accent-insensitively and filters", async ({ page }) => {
  await page.goto("/en/fragrances");
  const total = await resultCount(page);
  expect(total).toBeGreaterThan(1600);
  await expect(
    page.getByRole("main").getByText(`${total.toLocaleString("en-US")} fragrances`),
  ).toBeVisible();
  await expect(cards(page)).toHaveCount(24); // first page

  // "hermes" (no accent) finds "Hermès" fragrances; brand name is searchable.
  await page.getByRole("searchbox").fill("hermes");
  await page.getByRole("button", { name: "Search" }).click();
  await expect(page).toHaveURL(/q=hermes/);
  // Hermès has more than a page of fragrances now: the first page is full.
  await expect(cards(page)).toHaveCount(24);
  await expect(page.getByRole("link", { name: "Un Jardin sur le Nil" })).toBeVisible();

  // Selecting a concentration submits immediately and narrows the results.
  await page.getByRole("main").getByLabel("Concentration").selectOption("parfum");
  await expect(page).toHaveURL(/concentration=parfum/);
  // Terre d'Hermès Parfum (2009) and Voyage d'Hermès Parfum.
  await expect(cards(page)).toHaveCount(2);
  await expect(page.getByText("Parfum · 2009")).toBeVisible();

  await page.getByRole("link", { name: "Clear filters" }).click();
  await expect(
    page.getByRole("main").getByText(`${total.toLocaleString("en-US")} fragrances`),
  ).toBeVisible();

  // Every word must match, in any order; single letters match whole words.
  // ("Y" EDP and "Y Intense" EDP; not "MYSLF" or "Libre").
  await page.goto("/en/fragrances?q=edp+y+laurent");
  await expect(cards(page)).toHaveCount(2);
  await expect(cards(page).first()).toContainText("Yves Saint Laurent");
  // Short brand names work through the slug prefix.
  await page.goto("/en/fragrances?q=ysl+myslf");
  await expect(cards(page).first()).toContainText("MYSLF");
  await expect(page.locator("main article", { hasNotText: "MYSLF" })).toHaveCount(0);

  // Category, accord and gender filters.
  await page.goto("/en/fragrances");
  await page.getByRole("main").getByLabel("Category").selectOption("middle_eastern");
  await expect(page).toHaveURL(/segment=middle_eastern/);
  const middleEastern = await resultCount(page);
  expect(middleEastern).toBeGreaterThan(300);
  expect(middleEastern).toBeLessThan(total);
  await page.goto("/en/fragrances?accord=tobacco&gender=masculine");
  const tobacco = await resultCount(page);
  expect(tobacco).toBeGreaterThanOrEqual(15);
  expect(tobacco).toBeLessThan(middleEastern);

  await page.goto("/en/fragrances?q=zzzz");
  await expect(page.getByText("No fragrances match these filters.")).toBeVisible();

  // Sorting A–Z: names are sorted as written (Xerjoff's official "'Ilm" comes first).
  await page.goto("/en/fragrances?sort=az");
  await expect(cards(page).first()).toContainText("'Ilm");

  // Invalid parameters are ignored instead of breaking the page.
  const response = await page.goto(
    "/en/fragrances?sort=hack&page=-4&concentration=x&segment=y&accord=z",
  );
  expect(response?.status()).toBe(200);
  await expect(
    page.getByRole("main").getByText(`${total.toLocaleString("en-US")} fragrances`),
  ).toBeVisible();
});

test("fragrance page: details, notes, editions, perfumer and brand links", async ({ page }) => {
  await page.goto("/en/fragrances/dior-sauvage-edt");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sauvage");
  await expect(page.getByText("Eau de Toilette · 2015").first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Aromatic Fougère" })).toBeVisible();

  // The EDP is listed as another edition of the EDT.
  const editions = page.locator("section", {
    has: page.getByRole("heading", { name: "Other editions" }),
  });
  await expect(editions.getByText("Eau de Parfum · 2018")).toBeVisible();

  // Clicking a note opens the catalogue filtered by that note.
  await page.getByRole("link", { name: "Ambroxan" }).click();
  await expect(page).toHaveURL(/note=ambroxan/);
  await expect(page.getByRole("link", { name: "Remove filter" })).toContainText("Ambroxan");
  expect(await resultCount(page)).toBeGreaterThanOrEqual(13);
  await expect(cards(page).first()).toBeVisible();

  await page.goto("/en/fragrances/dior-sauvage-edt");
  // Accords link to the filtered catalogue; gender and category are shown.
  await expect(page.getByRole("link", { name: "Fresh spicy" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Masculine" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Designer" })).toBeVisible();
  await expect(page.getByText(/SCENTLOG editorial record/)).toBeVisible();
  await page.getByRole("link", { name: "François Demachy" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("François Demachy");
  await expect(page.getByText("6 fragrances in the catalogue")).toBeVisible();

  await page.goto("/en/fragrances/dior-sauvage-edt");
  await page.locator("main").getByRole("link", { name: "Dior", exact: true }).first().click();
  await expect(page).toHaveURL(/\/en\/brands\/dior$/);
  // The house's catalogue, first page (shelves above it repeat some cards).
  await expect(page.locator("main #catalogue article")).toHaveCount(24);

  // Records checked against a source show where and when.
  await page.goto("/en/fragrances/lattafa-asad-edp");
  await expect(page.getByRole("link", { name: "lattafa-usa.com" })).toBeVisible();
  await expect(page.getByText("Data confidence: high")).toBeVisible();
});

test("brand index and Spanish fragrance page", async ({ page }) => {
  await page.goto("/en/brands");
  await expect(page.getByRole("link", { name: /Maison Francis Kurkdjian/ })).toBeVisible();
  // The brand list grows with catalogue imports: check it lists them all, not an exact number.
  await expect(page.getByRole("link", { name: /Penhaligon's/ })).toBeVisible();
  expect(await page.locator("main li").count()).toBeGreaterThanOrEqual(109);

  await page.goto("/es/fragrances/chanel-no-5-edp");
  await expect(page.getByText("Salida", { exact: true })).toBeVisible();
  await expect(page.getByText("Corazón", { exact: true })).toBeVisible();
  await expect(page.getByText("Fondo", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Aldehídos" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Floral aldehídica" })).toBeVisible();

  const missing = await page.goto("/es/fragrances/no-existe");
  expect(missing?.status()).toBe(404);
});

test("admins can upload a fragrance image; others cannot see the panel", async ({ page }) => {
  const user = await signUpAndConfirm(page);
  await page.goto("/en/fragrances/le-labo-santal-33-edp");
  await expect(page.getByRole("form", { name: "Admin · Image" })).toHaveCount(0);

  await makeAdmin(user.username);
  await page.reload();
  const panel = page.getByRole("form", { name: "Admin · Image" });
  await expect(panel).toBeVisible();

  // A credit is mandatory (clear any value left by an earlier run).
  await panel.getByLabel("Credit / source").fill("");
  await panel
    .locator('input[type="file"]')
    .setInputFiles(path.join(__dirname, "fixtures/avatar.png"));
  await panel.getByRole("button", { name: "Save image" }).click();
  await expect(panel.getByRole("alert")).toHaveText("Add a credit or source for the image.");

  await panel.getByLabel("Credit / source").fill("Photo: SCENTLOG test");
  await panel
    .locator('input[type="file"]')
    .setInputFiles(path.join(__dirname, "fixtures/avatar.png"));
  await panel.getByRole("button", { name: "Save image" }).click();
  await expect(panel.getByRole("status")).toHaveText("Image saved.");

  const image = page.getByRole("img", { name: "Le Labo Santal 33" });
  await expect(image).toBeVisible();
  await expect(page.getByText("Image: Photo: SCENTLOG test")).toBeVisible();

  // Visitors see the image but not the admin panel.
  await signOut(page);
  await page.goto("/en/fragrances/le-labo-santal-33-edp");
  await expect(page.getByRole("img", { name: "Le Labo Santal 33" })).toBeVisible();
  await expect(page.getByRole("form", { name: "Admin · Image" })).toHaveCount(0);

  // Clean up so other tests see the typographic placeholder again.
  await page.goto("/en/login");
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill(user.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(accountMenu(page)).toBeVisible();
  await page.goto("/en/fragrances/le-labo-santal-33-edp");
  await page
    .getByRole("form", { name: "Admin · Image" })
    .getByRole("button", { name: "Remove image" })
    .click();
  await expect(page.getByRole("form", { name: "Admin · Image" }).getByRole("status")).toHaveText(
    "Image saved.",
  );
});
