import { expect, test, type Page } from "@playwright/test";
import { login, trackErrors } from "./helpers";

/** Menu Atividades (tarefas em blocos): usa as mesmas tarefas do menu Tarefas (chave "tarefas"). */
const ymd = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const ANTIGAS = [
  { id: 1, text: "Antiga sem prazo", done: false, group: "stefanini" },
  { id: 2, text: "Antiga concluída", done: true, group: "stefanini" },
  { id: 3, text: "Pagar condomínio", done: false, group: "pessoal" },
];
const NOVAS = [
  { id: 4, text: "Proposta atrasada", done: false, group: "stefanini", due: ymd(-3), prio: "media" },
  { id: 5, text: "Reunião urgente", done: false, group: "stefanini", due: ymd(1), prio: "alta" },
];

async function abrir(page: Page, tarefas: unknown[]) {
  await login(page);
  await page.evaluate((t) => localStorage.setItem("olimpo:tarefas", JSON.stringify(t)), tarefas);
  await page.reload();
  await expect(page.locator("header h1")).toBeVisible({ timeout: 15_000 });
  const rail = page.locator('aside button[aria-label="Atividades"]');
  if (await rail.isVisible()) await rail.click();
  else await page.locator("nav button:visible", { hasText: "Atividades" }).first().click();
  await expect(page.getByTestId("atividades-blocos")).toBeVisible();
}
const salvas = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("olimpo:tarefas") || "[]"));
const board = (page: Page) => page.getByTestId("atividades-blocos");
const bloco = (page: Page, nome: string) => board(page).locator("article", { hasText: nome });

test("tarefas antigas aparecem sem ser regravadas e o menu Tarefas continua igual", async ({ page }) => {
  const errors = trackErrors(page);
  await abrir(page, ANTIGAS);
  await expect(bloco(page, "Antiga sem prazo")).toContainText("Definir prazo");
  await expect(bloco(page, "Antiga sem prazo")).toContainText("sem prazo definido");
  await expect(board(page).getByRole("button", { name: /Concluídas \(1\)/ })).toBeVisible();
  await page.waitForTimeout(800);
  expect(await salvas(page)).toEqual(ANTIGAS);
  await page.locator('aside button[aria-label="Tarefas"]').click();
  await expect(page.locator("[data-group=stefanini]")).toContainText("Antiga sem prazo");
  expect(errors).toEqual([]);
});

for (const [w, h] of [[1440, 900], [820, 1180], [390, 844]] as const) {
  test(`fluxo completo em ${w}px`, async ({ page }) => {
    const errors = trackErrors(page);
    await page.setViewportSize({ width: w, height: h });
    await abrir(page, [...ANTIGAS, ...NOVAS]);
    const b = board(page);

    // criar sem prazo bloqueia
    await b.getByRole("button", { name: "Nova tarefa" }).click();
    const form = b.locator('form[aria-label="Nova tarefa"]');
    await form.getByLabel("Título").fill("Enviar relatório");
    await form.getByRole("button", { name: "Criar tarefa" }).click();
    await expect(form.getByRole("alert")).toHaveText("Escolha um prazo — pode ser uma data distante, como 'Sem pressa'.");
    // com prazo cria, na área escolhida
    await form.getByRole("group", { name: "Área" }).getByRole("button", { name: "Shark" }).click();
    await form.getByRole("button", { name: "Amanhã" }).click();
    await form.getByRole("button", { name: "Criar tarefa" }).click();
    await expect(b.getByRole("status")).toContainText("Criada em Shark: vence amanhã");
    await expect(b.getByRole("button", { name: /^Shark/ })).toHaveAttribute("aria-pressed", "true");
    const criada = (await salvas(page)).find((t: { text: string }) => t.text === "Enviar relatório");
    expect(criada).toMatchObject({ group: "shark", due: ymd(1), prio: "media", done: false });
    expect(criada.createdAt).toBeTruthy();

    // trocar de área
    await b.getByRole("button", { name: /^Stefanini/ }).click();
    await expect(bloco(page, "Reunião urgente")).toBeVisible();

    // concluir e desfazer
    await bloco(page, "Reunião urgente").getByRole("button", { name: "Concluir Reunião urgente" }).click();
    await expect(b.getByRole("status")).toContainText("Concluída: Reunião urgente");
    await expect(bloco(page, "Reunião urgente")).toHaveCount(0);
    expect((await salvas(page)).find((t: { id: number }) => t.id === 5)).toMatchObject({ done: true });
    await b.getByRole("button", { name: "Desfazer" }).click();
    await expect(bloco(page, "Reunião urgente")).toBeVisible();
    const volta = (await salvas(page)).find((t: { id: number }) => t.id === 5);
    expect(volta.done).toBe(false);
    expect(volta.doneAt).toBeUndefined();

    // adiar a atrasada: conta a partir de hoje
    await bloco(page, "Proposta atrasada").getByRole("button", { name: "Adiar Proposta atrasada" }).click();
    await b.getByRole("menuitem", { name: "+1 dia" }).click();
    await expect(b.getByRole("status")).toContainText("Adiada: vence");
    expect((await salvas(page)).find((t: { id: number }) => t.id === 4).due).toBe(ymd(1));

    // editar: a tarefa antiga ganha prazo só quando eu salvo
    await bloco(page, "Antiga sem prazo").getByRole("button", { name: "Editar Antiga sem prazo" }).click();
    const ed = b.locator('form[aria-label="Editar tarefa"]');
    await expect(ed.getByLabel("Título")).toBeFocused();
    await ed.getByLabel("Título").fill("Antiga com prazo");
    await ed.getByRole("button", { name: "Salvar" }).click();
    await expect(ed.getByRole("alert")).toContainText("Escolha um prazo");
    await ed.getByRole("button", { name: "Próx. semana" }).click();
    await ed.getByRole("button", { name: "Salvar" }).click();
    await expect(bloco(page, "Antiga com prazo")).toContainText("em 1 semana");
    expect((await salvas(page)).find((t: { id: number }) => t.id === 1)).toMatchObject({ text: "Antiga com prazo", due: ymd(7), group: "stefanini" });

    // ordenação
    await b.getByLabel("Ordenar").selectOption("prioridade");
    await expect(b.locator("article").first()).toContainText("Reunião urgente");

    // restaurar pela gaveta
    await b.getByRole("button", { name: /Concluídas \(1\)/ }).click();
    await b.getByRole("button", { name: "Restaurar Antiga concluída" }).click();
    await expect(bloco(page, "Antiga concluída")).toBeVisible();

    // concluir de novo e restaurar pela aba FEITAS
    await bloco(page, "Antiga concluída").getByRole("button", { name: "Concluir Antiga concluída" }).click();
    await expect(bloco(page, "Antiga concluída")).toHaveCount(0);
    await b.getByRole("tab", { name: /FEITAS/ }).click();
    await b.getByRole("button", { name: "Restaurar Antiga concluída" }).click();
    await b.getByRole("tab", { name: /ATIVAS/ }).click();
    await expect(bloco(page, "Antiga concluída")).toBeVisible();

    // apagar com confirmação dentro do bloco
    await bloco(page, "Proposta atrasada").getByRole("button", { name: "Editar Proposta atrasada" }).click();
    await b.getByRole("button", { name: "Apagar tarefa" }).click();
    await b.getByRole("button", { name: "Sim, apagar" }).click();
    await expect(bloco(page, "Proposta atrasada")).toHaveCount(0);
    expect((await salvas(page)).some((t: { id: number }) => t.id === 4)).toBe(false);

    // nenhuma rolagem lateral
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
    expect(errors).toEqual([]);
  });
}
