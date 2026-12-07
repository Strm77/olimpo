import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { DEMO } from "./helpers";

/**
 * PWA: manifest, ícones, metas do iPhone, Service Worker, funcionamento sem internet
 * e a garantia de que dados do servidor (Supabase) não vão para o cache.
 * Roda contra `vite preview` (http://localhost), pois o Service Worker não funciona em file://.
 */

test("manifest completo, com ícones que existem", async ({ page, request }) => {
  await page.goto("/");
  const href = await page.locator('link[rel="manifest"]').getAttribute("href");
  expect(href).toMatch(/manifest\.webmanifest$/);
  const manifestUrl = new URL(href!, page.url());
  const res = await request.get(manifestUrl.href);
  expect(res.ok()).toBe(true);
  const m = await res.json();
  expect(m).toMatchObject({ name: expect.stringContaining("Olimpo"), short_name: "Olimpo", display: "standalone", lang: "pt-BR" });
  expect(m.start_url).toBeTruthy();
  expect(m.theme_color).toMatch(/^#/);
  expect(m.background_color).toMatch(/^#/);
  const sizes = m.icons.map((i: { sizes: string }) => i.sizes);
  expect(sizes).toEqual(expect.arrayContaining(["192x192", "512x512"]));
  expect(m.icons.some((i: { purpose?: string }) => i.purpose === "maskable")).toBe(true);
  for (const icon of m.icons) {
    const r = await request.get(new URL(icon.src, manifestUrl).href);
    expect(r.ok(), icon.src).toBe(true);
    expect(r.headers()["content-type"]).toContain("image/png");
  }
});

test("metas do iPhone: app em tela cheia, ícone e tela de abertura", async ({ page, request }) => {
  await page.goto("/");
  const meta = (name: string) => page.locator(`meta[name="${name}"]`).getAttribute("content");
  expect(await meta("apple-mobile-web-app-capable")).toBe("yes");
  expect(await meta("apple-mobile-web-app-status-bar-style")).toBe("black-translucent");
  expect(await meta("apple-mobile-web-app-title")).toBe("Olimpo");
  expect(await meta("viewport")).toContain("viewport-fit=cover");
  expect(await meta("theme-color")).toBeTruthy();
  const icon = await page.locator('link[rel="apple-touch-icon"]:not([sizes])').getAttribute("href");
  expect((await request.get(new URL(icon!, page.url()).href)).ok()).toBe(true);
  // tela de abertura do iPhone 17 Pro Max (440×956 @3x), em pé e deitado
  const splash = page.locator('link[rel="apple-touch-startup-image"][media*="device-width: 440px"]');
  await expect(splash).toHaveCount(2);
  for (const href of await splash.evaluateAll((els) => els.map((e) => e.getAttribute("href")!))) {
    expect((await request.get(new URL(href, page.url()).href)).ok(), href).toBe(true);
  }
});

test("Service Worker registra, controla a página e o app abre sem internet", async ({ page, context }) => {
  await page.goto("/");
  await expect(page.locator("#email")).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);

  // sem internet: o app inteiro vem do cache, e a conta de teste entra normalmente
  await context.setOffline(true);
  await page.reload();
  await page.fill("#email", DEMO.login);
  await page.fill("#password", DEMO.senha);
  await page.click("button[type=submit]");
  await expect(page.locator("header h1")).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "Sem conexão" })).toBeVisible();
  await context.setOffline(false);
  await expect(page.getByRole("status").filter({ hasText: "Sem conexão" })).toBeHidden();
});

test("a página offline fica guardada para quando o app ainda não foi salvo", async ({ page, context }) => {
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  // o cache guarda a página do app; a página offline existe para quando nem ela foi salva
  const offline = await page.evaluate(async () => (await caches.match("./offline.html")) !== undefined || (await caches.match("/offline.html")) !== undefined);
  expect(offline).toBe(true);
  await context.setOffline(false);
});

test("o cache guarda só arquivos do app, nunca dados ou login do servidor", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  const urls = await page.evaluate(async () => {
    const all: string[] = [];
    for (const name of await caches.keys()) for (const req of await (await caches.open(name)).keys()) all.push(req.url);
    return all;
  });
  expect(urls.length).toBeGreaterThan(0);
  for (const url of urls) {
    const u = new URL(url);
    expect(u.host === "localhost:4173" || /fonts\.(googleapis|gstatic)\.com$/.test(u.host), url).toBe(true);
    expect(url).not.toMatch(/supabase|token|auth|rest\/v1/);
  }
});

test("o artifact do claude.ai não leva manifest nem Service Worker", async () => {
  const html = readFileSync("dist/artifact.html", "utf8");
  const head = html.slice(0, html.indexOf("<script"));
  expect(head).not.toContain('rel="manifest"');
  expect(head).not.toContain("apple-touch-startup-image");
  expect(head).not.toContain("apple-mobile-web-app-capable");
});
