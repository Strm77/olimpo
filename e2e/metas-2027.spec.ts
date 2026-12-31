import { expect, test, type Page } from "@playwright/test";
import { login, trackErrors } from "./helpers";

/** Metas 2027: área editável, ligada ao CRM Stefanini, Cofrinho, Jornada e Tarefas sem copiar dados. */
const ymd = (n = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

async function abrir(page: Page, extra: Record<string, unknown> = {}) {
  await login(page);
  await page.evaluate((e) => {
    localStorage.setItem("olimpo:tarefas", "[]");
    for (const [k, v] of Object.entries(e)) localStorage.setItem(`olimpo:${k}`, JSON.stringify(v));
  }, extra);
  await page.reload();
  await expect(page.locator("header h1")).toBeVisible({ timeout: 15_000 });
  await page.goto(page.url().split("#")[0] + "#/metas");
  await expect(page.getByTestId("metas-2027")).toBeVisible();
}
const tarefas = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("olimpo:tarefas") || "[]"));

test("visão geral mostra as 4 áreas e abre cada uma", async ({ page }) => {
  const errors = trackErrors(page);
  await abrir(page);
  const m = page.getByTestId("metas-2027");
  for (const a of ["Stefanini", "Dinheiro", "Corpo", "Você"]) await expect(m.getByRole("button", { name: new RegExp(a) }).first()).toBeVisible();
  await m.getByRole("tab", { name: "Porquê" }).click();
  await expect(m.getByLabel("Resposta 1", { exact: true })).toHaveValue("Abuso familiar.");
  await m.getByRole("tab", { name: "Stefanini" }).click();
  await expect(m.getByText("sai no kickoff", { exact: true })).toBeVisible();
  // meta oficial editável e separada da pessoal
  await m.getByLabel("Meta oficial (R$)").fill("12000000");
  await expect(m.getByText("R$ 12 mi").first()).toBeVisible();
  await expect(m.getByText("Meta oficial", { exact: true })).toBeVisible();
  await expect(m.getByText("R$ 50 mi").first()).toBeVisible();
  expect(errors).toEqual([]);
});

test("consignado do Cofrinho e treinos da Jornada aparecem sem cópia", async ({ page }) => {
  const errors = trackErrors(page);
  const paid: Record<number, string> = {};
  for (let k = 1; k <= 3; k++) paid[k] = ymd(-30 * k);
  await abrir(page, {
    "cofrinho:dividas": [{ id: 1, name: "Consignado", creditor: "Banco", total: 228624.24, installments: 78, dueDay: 27, start: "2027-03", paid }],
    "jornada:treinos": [{ id: 1, date: "2027-01-04", at: "2027-01-04T07:00:00Z", tipo: "jiujitsu" }],
  });
  const m = page.getByTestId("metas-2027");
  await m.getByRole("tab", { name: "Dinheiro" }).click();
  await expect(m.getByText("3 de 39 parcelas")).toBeVisible();
  await m.getByRole("tab", { name: "Corpo" }).click();
  await expect(m.getByText("Calendário de provas", { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test("ação vira tarefa e concluir na tarefa reflete nas metas", async ({ page }) => {
  const errors = trackErrors(page);
  await abrir(page);
  const m = page.getByTestId("metas-2027");
  await m.getByRole("tab", { name: "Corpo" }).click();
  const linha = m.locator("div.bn-card", { has: page.getByLabel("Texto da ação") }).first();
  const texto = await linha.getByLabel("Texto da ação").inputValue();
  await linha.getByRole("button", { name: "Virar tarefa" }).click();
  await page.waitForTimeout(400);
  let t = await tarefas(page);
  expect(t).toHaveLength(1);
  expect(t[0].text).toBe(texto);
  expect(t[0].group).toBe("pessoal");
  expect(t[0].due).toBe(ymd(7));
  // concluir pela tarefa (fonte) aparece nas metas
  await page.evaluate(() => {
    const l = JSON.parse(localStorage.getItem("olimpo:tarefas") || "[]");
    localStorage.setItem("olimpo:tarefas", JSON.stringify(l.map((x: object) => ({ ...x, done: true }))));
  });
  await page.reload();
  await page.getByTestId("metas-2027").getByRole("tab", { name: "Corpo" }).click();
  await expect(page.getByTestId("metas-2027").getByRole("button", { name: `Reabrir ${texto}` })).toBeVisible();
  // concluir/reabrir pelas metas grava na tarefa
  await page.getByTestId("metas-2027").getByRole("button", { name: `Reabrir ${texto}` }).click();
  await page.waitForTimeout(400);
  t = await tarefas(page);
  expect(t[0].done).toBe(false);
  expect(errors).toEqual([]);
});

test("hábito marca o dia e check-in grava peso", async ({ page }) => {
  const errors = trackErrors(page);
  await abrir(page);
  const m = page.getByTestId("metas-2027");
  await m.getByRole("tab", { name: "Você" }).click();
  const hoje = m.locator(`button[aria-label$=" em ${ymd()}"]`).first();
  await hoje.click();
  await expect(hoje).toHaveAttribute("aria-pressed", "true");
  await m.getByRole("tab", { name: /Check-ins/ }).click();
  await m.getByLabel("Peso (kg)").fill("88.5");
  await m.getByRole("button", { name: "Família: fui menos abusado?" }).count();
  await m.getByRole("button", { name: "Menos" }).click();
  await m.getByRole("button", { name: "Salvar check-in" }).click();
  await expect(m.getByText("88,5 kg")).toBeVisible();
  await m.getByRole("tab", { name: "Visão geral" }).click();
  await expect(m.getByText("88,5 kg").first()).toBeVisible();
  expect(errors).toEqual([]);
});

test("meta oficial usa o Planejamento do CRM quando ele está em 2027", async ({ page }) => {
  const errors = trackErrors(page);
  await abrir(page, {
    "stefanini3:planejamento": { year: 2027, goal: 8000000, monthly: Array(12).fill(8000000 / 12), actions: [] },
    "stefanini3:negocios": [],
  });
  const m = page.getByTestId("metas-2027");
  await m.getByRole("tab", { name: "Stefanini" }).click();
  await expect(m.getByLabel("Meta oficial (R$)")).toHaveValue("8000000");
  await m.getByLabel("Meta oficial (R$)").fill("9000000");
  await page.waitForTimeout(400);
  const plan = await page.evaluate(() => JSON.parse(localStorage.getItem("olimpo:stefanini3:planejamento") || "{}"));
  expect(plan.goal).toBe(9000000);
  expect(errors).toEqual([]);
});

test("personagem RPG: recruta, escolha de classe no nível 5, prévia e resumo na Home", async ({ page }) => {
  const errors = trackErrors(page);
  // 5 treinos = 50 XP da Jornada → nível 2 (recruta)
  const treinos = Array.from({ length: 5 }, (_, i) => ({ id: i + 1, date: ymd(-i), tipo: "academia" }));
  await abrir(page, { "jornada:treinos": treinos });
  const m = page.getByTestId("metas-2027");
  await m.getByRole("tab", { name: /Personagem/ }).click();
  const p = page.getByTestId("personagem");
  await expect(p.getByText("Sem classe")).toBeVisible();
  await expect(p.getByText(/A escolha de classe abre no/)).toBeVisible();
  // prévia não muda o XP real
  await p.getByRole("button", { name: "Prévia" }).click();
  const dlg = page.getByRole("dialog", { name: "Prévia das classes" });
  await dlg.getByRole("button", { name: "Mago" }).click();
  await dlg.getByRole("button", { name: "Nv. 20" }).click();
  await expect(dlg.getByText("Arquimago")).toBeVisible();
  await dlg.getByRole("button", { name: "Fechar" }).click();
  await expect(p.getByText("Sem classe")).toBeVisible();
  // ajuste manual leva ao nível 5 → escolha abre
  await p.getByRole("button", { name: "Configurações do personagem" }).click();
  await page.getByLabel("Ajuste manual de XP").fill("500");
  await page.getByRole("dialog", { name: "Personagem" }).getByRole("button", { name: "Fechar" }).click();
  // chegou no nível 5: a escolha abre sozinha
  await expect(page.getByRole("dialog", { name: "Escolha sua classe" })).toBeVisible();
  await page.getByRole("button", { name: "Classe Samurai" }).click();
  await expect(p.getByText("Samurai", { exact: true }).first()).toBeVisible();
  await expect(p.getByText("Ronin", { exact: true }).first()).toBeVisible();
  const salvo = await page.evaluate(() => JSON.parse(localStorage.getItem("olimpo:rpg:personagem") || "{}"));
  expect(salvo.classeId).toBe("samurai");
  // Home mostra o mesmo personagem
  await page.goto(page.url().split("#")[0] + "#/home");
  await expect(page.getByTestId("personagem-mini").first()).toContainText("Samurai");
  expect(errors).toEqual([]);
});

test("Você: pets com ração e idiomas com nota mensal", async ({ page }) => {
  const errors = trackErrors(page);
  await abrir(page);
  const m = page.getByTestId("metas-2027");
  await m.getByRole("tab", { name: "Você" }).click();
  await expect(m.getByRole("region", { name: "Meta Pets" })).toBeVisible();
  await m.getByLabel("Comprei ração do Lupin (kg)").fill("3");
  await m.getByRole("button", { name: "Registrar" }).click();
  await expect(m.getByTestId("racao")).toContainText("50");
  await m.getByRole("button", { name: "Criar tarefa de compra" }).click();
  expect((await tarefas(page)).some((t: { text: string }) => t.text === "Comprar ração do Lupin")).toBe(true);
  const ing = m.getByTestId("idioma-ingles");
  await expect(ing).toContainText("Baseline");
  await ing.getByLabel("Nota de Inglês neste mês").fill("6.5");
  await expect(ing.getByText(/: 6,5/)).toBeVisible();
  expect(errors).toEqual([]);
});
