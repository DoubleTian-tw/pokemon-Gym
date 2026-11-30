import { expect, test } from "@playwright/test";

import { e2eTargets } from "./support/e2e-targets";
import {
  openHome,
  removeButtons,
  stage,
  stubExternalSprites,
} from "./support/gym-page";

test.beforeEach(async ({ page }) => {
  await stubExternalSprites(page);
});

test("[E2E-04] 相剋標籤膠囊有渲染", async ({ page }) => {
  await openHome(page, e2eTargets.preloadedDefenderIds);
  await expect(removeButtons(page)).toHaveCount(
    e2eTargets.preloadedDefenderIds.length,
  );

  const nodeButtons = stage(page).getByRole("button");
  await expect.poll(() => nodeButtons.count()).toBeGreaterThan(0);

  await page
    .getByRole("button", { name: e2eTargets.labels.canvasSettings })
    .click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await dialog
    .getByRole("switch", { name: e2eTargets.labels.edgeDetailSwitch })
    .click();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();

  await nodeButtons.last().click();

  // 唯一允許的 CSS locator 例外：限舞台內、僅此測試，只斷言數量。
  const pills = stage(page).locator(e2eTargets.pillSelector);
  await expect(pills).not.toHaveCount(0);
});
