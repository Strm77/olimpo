import { expect, test } from "@playwright/test";
import { APP_URL, openMenu } from "./helpers";
import { FakeSupabase } from "./fake-supabase";

const EMAIL = "pessoa@exemplo.com", SENHA = "senha-forte-1";

test("duas sessões abertas: uma vê o que a outra cria e nada é sobrescrito", async ({ browser }) => {
  const server = new FakeSupabase();
  server.addUser(EMAIL, SENHA);
  const abrir = async () => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await server.install(context);
    const page = await context.newPage();
    await page.goto(APP_URL);
    await page.fill("#email", EMAIL);
    await page.fill("#password", SENHA);
    await page.click("button[type=submit]");
    await expect(page.locator("header h1")).toHaveText("Home", { timeout: 15_000 });
    return page;
  };
  const minha = await abrir();                 // minha sessão, aberta antes
  const outra = await abrir();                 // a outra pessoa
  await openMenu(outra, "Stefanini");
  await outra.locator("main [role=tab]", { hasText: "Clientes" }).click();
  await outra.getByRole("button", { name: /novo cliente/i }).first().click();
  await outra.locator('input[placeholder="Ex.: Correios"]').fill("Correios");
  await outra.keyboard.press("Enter");
  await expect.poll(() => JSON.stringify([...server.data.values()].map((m) => m.get("stefanini:clientes"))), { timeout: 8000 }).toContain("Correios");

  await openMenu(minha, "Stefanini");
  await minha.locator("main [role=tab]", { hasText: "Clientes" }).click();
  // sem recarregar: a sessão aberta recebe o cliente ao voltar para a aba
  await minha.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(minha.getByText("Correios").first()).toBeVisible({ timeout: 10_000 });
  // a sessão desatualizada cria outro cliente
  await minha.getByRole("button", { name: /novo cliente/i }).first().click();
  await minha.locator('input[placeholder="Ex.: Correios"]').fill("Banco Exemplo");
  await minha.keyboard.press("Enter");
  await minha.waitForTimeout(2000);
  const noServidor = JSON.stringify([...server.data.values()].map((m) => m.get("stefanini:clientes")));
  expect(noServidor).toContain("Correios");
  expect(noServidor).toContain("Banco Exemplo");
  await minha.reload();
  await expect(minha.locator("header h1")).toBeVisible({ timeout: 15_000 });
  await openMenu(minha, "Stefanini");
  await minha.locator("main [role=tab]", { hasText: "Clientes" }).click();
  await expect(minha.getByText("Correios").first()).toBeVisible();
  await expect(minha.getByText("Banco Exemplo").first()).toBeVisible();
});

test("conflito: sessão desatualizada grava por cima e as duas versões são juntadas", async ({ browser }) => {
  const server = new FakeSupabase();
  server.addUser(EMAIL, SENHA);
  server.blockPull = true; // a minha aba NÃO recebe a novidade antes de gravar
  const abrir = async () => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await server.install(context);
    const page = await context.newPage();
    await page.goto(APP_URL);
    await page.fill("#email", EMAIL);
    await page.fill("#password", SENHA);
    await page.click("button[type=submit]");
    await expect(page.locator("header h1")).toHaveText("Home", { timeout: 15_000 });
    await openMenu(page, "Stefanini");
    await page.locator("main [role=tab]", { hasText: "Clientes" }).click();
    return page;
  };
  const novoCliente = async (page: import("@playwright/test").Page, nome: string) => {
    await page.getByRole("button", { name: /novo cliente/i }).first().click();
    await page.locator('input[placeholder="Ex.: Correios"]').fill(nome);
    await page.keyboard.press("Enter");
  };
  const clientes = () => JSON.stringify([...server.data.values()].map((m) => m.get("stefanini:clientes")));
  const minha = await abrir();
  const outra = await abrir();
  await novoCliente(outra, "Correios");
  await expect.poll(clientes, { timeout: 8000 }).toContain("Correios");
  await novoCliente(minha, "Banco Exemplo"); // grava sem saber do Correios
  await expect.poll(clientes, { timeout: 8000 }).toContain("Banco Exemplo");
  expect(clientes()).toContain("Correios"); // não foi apagado
  // e a minha tela passa a mostrar os dois
  await minha.getByRole("button", { name: /voltar|todos os clientes/i }).first().click().catch(() => undefined);
  await expect(minha.getByText("Correios").first()).toBeVisible({ timeout: 10_000 });
});
