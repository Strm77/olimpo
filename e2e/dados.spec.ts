import { expect, test } from "@playwright/test";
import { login, openMenu, trackErrors } from "./helpers";

/** o app começa limpo (sem dados de exemplo) e grava no navegador o que for cadastrado */
test("começa vazio: sem dados de exemplo, só os 3 clientes do Shark", async ({ page }) => {
  await login(page);
  await openMenu(page, "Tarefas");
  await expect(page.getByText("Marcar consulta no dentista")).toHaveCount(0);
  await openMenu(page, "Cofrinho");
  await expect(page.getByText("Sem dados ainda.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Apagar tudo" })).toHaveCount(0);
  await openMenu(page, "Stefanini");
  await expect(page.getByText("Correios")).toHaveCount(0);
  await openMenu(page, "Shark");
  await page.locator("main [role=tab]", { hasText: "Clientes" }).click();
  for (const c of ["KMKZY", "Senta o Pé", "NKR"]) await expect(page.getByRole("button", { name: `Abrir ${c}` })).toBeVisible();
});

test("o que é cadastrado continua lá depois de atualizar a página", async ({ page }) => {
  const errors = trackErrors(page);
  await login(page);
  // tarefa
  await openMenu(page, "Tarefas");
  await page.locator('input[placeholder="Nova tarefa..."]').first().fill("Tarefa gravada");
  await page.locator('input[placeholder="Nova tarefa..."]').first().press("Enter");
  // receita no Cofrinho
  await openMenu(page, "Cofrinho");
  await page.fill('input[aria-label="Descrição da receita"]', "Receita gravada");
  await page.fill('input[aria-label="Valor da receita"]', "250,00");
  await page.getByRole("button", { name: "Adicionar receita" }).click();
  // arte e pagamento no Shark
  await openMenu(page, "Shark");
  await page.locator('[aria-label="Seções do Shark"] [role=tab]', { hasText: "Quadro" }).click();
  await page.getByRole("button", { name: "Nova arte" }).click();
  await page.locator('form[aria-label="Nova arte"] button[type=submit]').click();
  await expect(page.locator("article[data-art]")).toHaveCount(1);

  await page.reload();
  await expect(page.locator("header h1")).toBeVisible({ timeout: 30_000 });
  await openMenu(page, "Tarefas");
  await expect(page.getByText("Tarefa gravada").first()).toBeVisible();
  await openMenu(page, "Cofrinho");
  await expect(page.getByText("Receita gravada").first()).toBeVisible();
  await openMenu(page, "Shark");
  await page.locator('[aria-label="Seções do Shark"] [role=tab]', { hasText: "Quadro" }).click();
  await expect(page.locator("article[data-art]")).toHaveCount(1);
  expect(errors).toEqual([]);
});

test("Apagar tudo do Cofrinho pede confirmação e limpa", async ({ page }) => {
  await login(page);
  await openMenu(page, "Cofrinho");
  await page.fill('input[aria-label="Descrição da receita"]', "Receita temporária");
  await page.fill('input[aria-label="Valor da receita"]', "10,00");
  await page.getByRole("button", { name: "Adicionar receita" }).click();
  page.once("dialog", (d) => d.dismiss());
  await page.getByRole("button", { name: "Apagar tudo" }).click();
  await expect(page.getByText("Receita temporária").first()).toBeVisible(); // cancelou: nada muda
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Apagar tudo" }).click();
  await expect(page.getByText("Receita temporária")).toHaveCount(0);
  await page.reload();
  await expect(page.locator("header h1")).toBeVisible({ timeout: 30_000 });
  await openMenu(page, "Cofrinho");
  await expect(page.getByText("Receita temporária")).toHaveCount(0);
});
