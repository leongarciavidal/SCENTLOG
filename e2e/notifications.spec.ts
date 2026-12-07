import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

import { signUpAndConfirm, settleAnimations } from "./helpers";

test("follows, likes and comments arrive as notifications", async ({ browser }) => {
  const ana = await (await browser.newContext()).newPage();
  const ben = await (await browser.newContext()).newPage();
  const anaUser = await signUpAndConfirm(ana);
  const benUser = await signUpAndConfirm(ben);
  const slug = "diptyque-tam-dao-edt";

  // A new account starts with an empty page and a plain bell.
  await ana.goto("/en/notifications");
  await expect(ana.getByText("No notifications yet.")).toBeVisible();
  await expect(ana.getByRole("link", { name: "Notifications", exact: true })).toBeVisible();

  await ana.goto(`/en/fragrances/${slug}`);
  const editor = ana.getByRole("form", { name: "Write a review" });
  await editor
    .getByLabel("Review")
    .fill(`Creamy sandalwood with a pencil-shaving edge (${anaUser.username}).`);
  await editor.getByRole("button", { name: "Publish review" }).click();
  await expect(ana.getByRole("form", { name: "Your review" }).getByRole("status")).toHaveText(
    "Review published.",
  );

  // Ben follows Ana, likes her review and comments on it.
  await ben.goto(`/en/${anaUser.username}`);
  await ben.getByRole("button", { name: "Follow" }).click();
  await expect(ben.getByRole("button", { name: /Following|Unfollow/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await ben.goto(`/en/fragrances/${slug}`);
  const review = ben.locator("article", { hasText: anaUser.username });
  await review.getByRole("button", { name: /Like · No likes/ }).click();
  await expect(review.getByRole("button", { name: /Unlike · 1 like/ })).toBeVisible();
  await review.getByRole("link", { name: /Read review/ }).click();
  await ben.getByLabel("Add a comment").fill(`Spot on, ${anaUser.username}.`);
  await ben.getByRole("button", { name: "Post comment" }).click();
  await expect(ben.getByText(`Spot on, ${anaUser.username}.`)).toBeVisible();

  // Ana's bell counts the three; the page lists them, marked as new.
  await ana.goto("/en");
  await ana.getByRole("link", { name: "Notifications (3 new)" }).click();
  await expect(ana).toHaveURL(/\/en\/notifications$/);
  const list = ana.locator("main ol");
  await expect(list.getByRole("listitem")).toHaveCount(3);
  await expect(list.getByText("started following you")).toBeVisible();
  await expect(list.getByText(/liked\s+your review\s+of Diptyque Tam Dao/)).toBeVisible();
  await expect(list.getByText(/commented on\s+your review/)).toBeVisible();
  await expect(list.getByText(`Spot on, ${anaUser.username}.`)).toBeVisible();
  await expect(list.getByText("New", { exact: true })).toHaveCount(3);
  await expect(list.getByRole("link", { name: benUser.username }).first()).toBeVisible();

  await settleAnimations(ana);

  const { violations } = await new AxeBuilder({ page: ana })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .exclude("nextjs-portal")
    .analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.target.join(" ")}`)).toEqual([]);

  // Opening the page marks them as seen: the badge clears and stays cleared.
  await expect(ana.getByRole("link", { name: "Notifications", exact: true })).toBeVisible();
  await ana.reload();
  await expect(list.getByRole("listitem")).toHaveCount(3);
  await expect(list.getByText("New", { exact: true })).toHaveCount(0);

  // Visitors are sent to sign in.
  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto("/en/notifications");
  await expect(visitor).toHaveURL(/\/en\/login/);
});
