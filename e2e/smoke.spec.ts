import { expect, test } from "@playwright/test";

import {
  defenderBar,
  openHome,
  stage,
  stubExternalSprites,
} from "./support/gym-page";

test.beforeEach(async ({ page }) => {
  await stubExternalSprites(page);
});

test("[E2E-01] 首頁載入且無 console error", async ({ page }) => {
  const consoleErrors: string[] = [];
  const pageErrors: Error[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });
  page.on("pageerror", (error) => pageErrors.push(error));

  await openHome(page);

  await expect(defenderBar(page)).toBeVisible();
  await expect(stage(page)).toBeVisible();
  expect(consoleErrors).toHaveLength(0);
  expect(pageErrors).toHaveLength(0);
});
