import { expect, test } from "@playwright/test";
import { MENUS, login, openMenu, tabsOf, trackErrors } from "./helpers";

/** no celular (Pixel 7) nenhuma tela pode ter rolagem lateral */
test("todas as telas cabem na largura do celular", async ({ page }) => {
  const errors = trackErrors(page);
  await login(page);
  const width = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  for (const menu of MENUS) {
    await openMenu(page, menu);
    expect(await width(), `${menu}`).toBeLessThanOrEqual(1);
    for (const tab of await tabsOf(page)) {
      await page.locator("main [role=tab]", { hasText: tab }).first().click();
      expect(await width(), `${menu} › ${tab}`).toBeLessThanOrEqual(1);
    }
  }
  await page.locator('header button[aria-label="Abrir meu perfil"]').click();
  expect(await width(), "Meu perfil").toBeLessThanOrEqual(1);
  expect(errors).toEqual([]);
});

test("no celular o quadro do Shark usa setas", async ({ page }) => {
  await login(page);
  await openMenu(page, "Shark");
  await page.locator('[aria-label="Seções do Shark"] [role=tab]', { hasText: "Quadro" }).click();
  await page.getByRole("button", { name: "Nova arte" }).click();
  await page.locator('form[aria-label="Nova arte"] button[type=submit]').click();
  await page.locator('button[aria-label="Avançar etapa"]').first().click();
  await expect(page.locator('section[data-stage="aguardando"] article')).toHaveCount(1);
});
