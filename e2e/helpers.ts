import { expect, type Page } from "@playwright/test";
import { pathToFileURL } from "node:url";
import path from "node:path";

export const APP_URL = pathToFileURL(path.resolve("dist/index.html")).href;
export const ARTIFACT_URL = pathToFileURL(path.resolve("dist/artifact.html")).href;

/** conta de demonstração criada pelo próprio app */
export const DEMO = { login: "Teste", senha: "1234" };

/** guarda os erros de JavaScript da página para conferir no fim do teste */
export function trackErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  return errors;
}

export async function login(page: Page, url = APP_URL) {
  await page.goto(url);
  await page.fill("#email", DEMO.login);
  await page.fill("#password", DEMO.senha);
  await page.click("button[type=submit]");
  await expect(page.locator("header h1")).toBeVisible({ timeout: 15_000 });
}

export const MENUS = ["Home", "Cofrinho", "Shark", "Stefanini", "Tarefas", "Diário", "Editais"] as const;

/** abre um menu pela lateral (desktop) ou pelas abas do topo (celular) */
export async function openMenu(page: Page, menu: string) {
  const rail = page.locator(`aside button[aria-label="${menu}"]`);
  if (await rail.isVisible()) await rail.click();
  else await page.locator("nav button:visible", { hasText: menu }).first().click();
  await expect(page.locator("header h1").first()).toContainText(menu === "Tarefas" ? "Tarefas" : menu);
}

/** abas internas do menu aberto */
export const tabsOf = (page: Page) => page.locator("main [role=tab]").allInnerTexts().then((t) => t.map((x) => x.split("\n")[0].trim()));
