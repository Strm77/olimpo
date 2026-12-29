import { expect, test, type Page } from "@playwright/test";
import { login, trackErrors } from "./helpers";

/** Tarefas conectadas: artes do Shark (área Shark) e contas do Cofrinho (área Pessoal) aparecem nas Tarefas
 *  lendo e gravando no próprio registro, sem criar tarefa cópia. */
const ymd = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const ARTES = [
  { id: 101, clientId: 1, no: 7, title: "Post de lançamento", status: "criacao", createdAt: ymd(-5), deadline: ymd(2) },
  { id: 102, clientId: 1, no: 8, title: "Carrossel natal", status: "cliente", createdAt: ymd(-4) },
  { id: 103, clientId: 1, no: 6, title: "Arte antiga entregue", status: "entregue", createdAt: ymd(-90), doneAt: ymd(-80) },
];
const CLIENTES = [{ id: 1, name: "Padaria Sol", color: "#4be38d", control: { kind: "livre" }, notes: "" }];
const CONTAS = [
  { id: 201, name: "Conta de luz", type: "energia", due: ymd(-2), amount: 300 },
  { id: 202, name: "Netflix", type: "outros", due: ymd(1), amount: 55.9, subId: 9 },
];

async function abrir(page: Page) {
  await login(page);
  await page.evaluate(
    ({ a, c, b }) => {
      localStorage.setItem("olimpo:shark:artes", JSON.stringify(a));
      localStorage.setItem("olimpo:shark:clientes", JSON.stringify(c));
      localStorage.setItem("olimpo:cofrinho:contas", JSON.stringify(b));
      localStorage.setItem("olimpo:tarefas", "[]");
    },
    { a: ARTES, c: CLIENTES, b: CONTAS }
  );
  await page.reload();
  await expect(page.locator("header h1")).toBeVisible({ timeout: 15_000 });
}
const irTarefas = async (page: Page) => {
  await page.goto(page.url().split("#")[0] + "#/tarefas");
  await expect(page.getByTestId("atividades-blocos")).toBeVisible();
};
const artes = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("olimpo:shark:artes") || "[]"));
const contas = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("olimpo:cofrinho:contas") || "[]"));
const tarefas = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("olimpo:tarefas") || "[]"));

test("artes do Quadro aparecem em Tarefas > Shark e entregar reflete nos dois lados", async ({ page }) => {
  const errors = trackErrors(page);
  await abrir(page);
  await irTarefas(page);
  const b = page.getByTestId("atividades-blocos");
  await b.getByRole("button", { name: /^Shark/ }).click();
  await expect(b.getByRole("button", { name: /^Shark/ })).toContainText("2"); // contador: 2 artes não entregues
  await expect(b.locator("article", { hasText: "Post de lançamento" })).toContainText("Arte 7");
  await expect(b.locator("article", { hasText: "Carrossel natal" })).toBeVisible();
  await expect(b.locator("article", { hasText: "Arte antiga entregue" })).toHaveCount(0);

  // concluir em Tarefas = entregar no Shark (com registro de entrega)
  await b.getByRole("button", { name: "Concluir Post de lançamento" }).click();
  await page.waitForTimeout(500);
  let a = (await artes(page)).find((x: { id: number }) => x.id === 101);
  expect(a.status).toBe("entregue");
  expect(a.delivery?.at).toBe(ymd(0));
  expect(await tarefas(page)).toEqual([]); // nenhuma tarefa cópia
  await expect(b.getByRole("button", { name: /^Shark/ })).toContainText("1");

  // desfazer volta a arte para a etapa anterior
  await b.getByRole("button", { name: "Desfazer" }).click();
  await page.waitForTimeout(500);
  a = (await artes(page)).find((x: { id: number }) => x.id === 101);
  expect(a.status).toBe("criacao");
  expect(a.delivery).toBeUndefined();

  // entregar no Shark = concluída em Tarefas (sem recarregar)
  await page.evaluate(() => {
    const l = JSON.parse(localStorage.getItem("olimpo:shark:artes") || "[]");
    localStorage.setItem("olimpo:shark:artes", JSON.stringify(l.map((x: { id: number }) => (x.id === 102 ? { ...x, status: "entregue", doneAt: new Date().toISOString().slice(0, 10) } : x))));
  });
  await page.reload();
  await irTarefas(page);
  await b.getByRole("button", { name: /^Shark/ }).click();
  await expect(b.getByRole("button", { name: /^Shark/ })).toContainText("1");
  await expect(b.locator("article", { hasText: "Carrossel natal" })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("contas do Cofrinho aparecem em Tarefas > Pessoal e pagar reflete nos dois lados", async ({ page }) => {
  const errors = trackErrors(page);
  await abrir(page);
  await irTarefas(page);
  const b = page.getByTestId("atividades-blocos");
  await b.getByRole("button", { name: /^Pessoal/ }).click();
  await expect(b.locator("article", { hasText: "Pagar Conta de luz" })).toContainText("Cofrinho");
  await expect(b.locator("article", { hasText: "Netflix" })).toHaveCount(0); // assinatura fica fora
  await b.getByRole("button", { name: "Concluir Pagar Conta de luz" }).click();
  await page.waitForTimeout(500);
  expect((await contas(page)).find((x: { id: number }) => x.id === 201).paidAt).toBe(ymd(0));
  expect(await tarefas(page)).toEqual([]);
  // desfazer = desfaz o pagamento
  await b.getByRole("button", { name: "Desfazer" }).click();
  await page.waitForTimeout(500);
  expect((await contas(page)).find((x: { id: number }) => x.id === 201).paidAt).toBeUndefined();
  expect(errors).toEqual([]);
});
