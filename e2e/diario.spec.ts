import { expect, test, type Page } from "@playwright/test";
import { login, openMenu } from "./helpers";

/** Diário de bordo (conta de teste: tudo neste navegador, criptografado) e Máquina do Tempo no modo local. */

const SENHA = "segredo123";

async function criarDiario(page: Page) {
  await openMenu(page, "Diário");
  await page.getByLabel("Senha do diário", { exact: true }).fill(SENHA);
  await page.getByLabel("Repita a senha do diário").fill(SENHA);
  await page.getByRole("button", { name: "Criar diário protegido" }).click();
  await expect(page.getByTestId("diario")).toBeVisible({ timeout: 15_000 });
}

test("o diário guarda só texto criptografado e pede a senha para abrir", async ({ page }) => {
  await login(page);
  await criarDiario(page);
  await page.getByLabel("Título").fill("Dia de vitórias");
  await page.getByLabel("Texto do diário").fill("Hoje fechei um projeto novo e caminhei na praia.");
  await page.getByRole("button", { name: "Guardar no diário" }).click();
  await expect(page.getByText("Hoje fechei um projeto novo")).toBeVisible();

  const guardado = await page.evaluate(() => localStorage.getItem("olimpo:diario:entradas") ?? "");
  expect(guardado).toContain('"ct"');
  expect(guardado).not.toContain("praia");
  expect(guardado).not.toContain("vitórias");

  await page.getByRole("button", { name: "Trancar" }).click();
  await expect(page.getByText("Hoje fechei um projeto novo")).toBeHidden();
  await page.getByLabel("Senha do diário", { exact: true }).fill("errada");
  await page.getByRole("button", { name: "Abrir diário" }).click();
  await expect(page.getByRole("alert")).toHaveText("Senha incorreta.", { timeout: 15_000 });
  await page.getByLabel("Senha do diário", { exact: true }).fill(SENHA);
  await page.getByRole("button", { name: "Abrir diário" }).click();
  await page.getByRole("tab", { name: /Linha do tempo/ }).click();
  await expect(page.getByText("Hoje fechei um projeto novo")).toBeVisible({ timeout: 15_000 });
});

test("sair do menu tranca o diário", async ({ page }) => {
  await login(page);
  await criarDiario(page);
  await openMenu(page, "Home");
  await openMenu(page, "Diário");
  await expect(page.getByRole("button", { name: "Abrir diário" })).toBeVisible();
});

test("carta da Máquina do Tempo fica lacrada até a data e depois abre", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-07T10:00:00") });
  await login(page);
  await criarDiario(page);
  await page.getByRole("tab", { name: /Máquina do Tempo/ }).click();
  await page.getByLabel("Texto da carta").fill("Querido eu do futuro, você conseguiu.");
  await page.getByRole("button", { name: "1 mês" }).click();
  await page.getByRole("button", { name: "Lacrar e enviar ao futuro" }).click();
  await page.getByRole("button", { name: "Sim, lacrar carta" }).click();
  await expect(page.getByTestId("carta-lacrada")).toHaveCount(1);
  await expect(page.getByText("você conseguiu")).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem("olimpo:diario:cartas") ?? "")).not.toContain("conseguiu");

  // dois meses depois
  await page.clock.setFixedTime(new Date("2027-02-08T10:00:00"));
  await page.reload();
  await openMenu(page, "Diário");
  await page.getByLabel("Senha do diário", { exact: true }).fill(SENHA);
  await page.getByRole("button", { name: "Abrir diário" }).click();
  await page.getByRole("tab", { name: /Máquina do Tempo/ }).click();
  await page.getByRole("button", { name: "Abrir a carta" }).click();
  await expect(page.getByText("Querido eu do futuro, você conseguiu.")).toBeVisible();
});
