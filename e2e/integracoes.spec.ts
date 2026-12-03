import { expect, test } from "@playwright/test";
import { login, openMenu, trackErrors } from "./helpers";

test("Shark: arrastar arte no quadro muda o status e aparece em Atividades", async ({ page }) => {
  const errors = trackErrors(page);
  await login(page);
  await openMenu(page, "Shark");
  for (let i = 0; i < 2; i++) {
    await page.getByRole("button", { name: "Nova arte" }).click();
    await page.locator('form[aria-label="Nova arte"] button[type=submit]').click();
  }
  await page.dragAndDrop('article[data-art="Arte 2"]', 'section[data-stage="revisao"]');
  await expect(page.locator('section[data-stage="revisao"] article[data-art="Arte 2"]')).toBeVisible();
  await expect(page.locator('button[aria-label="Avançar etapa"]').first()).toBeHidden(); // setas só no celular
  await page.locator("main [role=tab]", { hasText: "Atividades" }).click();
  await expect(page.locator("[data-testid=atividades-artes]")).toContainText("Arte 2 — Em revisão");
  expect(errors).toEqual([]);
});

test("Shark: controle por piloto e pagamento que entra no Cofrinho", async ({ page }) => {
  await login(page);
  await openMenu(page, "Shark");
  await page.locator("main [role=tab]", { hasText: "Clientes" }).click();
  await page.getByRole("button", { name: "Abrir Senta o Pé" }).click();
  await page.getByRole("button", { name: "Mais uma arte Lucas" }).click();
  await page.getByRole("button", { name: "Mais uma arte Alfredinho" }).click();
  await expect(page.locator("[data-testid=controle-cliente] tbody tr").first()).toContainText("1");
  await page.fill('input[aria-label="Valor recebido"]', "1.500,00");
  await page.fill('input[aria-label="Observação"]', "Etapa 1");
  await page.locator('section[aria-label="Pagamentos"] button[type=submit]').click();
  await expect(page.locator("[data-testid=shark-recebido]")).toContainText("R$ 1.500,00");
  await openMenu(page, "Cofrinho");
  await expect(page.locator("li", { hasText: "Shark · Senta o Pé" }).first()).toContainText("R$ 1.500,00");
});

test("Shark: editar cliente (nome, local e banner)", async ({ page, browser }) => {
  const g = await browser.newPage({ viewport: { width: 600, height: 200 } });
  await g.setContent('<body style="margin:0;background:linear-gradient(90deg,#7c3aed,#111)"></body>');
  const png = await g.screenshot();
  await g.close();
  await login(page);
  await openMenu(page, "Shark");
  await page.locator("main [role=tab]", { hasText: "Clientes" }).click();
  await page.getByRole("button", { name: "Abrir NKR" }).click();
  await page.getByRole("button", { name: "Editar cliente" }).click();
  await page.fill("#cl-local", "Cidade Exemplo / SP");
  await page.setInputFiles('input[aria-label="Arquivo do banner"]', { name: "banner.png", mimeType: "image/png", buffer: png });
  await expect(page.locator('form[aria-label="Editar cliente"] img')).toBeVisible();
  await page.locator('form[aria-label="Editar cliente"] button[type=submit]').click();
  await expect(page.locator("[data-testid=cliente-detalhe]")).toContainText("Cidade Exemplo / SP");
});

test("Home: painel com dados dos menus e agenda", async ({ page }) => {
  await login(page);
  await expect(page.locator("[data-testid=home-painel]")).toBeVisible();
  await expect(page.locator("[data-testid=agenda-home] li").first()).toBeVisible();
  await page.locator('section[aria-label="Shark por cliente"] button', { hasText: "KMKZY" }).click();
  await expect(page.locator("[data-testid=cliente-detalhe]")).toContainText("KMKZY");
});

test("Modo Lock: bloqueia os menus e desbloqueia com a senha", async ({ page }) => {
  await login(page);
  await page.locator('[role=radio]:has-text("Lock")').click();
  await page.fill("[data-pin]", "4321");
  await page.fill("[data-pin-confirm]", "4321");
  await page.getByRole("button", { name: "Ativar modo Lock" }).click();
  await openMenu(page, "Cofrinho");
  const pin = page.locator("main input[type=password]").first();
  await expect(pin).toBeVisible();
  await pin.fill("0000");
  await pin.press("Enter");
  await expect(page.getByText("Senha incorreta")).toBeVisible();
  await pin.fill("4321");
  await pin.press("Enter");
  await expect(page.locator("main input[type=password]")).toHaveCount(0);
});
