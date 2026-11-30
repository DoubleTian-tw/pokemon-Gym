import { expect, test } from "@playwright/test";

import { e2eTargets } from "./support/e2e-targets";
import {
  addTargetDefender,
  clearButton,
  defenderBar,
  openHome,
  readDefenderQuery,
  removeButtons,
  stubExternalSprites,
} from "./support/gym-page";

test.beforeEach(async ({ page }) => {
  await stubExternalSprites(page);
});

test("[E2E-02] 可選擇、移除與清空守衛", async ({ page }) => {
  await openHome(page);
  await expect(removeButtons(page)).toHaveCount(0);
  await expect(clearButton(page)).toHaveCount(0);

  await defenderBar(page)
    .getByRole("button", { name: e2eTargets.labels.addDefender })
    .first()
    .click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("searchbox")).toBeVisible();

  await dialog.getByRole("searchbox").fill(e2eTargets.searchKeyword);
  const candidate = dialog.getByRole("button", {
    name: new RegExp(e2eTargets.searchKeyword),
    pressed: false,
  });
  await expect(candidate).toBeVisible();
  await candidate.click();
  await dialog.getByRole("button", { name: e2eTargets.labels.done }).click();
  await expect(dialog).toBeHidden();

  await expect(removeButtons(page)).toHaveCount(1);
  await expect
    .poll(() => readDefenderQuery(page))
    .toContain(e2eTargets.targetDefenderId);

  await removeButtons(page).click();
  await expect(removeButtons(page)).toHaveCount(0);
  await expect
    .poll(() => readDefenderQuery(page))
    .not.toContain(e2eTargets.targetDefenderId);

  await addTargetDefender(page);
  await expect(removeButtons(page)).toHaveCount(1);
  await clearButton(page).click();
  await expect(removeButtons(page)).toHaveCount(0);
  await expect(clearButton(page)).toBeHidden();
  await expect.poll(() => readDefenderQuery(page)).toHaveLength(0);
  expect(new URL(page.url()).searchParams.has(e2eTargets.queryKey)).toBe(false);
});
