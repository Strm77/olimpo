import { expect, test } from "@playwright/test";
import { APP_URL, ARTIFACT_URL, login, openMenu } from "./helpers";
import { FakeSupabase } from "./fake-supabase";

/** a sessão fica gravada no navegador: atualizar a página não desloga */
for (const [nome, url] of [["app", APP_URL], ["artifact", ARTIFACT_URL]] as const) {
  test(`continua logado ao atualizar a página (${nome})`, async ({ page }) => {
    await login(page, url);
    await page.reload();
    await expect(page.locator("header h1")).toHaveText("Home", { timeout: 30_000 });
    await expect(page.locator("#email")).toHaveCount(0);
  });
}

test("Sair encerra a sessão de verdade", async ({ page }) => {
  await login(page);
  await page.getByRole("button", { name: "Sair" }).click();
  await expect(page.locator("#email")).toBeVisible();
  await page.reload();
  await expect(page.locator("#email")).toBeVisible();
  await expect(page.locator("header h1")).toHaveCount(0);
});

test("perfil criado fica no servidor e continua logado ao atualizar", async ({ page, context }) => {
  const server = new FakeSupabase();
  await server.install(context);
  await page.goto(APP_URL);
  await page.getByRole("button", { name: "criar perfil" }).click();
  await page.fill("#name", "Pessoa Exemplo");
  await page.fill("#email", "pessoa@exemplo.com");
  await page.fill("#password", "senha123");
  await page.fill("#confirm", "senha123");
  await page.click("button[type=submit]");
  await expect(page.locator("header h1")).toHaveText("Home", { timeout: 30_000 });
  expect(server.users.map((u) => u.email)).toEqual(["pessoa@exemplo.com"]);
  await page.reload();
  await expect(page.locator("header h1")).toHaveText("Home", { timeout: 30_000 });
});

test("modo Lock continua ligado depois de atualizar", async ({ page }) => {
  await login(page);
  await page.locator('[role=radio]:has-text("Lock")').click();
  await page.fill("[data-pin]", "4321");
  await page.fill("[data-pin-confirm]", "4321");
  await page.getByRole("button", { name: "Ativar modo Lock" }).click();
  await page.reload();
  await expect(page.locator("header h1")).toBeVisible({ timeout: 30_000 });
  await openMenu(page, "Cofrinho");
  await expect(page.locator("main input[type=password]").first()).toBeVisible();
});
