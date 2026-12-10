/**
 * Gera os prints de docs/telas a partir do build (dist/index.html), só com dados de exemplo.
 * Uso: npm run build && node scripts/screenshots.mjs
 */
import { chromium } from "playwright";
import { pathToFileURL } from "node:url";
import path from "node:path";
import fs from "node:fs";

const URL = pathToFileURL(path.resolve("dist/index.html")).href;
const OUT = path.resolve("docs/telas");
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
async function session(viewport, extra = {}) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1, ...extra });
  await page.goto(URL);
  return page;
}
const login = async (page) => {
  await page.fill("#email", "Teste");
  await page.fill("#password", "1234");
  await page.click("button[type=submit]");
  await page.locator("header h1").waitFor();
  await page.waitForTimeout(800);
};
const shot = (page, name) => page.screenshot({ path: path.join(OUT, `${name}.png`) });
const menu = async (page, name) => {
  await page.locator(`aside button[aria-label="${name}"]`).click();
  await page.waitForTimeout(500);
};

const desk = await session({ width: 1440, height: 900 });
await page_login();
async function page_login() {
  await desk.waitForTimeout(1200);
  await shot(desk, "01-login");
  await login(desk);
}
await shot(desk, "02-home");
for (const [m, f] of [["Cofrinho", "03-cofrinho"], ["Shark", "04-shark"], ["Stefanini", "05-stefanini"], ["Tarefas", "06-tarefas"], ["Editais", "07-editais"]]) {
  await menu(desk, m);
  await shot(desk, f);
}
// iPhone 17 Pro Max (440×956 CSS)
const cel = await session({ width: 440, height: 956 }, { isMobile: true, hasTouch: true });
await login(cel);
await shot(cel, "08-celular-home");
await cel.locator("nav.mobile-tabbar button", { hasText: "Cofrinho" }).click();
await cel.waitForTimeout(500);
await shot(cel, "09-celular-cofrinho");
await browser.close();
console.log("prints gerados em docs/telas");
