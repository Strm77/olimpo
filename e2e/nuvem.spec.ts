import { expect, test, type Browser } from "@playwright/test";
import { APP_URL, openMenu, trackErrors } from "./helpers";
import { FakeSupabase } from "./fake-supabase";

/** login com e-mail no servidor (Supabase simulado) */
const EMAIL = "pessoa@exemplo.com";
const SENHA = "senha-forte-1";

async function computador(browser: Browser, server: FakeSupabase) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await server.install(context);
  const page = await context.newPage();
  await page.goto(APP_URL);
  return { context, page };
}
async function entrar(page: import("@playwright/test").Page, email = EMAIL, senha = SENHA) {
  await page.fill("#email", email);
  await page.fill("#password", senha);
  await page.click("button[type=submit]");
}

test("mesmo login e mesmos dados em dois computadores", async ({ browser }) => {
  const server = new FakeSupabase();
  server.addUser(EMAIL, SENHA, "Pessoa Exemplo");

  // computador 1: entra e cadastra uma tarefa
  const pc1 = await computador(browser, server);
  const errors = trackErrors(pc1.page);
  await entrar(pc1.page);
  await expect(pc1.page.locator("header h1")).toHaveText("Home", { timeout: 15_000 });
  await openMenu(pc1.page, "Tarefas");
  await pc1.page.locator('input[placeholder="Nova tarefa..."]').first().fill("Tarefa da nuvem");
  await pc1.page.locator('input[placeholder="Nova tarefa..."]').first().press("Enter");
  const tarefas = () => JSON.stringify([...server.data.values()].map((m) => m.get("tarefas")));
  await expect.poll(tarefas, { timeout: 5000 }).toContain("Tarefa da nuvem");

  // continua logado ao atualizar
  await pc1.page.reload();
  await expect(pc1.page.locator("header h1")).toBeVisible({ timeout: 15_000 });
  expect(errors).toEqual([]);

  // computador 2 (outro navegador, nada gravado): entra e vê a mesma tarefa
  const pc2 = await computador(browser, server);
  await entrar(pc2.page);
  await expect(pc2.page.locator("header h1")).toHaveText("Home", { timeout: 15_000 });
  await openMenu(pc2.page, "Tarefas");
  await expect(pc2.page.getByText("Tarefa da nuvem").first()).toBeVisible();
  await expect(pc2.page.getByText("Pessoa").first()).toBeVisible();
  await pc1.context.close();
  await pc2.context.close();
});

test("senha errada no servidor mostra erro", async ({ browser }) => {
  const server = new FakeSupabase();
  server.addUser(EMAIL, SENHA);
  const { page, context } = await computador(browser, server);
  await entrar(page, EMAIL, "errada");
  await expect(page.getByRole("status")).toHaveText("Usuário ou senha incorretos.");
  await context.close();
});

test("sair encerra a sessão do servidor", async ({ browser }) => {
  const server = new FakeSupabase();
  server.addUser(EMAIL, SENHA);
  const { page, context } = await computador(browser, server);
  await entrar(page);
  await expect(page.locator("header h1")).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: "Sair" }).click();
  await expect(page.locator("#email")).toBeVisible();
  await page.reload();
  await expect(page.locator("#email")).toBeVisible({ timeout: 15_000 });
  await context.close();
});

test("criar perfil entra direto (ou pede confirmação por e-mail)", async ({ browser }) => {
  for (const confirm of [false, true]) {
    const server = new FakeSupabase();
    server.confirmEmail = confirm;
    const { page, context } = await computador(browser, server);
    await page.getByRole("button", { name: "criar perfil" }).click();
    await page.fill("#name", "Pessoa Nova");
    await page.fill("#email", "nova@exemplo.com");
    await page.fill("#password", "senha123");
    await page.fill("#confirm", "senha123");
    await page.click("button[type=submit]");
    if (confirm) await expect(page.getByRole("status")).toContainText("Confirme pelo link");
    else await expect(page.locator("header h1")).toHaveText("Home", { timeout: 15_000 });
    await context.close();
  }
});

test("sem internet: avisa em vez de dizer que a senha está errada", async ({ browser }) => {
  const server = new FakeSupabase();
  server.addUser(EMAIL, SENHA);
  server.offline = true;
  const { page, context } = await computador(browser, server);
  await entrar(page);
  await expect(page.getByRole("status")).toContainText("Não consegui falar com o servidor");
  await context.close();
});

test("trocar a senha em Meu perfil vale no servidor", async ({ browser }) => {
  const server = new FakeSupabase();
  const u = server.addUser(EMAIL, SENHA);
  const { page, context } = await computador(browser, server);
  await entrar(page);
  await expect(page.locator("header h1")).toBeVisible({ timeout: 15_000 });
  await page.locator('header button[aria-label="Abrir meu perfil"]').click();
  await page.fill("#senha-atual", SENHA);
  await page.fill("#senha-nova", "outra-senha-9");
  await page.fill("#senha-conf", "outra-senha-9");
  await page.getByRole("button", { name: /alterar senha/i }).click();
  await expect(page.getByText("Senha de acesso alterada.")).toBeVisible();
  expect(u.password).toBe("outra-senha-9");
  await context.close();
});

test("atualizar a página logo depois de mudar algo não perde a mudança", async ({ browser }) => {
  const server = new FakeSupabase();
  server.addUser(EMAIL, SENHA);
  const { page, context } = await computador(browser, server);
  await entrar(page);
  await expect(page.locator("header h1")).toBeVisible({ timeout: 15_000 });
  await openMenu(page, "Tarefas");
  await page.locator('input[placeholder="Nova tarefa..."]').first().fill("Antes do F5");
  await page.locator('input[placeholder="Nova tarefa..."]').first().press("Enter");
  await page.reload(); // sem esperar o envio normal
  await expect(page.locator("header h1")).toBeVisible({ timeout: 15_000 });
  await openMenu(page, "Tarefas");
  await expect(page.getByText("Antes do F5").first()).toBeVisible();
  await context.close();
});
