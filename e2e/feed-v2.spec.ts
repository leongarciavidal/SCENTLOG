import { expect, test } from "@playwright/test";

import { signUpAndConfirm } from "./helpers";

test("feed tabs, follow suggestions, kind filter and reply notifications", async ({ browser }) => {
  const ana = await (await browser.newContext()).newPage();
  const ben = await (await browser.newContext()).newPage();
  const cleo = await (await browser.newContext()).newPage();
  const anaUser = await signUpAndConfirm(ana);
  const benUser = await signUpAndConfirm(ben);
  await signUpAndConfirm(cleo);
  const slug = "diptyque-tam-dao-edt";
  const text = `Pencil shavings and cream (${anaUser.username}).`;

  // Following nobody: the feed suggests people and links to the community.
  await ben.goto("/en/feed");
  await expect(ben.getByRole("heading", { name: "Start by following someone" })).toBeVisible();
  const tabs = ben.getByRole("navigation", { name: "Which activity to see" });
  await expect(tabs.getByRole("link", { name: "Following" })).toHaveAttribute(
    "aria-current",
    "page",
  );

  // Ana reviews; the community tab shows it, the reviews filter keeps it.
  await ana.goto(`/en/fragrances/${slug}`);
  const editor = ana.getByRole("form", { name: "Write a review" });
  await editor.getByLabel("Review").fill(text);
  await editor.getByRole("button", { name: "Publish review" }).click();
  await expect(ana.getByRole("form", { name: "Your review" }).getByRole("status")).toHaveText(
    "Review published.",
  );

  await tabs.getByRole("link", { name: "Community" }).click();
  await expect(ben).toHaveURL(/scope=community/);
  await expect(
    ben.locator("main").getByRole("link", { name: anaUser.username }).first(),
  ).toBeVisible();
  await ben
    .getByRole("list", { name: "Filter by type" })
    .getByRole("link", { name: "Lists" })
    .click();
  await expect(ben).toHaveURL(/scope=community&kind=lists/);
  await expect(ben.locator("main").getByRole("link", { name: anaUser.username })).toHaveCount(0);

  // Ben comments on Ana's review, then Cleo answers: Ben is told about the reply.
  await ben.goto(`/en/fragrances/${slug}`);
  await ben
    .locator("article", { hasText: anaUser.username })
    .getByRole("link", { name: /Read review/ })
    .click();
  await ben.waitForURL(/\/reviews\//);
  const reviewUrl = ben.url();
  await ben.getByLabel("Add a comment").fill("Totally, the cream is lovely.");
  await ben.getByRole("button", { name: "Post comment" }).click();
  await expect(ben.getByText("Totally, the cream is lovely.")).toBeVisible();

  await cleo.goto(reviewUrl);
  await cleo.getByLabel("Add a comment").fill(`Agree with ${benUser.username}.`);
  await cleo.getByRole("button", { name: "Post comment" }).click();
  await expect(cleo.getByText(`Agree with ${benUser.username}.`)).toBeVisible();

  await ben.goto("/en/notifications");
  const list = ben.locator("main ol");
  await expect(list.getByText(`Agree with ${benUser.username}.`)).toBeVisible();
  await expect(list.getByText(/replied/)).toBeVisible();
});
