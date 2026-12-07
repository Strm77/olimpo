import { defineConfig, devices } from "@playwright/test";

/**
 * Testes ponta a ponta contra o build (arquivo único em dist/).
 * Antes: `npm run build:artifact` (o script `npm run test:e2e` já faz isso).
 *
 * - desktop: 1440×900
 * - celular: Pixel 7
 * - iphone: iPhone 17 Pro Max (440×956 CSS, densidade 3, toque, Safari do iOS)
 * - pwa: o build servido por HTTP (Service Worker e manifest não funcionam em file://)
 */
const IPHONE_17_PRO_MAX = {
  viewport: { width: 440, height: 956 },
  screen: { width: 440, height: 956 },
  deviceScaleFactor: 3,
  isMobile: true,
  hasTouch: true,
  userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1",
};
const PREVIEW_PORT = 4173;

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  workers: process.env.CI ? 2 : undefined,
  retries: process.env.CI ? 1 : 0,
  timeout: 120_000,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: { trace: "off", screenshot: "only-on-failure" },
  projects: [
    { name: "desktop", use: { viewport: { width: 1440, height: 900 } }, testIgnore: /celular|iphone|pwa/ },
    { name: "celular", use: { ...devices["Pixel 7"] }, testMatch: /celular/ },
    { name: "iphone", use: IPHONE_17_PRO_MAX, testMatch: /celular|iphone/ },
    { name: "pwa", use: { viewport: { width: 440, height: 956 }, baseURL: `http://localhost:${PREVIEW_PORT}` }, testMatch: /pwa/ },
  ],
  webServer: {
    command: `npx vite preview --port ${PREVIEW_PORT} --strictPort`,
    url: `http://localhost:${PREVIEW_PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
