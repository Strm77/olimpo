import { expect, test } from "@playwright/test";
import { MENUS, login, openMenu, tabsOf, trackErrors } from "./helpers";

/** cada menu e cada aba carregam sem erro de JavaScript */
for (const menu of MENUS) {
  test(`menu ${menu} e todas as abas carregam`, async ({ page }) => {
    const errors = trackErrors(page);
    await login(page);
    await openMenu(page, menu);
    await expect(page.locator("main")).not.toBeEmpty();
    for (const tab of await tabsOf(page)) {
      await page.locator("main [role=tab]", { hasText: tab }).first().click();
      await expect(page.locator("main [role=tab][aria-selected=true]", { hasText: tab }).first()).toBeVisible();
    }
    expect(errors).toEqual([]);
  });
}

test("Meu perfil abre pelo avatar", async ({ page }) => {
  const errors = trackErrors(page);
  await login(page);
  await page.locator('aside button[aria-label="Meu perfil"]').click();
  await expect(page.locator("header h1")).toHaveText("Meu perfil");
  expect(errors).toEqual([]);
});
