import { test, expect, type Page } from "@playwright/test";
import { login, openMenu, trackErrors } from "./helpers";

/** dados fictícios */
const CLIENTE = "Cliente Exemplo";
const ATIVIDADE = "Enviar proposta revisada";

const hoje = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

async function criarCliente(page: Page) {
  await openMenu(page, "Stefanini");
  await page.getByRole("tab", { name: /Clientes/ }).click();
  await page.getByRole("button", { name: "Novo cliente" }).click();
  const form = page.locator('form[aria-label="Novo cliente"]');
  await form.locator('input[placeholder="Ex.: Correios"]').fill(CLIENTE);
  await form.locator("button[type=submit]").click();
  await expect(page.getByTestId("cliente-detalhe")).toBeVisible();
}

test("atividade criada na aba aparece no cliente, no Início, no painel e na Home", async ({ page }) => {
  const errors = trackErrors(page);
  await login(page);
  await criarCliente(page);

  // aba Atividades
  await page.getByRole("tab", { name: /Atividades/ }).click();
  const board = page.getByTestId("atividades");
  await board.getByRole("button", { name: "Nova atividade" }).click();
  await page.fill("#atv-titulo", ATIVIDADE);
  await page.selectOption("#atv-cliente", { label: CLIENTE });
  await page.fill("#atv-prazo", hoje());
  await page.selectOption("#atv-prioridade", "alta");
  await page.getByRole("button", { name: "Adicionar" }).click();
  await expect(board.locator(`[data-activity="${ATIVIDADE}"]`)).toBeVisible();
  await expect(board.locator('[data-group="hoje"]')).toContainText(ATIVIDADE);
  await expect(page.getByRole("tab", { name: /Atividades/ })).toContainText("1");

  // mesma atividade na página do cliente
  await board.getByRole("button", { name: `Abrir cliente ${CLIENTE}` }).click();
  const doCliente = page.getByTestId("atividades-cliente");
  await expect(doCliente.locator(`[data-activity="${ATIVIDADE}"]`)).toBeVisible();

  // no Início da Stefanini
  await page.getByRole("tab", { name: /Início/ }).click();
  await expect(page.getByTestId("inicio-atividades")).toContainText(ATIVIDADE);

  // no painel lateral (desktop)
  const panelItem = page.locator(`[data-panel-activity="${ATIVIDADE}"]`);
  if (await page.getByRole("button", { name: /^Atividades/ }).first().isVisible()) {
    await page.getByRole("button", { name: /^Atividades/ }).first().click();
    await expect(panelItem).toBeVisible();
  }

  // na agenda da Home
  await openMenu(page, "Home");
  await expect(page.locator("main").getByText(ATIVIDADE).first()).toBeVisible();
  expect(errors).toEqual([]);
});

test("concluir registra no Histórico do cliente, reabrir tira, e tudo continua após atualizar", async ({ page }) => {
  const errors = trackErrors(page);
  await login(page);
  await criarCliente(page);

  // cria pela página do cliente: o cliente já vem preenchido
  const doCliente = page.getByTestId("atividades-cliente");
  await doCliente.getByRole("button", { name: "Nova atividade" }).click();
  await page.fill("#atv-titulo", ATIVIDADE);
  await expect(page.locator("#atv-cliente")).toHaveValue(/\d+/);
  await page.getByRole("button", { name: "Adicionar" }).click();
  await expect(doCliente.locator(`[data-activity="${ATIVIDADE}"]`)).toBeVisible();

  // concluir → entra no Histórico
  const timeline = page.getByTestId("timeline");
  await doCliente.getByRole("button", { name: `Concluir ${ATIVIDADE}` }).click();
  await expect(timeline).toContainText(`Atividade concluída: ${ATIVIDADE}`);

  // na aba Atividades ela aparece como feita
  await doCliente.getByRole("button", { name: "Ver na aba Atividades" }).click();
  const board = page.getByTestId("atividades");
  await board.getByRole("button", { name: "Feita", exact: true }).click();
  await expect(board.locator(`[data-activity="${ATIVIDADE}"]`)).toBeVisible();

  // reabrir pela aba → sai do Histórico
  await board.getByRole("button", { name: `Reabrir ${ATIVIDADE}` }).click();
  await board.getByRole("button", { name: "Em aberto" }).click();
  await expect(board.locator(`[data-activity="${ATIVIDADE}"]`)).toBeVisible();
  await board.getByRole("button", { name: `Abrir cliente ${CLIENTE}` }).click();
  await expect(page.getByTestId("timeline")).not.toContainText("Atividade concluída");

  // muda o status pelo seletor e confere depois de atualizar a página
  await page.getByTestId("atividades-cliente").getByLabel(`Status de ${ATIVIDADE}`).selectOption("aguardando");
  await page.reload();
  await expect(page.locator("header h1")).toBeVisible({ timeout: 30_000 });
  await openMenu(page, "Stefanini");
  await page.getByRole("tab", { name: /Atividades/ }).click();
  await expect(page.getByTestId("atividades").getByLabel(`Status de ${ATIVIDADE}`)).toHaveValue("aguardando");
  expect(errors).toEqual([]);
});
