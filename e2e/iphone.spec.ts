import { expect, test, type Page } from "@playwright/test";
import { MENUS, login, openMenu, tabsOf, trackErrors } from "./helpers";

/**
 * iPhone 17 Pro Max (440×956): barra de abas inferior, cabeçalho fixo, campos sem zoom,
 * teclado virtual, gaveta, áreas seguras (Dynamic Island / indicador Home) e modo paisagem.
 */

const tabbar = (page: Page) => page.locator("nav.mobile-tabbar");

/** simula as áreas seguras do iPhone instalado (o Chromium não tem env(safe-area-inset-*)) */
async function fakeSafeAreas(page: Page, css: string) {
  await page.addInitScript((css) => {
    document.addEventListener("DOMContentLoaded", () => {
      const s = document.createElement("style");
      s.textContent = css;
      document.head.append(s);
    });
  }, css);
}

test("barra de abas inferior troca de menu e fica dentro da tela", async ({ page }) => {
  const errors = trackErrors(page);
  await login(page);
  await expect(tabbar(page)).toBeVisible();
  const box = (await tabbar(page).boundingBox())!;
  expect(box.y + box.height).toBeLessThanOrEqual(956);
  expect(box.x).toBeGreaterThanOrEqual(0);
  for (const menu of MENUS) {
    await tabbar(page).getByRole("button", { name: menu }).click();
    await expect(page.locator("header h1")).toHaveText(menu);
    await expect(tabbar(page).getByRole("button", { name: menu })).toHaveAttribute("aria-current", "page");
  }
  // o rail e o cabeçalho do computador não aparecem
  await expect(page.locator("aside")).toBeHidden();
  expect(errors).toEqual([]);
});

test("cabeçalho fica preso no topo ao rolar e trocar de menu volta ao topo", async ({ page }) => {
  await login(page);
  await openMenu(page, "Cofrinho");
  await page.mouse.wheel(0, 900);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(100);
  const header = (await page.locator("header").boundingBox())!;
  expect(Math.round(header.y)).toBe(0);
  await tabbar(page).getByRole("button", { name: "Shark" }).click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
});

test("nenhum campo de formulário tem fonte menor que 16px (o Safari daria zoom)", async ({ page }) => {
  await login(page);
  const small = () =>
    page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>("input, textarea, select")]
        .filter((el) => !["checkbox", "radio", "range", "file", "color", "hidden"].includes((el as HTMLInputElement).type) && el.offsetParent !== null)
        .filter((el) => parseFloat(getComputedStyle(el).fontSize) < 16)
        .map((el) => el.getAttribute("aria-label") || el.id || el.outerHTML.slice(0, 60))
    );
  for (const menu of MENUS) {
    await openMenu(page, menu);
    for (const tab of await tabsOf(page)) {
      await page.locator("main [role=tab]", { hasText: tab }).first().click();
      expect(await small(), `${menu} › ${tab}`).toEqual([]);
    }
    expect(await small(), menu).toEqual([]);
  }
});

test("teclado aberto: a barra de abas sai da frente e volta ao fechar", async ({ page }) => {
  await login(page);
  await openMenu(page, "Tarefas");
  const field = page.getByRole("textbox", { name: "Nova tarefa Pessoal" });
  await field.tap();
  await expect(page.locator("html")).toHaveAttribute("data-keyboard", "open");
  await expect.poll(async () => (await tabbar(page).boundingBox())!.y).toBeGreaterThanOrEqual(956);
  await field.fill("Comprar pão");
  await field.press("Enter");
  await page.locator("header h1").tap();
  await expect(page.locator("html")).not.toHaveAttribute("data-keyboard", "open");
  await expect.poll(async () => (await tabbar(page).boundingBox())!.y).toBeLessThan(956);
  await expect(page.getByText("Comprar pão", { exact: true })).toBeVisible();
});

test("gaveta do painel abre pelo cabeçalho, navega e fecha com Esc", async ({ page }) => {
  await login(page);
  await page.getByRole("button", { name: "Abrir painel" }).click();
  const drawer = page.getByRole("dialog", { name: "Painel" });
  await expect(drawer).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
  await page.getByRole("button", { name: "Abrir painel" }).click();
  await drawer.getByRole("button", { name: /^Stefanini/ }).click();
  await expect(drawer).toBeHidden();
  await expect(page.locator("header h1")).toHaveText("Stefanini");
});

test("áreas seguras: conteúdo abaixo da Dynamic Island e barra acima do indicador Home", async ({ page }) => {
  await fakeSafeAreas(page, ":root{--safe-top:62px!important;--safe-bottom:34px!important}");
  await login(page);
  const h1 = (await page.locator("header h1").boundingBox())!;
  expect(h1.y).toBeGreaterThanOrEqual(62);
  const bar = (await tabbar(page).locator("> div").boundingBox())!;
  expect(956 - (bar.y + bar.height)).toBeGreaterThanOrEqual(34);
  // botões de menu continuam todos clicáveis
  await tabbar(page).getByRole("button", { name: "Orbital" }).click();
  await expect(page.locator("header h1")).toHaveText("Orbital");
});

test("modo paisagem: lateral respeita a Dynamic Island e nada passa da largura", async ({ page }) => {
  await fakeSafeAreas(page, ":root{--safe-left:62px!important;--safe-right:62px!important;--safe-bottom:21px!important}");
  await page.setViewportSize({ width: 956, height: 440 });
  const errors = trackErrors(page);
  await login(page);
  const aside = (await page.locator("aside").boundingBox())!;
  expect(aside.x).toBeGreaterThanOrEqual(62);
  // pouca altura: o painel detalhado começa fechado para sobrar espaço ao conteúdo
  await expect(page.getByTestId("painel-detalhado")).toHaveAttribute("aria-hidden", "true");
  for (const menu of MENUS) {
    await openMenu(page, menu);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), menu).toBeLessThanOrEqual(1);
  }
  expect(errors).toEqual([]);
});
