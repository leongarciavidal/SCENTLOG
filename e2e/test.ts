import { test as base, type Page } from "@playwright/test";

export * from "@playwright/test";

/**
 * Pages stream: the shell (header, loading skeleton) arrives first and the
 * content follows in hidden `<div hidden id="S:…">` blocks that React moves
 * into place shortly after (it batches those reveals). Until then the content
 * exists twice in the DOM, which trips Playwright's strict mode. So after every
 * full page load (goto / reload, on any page of any context) wait until React
 * has revealed everything.
 */
async function revealed(page: Page) {
  await page.waitForFunction(() => !document.querySelector('div[hidden][id^="S:"]'));
}

function patchPages(page: Page) {
  const proto = Object.getPrototypeOf(page) as Page;
  const goto = proto.goto;
  const reload = proto.reload;
  proto.goto = async function (this: Page, ...args: Parameters<Page["goto"]>) {
    const response = await goto.apply(this, args);
    if (args[1]?.waitUntil !== "commit") await revealed(this);
    return response;
  };
  proto.reload = async function (this: Page, ...args: Parameters<Page["reload"]>) {
    const response = await reload.apply(this, args);
    if (args[0]?.waitUntil !== "commit") await revealed(this);
    return response;
  };
}

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export const test = base.extend<{}, { revealStreamedContent: void }>({
  revealStreamedContent: [
    async ({ browser }, use) => {
      const context = await browser.newContext();
      patchPages(await context.newPage());
      await context.close();
      await use();
    },
    { auto: true, scope: "worker" },
  ],
});
