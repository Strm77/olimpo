import { expect, test } from "@playwright/test";
import { APP_URL, ARTIFACT_URL, DEMO, login, trackErrors } from "./helpers";

test("senha errada não entra", async ({ page }) => {
  await page.goto(APP_URL);
  await page.fill("#email", DEMO.login);
  await page.fill("#password", "errada");
  await page.click("button[type=submit]");
  await page.waitForTimeout(1500);
  await expect(page.locator("#email")).toBeVisible();
  await expect(page.locator("header h1")).toHaveCount(0);
});

test("login de demonstração abre a Home e sair volta ao login", async ({ page }) => {
  const errors = trackErrors(page);
  await login(page);
  await expect(page.locator("header h1")).toHaveText("Home");
  await page.getByRole("button", { name: "Sair" }).click();
  await expect(page.locator("#email")).toBeVisible();
  expect(errors).toEqual([]);
});

test("arquivo publicado no claude.ai mostra o login (regressão v25)", async ({ page }) => {
  const errors = trackErrors(page);
  await login(page, ARTIFACT_URL);
  expect(errors).toEqual([]);
});
