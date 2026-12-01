import { expect, test } from "@playwright/test";

import { e2eTargets } from "./support/e2e-targets";
import { openHome, stubExternalSprites } from "./support/gym-page";

test.beforeEach(async ({ page }) => {
  await stubExternalSprites(page);
});

test("[E2E-05] 打手數量下拉可選 6/12/18/24，預設 12 且重新整理後保留", async ({
  page,
}) => {
  await openHome(page, e2eTargets.preloadedDefenderIds);

  await page
    .getByRole("button", { name: e2eTargets.labels.canvasSettings })
    .click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();

  const select = dialog.getByLabel(e2eTargets.labels.attackerCountSelect);
  await expect(select).toHaveValue("12");
  await expect(select.locator("option")).toHaveText(["6", "12", "18", "24"]);

  await select.selectOption("6");
  await expect(select).toHaveValue("6");

  await page.reload();
  await page
    .getByRole("button", { name: e2eTargets.labels.canvasSettings })
    .click();
  await expect(
    page.getByRole("dialog").getByLabel(e2eTargets.labels.attackerCountSelect),
  ).toHaveValue("6");
});
