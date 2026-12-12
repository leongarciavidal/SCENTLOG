import path from "node:path";

import { expect, test } from "@playwright/test";

import { rate, signUpAndConfirm } from "./helpers";

test("create, fill, reorder, like and delete a list", async ({ browser }) => {
  test.setTimeout(90_000);
  const ownerContext = await browser.newContext();
  const owner = await ownerContext.newPage();
  const ownerUser = await signUpAndConfirm(owner);

  // --- Start a list from a fragrance page ----------------------------------
  await owner.goto("/en/fragrances/diptyque-philosykos-edt");
  await owner.getByText("+ Add to list").click();
  await owner.getByRole("link", { name: "+ New list with this fragrance" }).click();
  await expect(owner).toHaveURL(/\/en\/lists\/new\?add=/);
  await owner.getByLabel("Title", { exact: true }).fill("Summer figs and greens");
  await owner.getByLabel("Description").fill("Green, milky, sun-warmed.");
  await owner.getByLabel(/Ranked list/).check();
  await owner.getByRole("button", { name: "Create list" }).click();
  await expect(owner).toHaveURL(/\/en\/lists\/[0-9a-f-]+\/edit$/);
  const editUrl = owner.url();

  // The fragrance we started from is already in the list.
  const items = owner
    .getByRole("region", { name: /Fragrances/ })
    .or(owner.locator("section", { has: owner.getByRole("heading", { name: /Fragrances ·/ }) }));
  await expect(items.getByText("Philosykos")).toBeVisible();

  // --- Add two more via search ----------------------------------------------
  const search = owner.getByRole("searchbox", { name: "Search by name or house…" });
  await search.fill("jardin sur le nil");
  await owner.getByRole("button", { name: "Add: Hermès Un Jardin sur le Nil" }).click();
  await expect(items.getByText("Un Jardin sur le Nil")).toBeVisible();
  await search.fill("terre");
  await owner
    .getByRole("button", { name: /Add: Hermès Terre d'Hermès/ })
    .first()
    .click();
  await expect(owner.getByRole("heading", { name: /Fragrances · 3 fragrances/ })).toBeVisible();

  // --- Reorder: move the last one up to second place -------------------------
  await owner.getByRole("button", { name: /Move up: Terre d'Hermès/ }).click();
  await expect(items.locator("li").nth(1)).toContainText("Terre d'Hermès");

  // --- Remove one -----------------------------------------------------------
  await owner.getByRole("button", { name: "Remove: Un Jardin sur le Nil" }).click();
  await expect(owner.getByRole("heading", { name: /Fragrances · 2 fragrances/ })).toBeVisible();

  // --- Cover upload ---------------------------------------------------------
  await owner
    .locator('input[type="file"]')
    .setInputFiles(path.join(__dirname, "fixtures/avatar.png"));
  await expect(owner.getByRole("button", { name: "Remove cover" })).toBeVisible();

  // --- Public page: ranked numbers, in order ---------------------------------
  await owner.getByRole("link", { name: /View public page/ }).click();
  await expect(owner).toHaveURL(/\/en\/lists\/[0-9a-f-]+$/);
  await expect(owner.getByRole("heading", { level: 1 })).toHaveText("Summer figs and greens");
  const cards = owner.locator("main ol > li");
  await expect(cards).toHaveCount(2);
  await expect(cards.nth(0)).toContainText("1");
  await expect(cards.nth(0)).toContainText("Philosykos");
  await expect(cards.nth(1)).toContainText("Terre d'Hermès");
  const listUrl = owner.url();

  // --- Another user likes it; it shows on the profile and in the feed -------
  const fanContext = await browser.newContext();
  const fan = await fanContext.newPage();
  await signUpAndConfirm(fan);
  await fan.goto(listUrl);
  await fan.getByRole("button", { name: /Like list · No likes/ }).click();
  await expect(fan.getByRole("button", { name: /Unlike list · 1 like/ })).toBeVisible();
  await fan.goto(`/en/${ownerUser.username}`);
  await expect(fan.getByRole("link", { name: "Summer figs and greens" })).toBeVisible();
  await fan.getByRole("button", { name: "Follow" }).click();
  await expect(fan.getByRole("button", { name: /Following|Unfollow/ })).toBeVisible();
  await fan.goto("/en/feed");
  await expect(fan.getByText(/created the list\s+Summer figs and greens/)).toBeVisible();

  // --- Making it private hides it from others --------------------------------
  await owner.goto(editUrl);
  await owner.getByLabel(/Public list/).uncheck();
  await owner.getByRole("button", { name: "Save details" }).click();
  await expect(owner.getByRole("status")).toHaveText("List saved.");
  const hidden = await fan.goto(listUrl);
  expect(hidden?.status()).toBe(404);
  await fan.goto(`/en/${ownerUser.username}/lists`);
  await expect(fan.getByText("No lists yet.")).toBeVisible();
  // Non-owners cannot open the editor.
  await owner.goto(listUrl);
  const editAttempt = await fan.goto(editUrl);
  expect(editAttempt?.status()).toBe(404);

  // --- Delete -------------------------------------------------------------------
  await owner.goto(editUrl);
  owner.once("dialog", (d) => d.accept());
  await owner.getByRole("button", { name: "Delete list" }).click();
  await expect(owner).toHaveURL(new RegExp(`/en/${ownerUser.username}/lists$`));
  await expect(owner.getByText("You haven’t made any lists yet.")).toBeVisible();

  await ownerContext.close();
  await fanContext.close();
});

test("discover page and navigation", async ({ page }) => {
  await page.goto("/en");
  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Discover" })
    .click();
  await expect(page).toHaveURL(/\/en\/discover$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("What the community is wearing");
  await expect(page.getByRole("heading", { name: "Popular this season" })).toBeVisible();
  // Until enough real people rate, the demo accounts' top list stands in (with a demo mark).
  await expect(
    page.getByRole("heading", { name: /^(Highest rated|Rated highest by the demo accounts)/ }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "Houses" })).toBeVisible();
  // The houses with the most fragrances (which ones depends on the catalogue).
  const houses = page.locator("section", { has: page.getByRole("heading", { name: "Houses" }) });
  await houses.locator('a[href^="/en/brands/"]').first().click();
  await expect(page).toHaveURL(/\/en\/brands\/[a-z0-9-]+$/);

  await page.goto("/es/lists");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Listas");
});

test("creator list: linked video, notes, creator rating, sharing and previews", async ({
  browser,
}) => {
  test.setTimeout(90_000);
  const ownerContext = await browser.newContext({
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const owner = await ownerContext.newPage();
  const ownerUser = await signUpAndConfirm(owner);

  // The creator rates a fragrance first (it shows on the list).
  await owner.goto("/en/fragrances/diptyque-philosykos-edt");
  await rate(owner, "4 stars");

  // --- Create with a linked video ------------------------------------------
  await owner.goto("/en/lists/new");
  await owner.getByLabel("Title", { exact: true }).fill("My 15 winter favourites");
  await owner.getByText("Linked video or post").click();
  // An unsafe link is refused on the server.
  await owner.getByLabel("Link", { exact: true }).fill("javascript:alert(1)");
  await owner.getByRole("button", { name: "Create list" }).click();
  await expect(owner.getByText("Enter a full address starting with https://")).toBeVisible();
  // A link without https:// is accepted and completed.
  await owner.getByLabel("Link", { exact: true }).fill("youtube.com/watch?v=abc123");
  await owner.getByLabel("Video title").fill("My 15 favourite winter fragrances");
  await owner.getByRole("button", { name: "Create list" }).click();
  await expect(owner).toHaveURL(/\/en\/lists\/[0-9a-f-]+\/edit$/);
  const listId = owner.url().split("/").at(-2)!;

  // --- Share panel in the editor ----------------------------------------------
  const shareLink = owner.getByRole("textbox", { name: "Public link to the list" });
  await expect(shareLink).toHaveValue(`http://localhost:3000/lists/${listId}`);
  await owner.getByRole("button", { name: "Copy link" }).click();
  await expect(owner.getByText("Link copied")).toBeVisible();
  expect(await owner.evaluate(() => navigator.clipboard.readText())).toBe(
    `http://localhost:3000/lists/${listId}`,
  );

  // --- Add a fragrance and a note ---------------------------------------------
  await owner.getByRole("searchbox", { name: "Search by name or house…" }).fill("philosykos");
  await owner
    .getByRole("button", { name: /Add: Diptyque Philosykos/ })
    .first()
    .click();
  await owner.getByRole("button", { name: "Add note: Philosykos" }).click();
  await owner.getByLabel("Note on Philosykos").fill("Fig leaves on a cold morning.");
  await owner.getByRole("button", { name: "Save note" }).click();
  await expect(owner.getByText("Fig leaves on a cold morning.")).toBeVisible();
  // The video is kept, with the platform detected from the link.
  await expect(owner.getByLabel("Link", { exact: true })).toHaveValue(
    "https://youtube.com/watch?v=abc123",
  );

  // --- A visitor without an account ---------------------------------------------
  const visitorContext = await browser.newContext({ locale: "es-ES" });
  const visitor = await visitorContext.newPage();
  // The shared link has no language: it opens in the visitor's language.
  await visitor.goto(`/lists/${listId}`);
  await expect(visitor).toHaveURL(new RegExp(`/es/lists/${listId}$`));
  await expect(visitor.getByRole("heading", { level: 1 })).toHaveText("My 15 winter favourites");
  const video = visitor.getByRole("link", { name: /Ver en YouTube/ });
  await expect(video).toHaveAttribute("href", "https://youtube.com/watch?v=abc123");
  await expect(video).toHaveAttribute("target", "_blank");
  await expect(video).toHaveAttribute("rel", /noopener/);
  await expect(visitor.getByText("My 15 favourite winter fragrances")).toBeVisible();
  await expect(visitor.getByText("Fig leaves on a cold morning.")).toBeVisible();
  await expect(
    visitor.getByRole("img", { name: `Valoración de ${ownerUser.username}: 4 de 5` }),
  ).toBeVisible();
  await expect(
    visitor.getByRole("link", { name: new RegExp(ownerUser.username) }).first(),
  ).toHaveAttribute("href", `/es/${ownerUser.username}`);
  await expect(visitor.getByRole("button", { name: "Copiar enlace" })).toBeVisible();

  // --- Social previews ------------------------------------------------------------
  const meta = (selector: string) => visitor.locator(selector).first().getAttribute("content");
  expect(await meta('meta[property="og:title"]')).toBe(
    `My 15 winter favourites — una lista de ${ownerUser.username}`,
  );
  expect(await meta('meta[name="description"]')).toMatch(/1 perfume elegidos? por/);
  expect(await meta('meta[name="twitter:card"]')).toBe("summary_large_image");
  const image = await meta('meta[property="og:image"]');
  expect(image).toContain(`/api/og/lists/${listId}?locale=es`);
  expect(await meta('meta[name="twitter:image"]')).toBe(image);
  const png = await visitor.request.get(image!);
  expect(png.status()).toBe(200);
  expect(png.headers()["content-type"]).toBe("image/png");

  // --- Private: nothing is exposed --------------------------------------------------
  await owner.getByLabel(/Public list/).uncheck();
  await owner.getByRole("button", { name: "Save details" }).click();
  await expect(owner.getByRole("status").filter({ hasText: "List saved." })).toBeVisible();
  await expect(owner.getByText(/This list is private/).first()).toBeVisible();
  const hidden = await visitor.goto(`/es/lists/${listId}`);
  expect(hidden?.status()).toBe(404);
  // The share image falls back to the generic site image.
  const fallback = await visitor.request.get(`/api/og/lists/${listId}?locale=es`, {
    maxRedirects: 0,
  });
  expect(fallback.status()).toBe(307);
  expect(fallback.headers()["location"]).toMatch(/\/es\/opengraph-image$/);

  await ownerContext.close();
  await visitorContext.close();
});
