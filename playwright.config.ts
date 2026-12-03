import { defineConfig, devices } from "@playwright/test";

/**
 * Testes ponta a ponta contra o build (arquivo único em dist/).
 * Antes: `npm run build:artifact` (o script `npm run test:e2e` já faz isso).
 */
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  workers: process.env.CI ? 2 : undefined,
  retries: process.env.CI ? 1 : 0,
  timeout: 120_000,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: { trace: "off", screenshot: "only-on-failure" },
  projects: [
    { name: "desktop", use: { viewport: { width: 1440, height: 900 } }, testIgnore: /celular/ },
    { name: "celular", use: { ...devices["Pixel 7"] }, testMatch: /celular/ },
  ],
});
