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

test("[E2E-03] 選守衛後舞台出現推薦打手節點", async ({ page }) => {
  const defenderCount = e2eTargets.preloadedDefenderIds.length;
  await openHome(page, e2eTargets.preloadedDefenderIds);

  await expect(removeButtons(page)).toHaveCount(defenderCount);

  const nodeButtons = stage(page).getByRole("button");
  await expect.poll(() => nodeButtons.count()).toBeGreaterThan(defenderCount);
});
