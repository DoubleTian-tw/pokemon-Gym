import type { Locator, Page } from "@playwright/test";

import { e2eTargets } from "./e2e-targets";

const SPRITE_ORIGIN_PATTERN = "https://raw.githubusercontent.com/**";
const EMPTY_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>';

export async function stubExternalSprites(page: Page) {
  await page.route(SPRITE_ORIGIN_PATTERN, (route) =>
    route.fulfill({
      status: 200,
      contentType: "image/svg+xml",
      body: EMPTY_SVG,
    }),
  );
}

export async function openHome(
  page: Page,
  defenderIds: readonly string[] = [],
) {
  const query =
    defenderIds.length > 0
      ? `/?${e2eTargets.queryKey}=${defenderIds.join(",")}`
      : "/";
  await page.goto(query, { waitUntil: "networkidle" });
}

export function defenderBar(page: Page): Locator {
  return page.getByRole("region", { name: e2eTargets.labels.defenderBar });
}

export function removeButtons(page: Page): Locator {
  return defenderBar(page).getByRole("button", {
    name: e2eTargets.removeButtonPattern,
  });
}

export function clearButton(page: Page): Locator {
  return defenderBar(page).getByRole("button", {
    name: e2eTargets.labels.clearDefenders,
  });
}

export function stage(page: Page): Locator {
  return page.getByRole("region", { name: e2eTargets.labels.stage });
}

export function readDefenderQuery(page: Page): string[] {
  const value = new URL(page.url()).searchParams.get(e2eTargets.queryKey);
  return value ? value.split(",") : [];
}

export async function addTargetDefender(page: Page) {
  await defenderBar(page)
    .getByRole("button", { name: e2eTargets.labels.addDefender })
    .first()
    .click();

  const dialog = page.getByRole("dialog");
  await dialog.getByRole("searchbox").fill(e2eTargets.searchKeyword);
  await dialog
    .getByRole("button", {
      name: new RegExp(e2eTargets.searchKeyword),
      pressed: false,
    })
    .click();
  await dialog.getByRole("button", { name: e2eTargets.labels.done }).click();
  await dialog.waitFor({ state: "hidden" });
}
