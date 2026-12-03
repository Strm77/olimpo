import { expect, test } from "@playwright/test";
import { login, openMenu, trackErrors } from "./helpers";

/** simula o Claude do claude.ai (capacidade "sample") para testar o fluxo inteiro */
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const fake = async (input: unknown, opts: { onText?: (u: { text: string; delta: string }) => void }) => {
      (window as unknown as { __lastInput: unknown }).__lastInput = input;
      const text = "## Go/No-Go\n\n| Item | Status |\n|---|---|\n| Prazo | 🟡 |\n\n<script>alert(1)</script>\n\n[x](javascript:alert(1)) [PNCP](https://pncp.gov.br)";
      opts.onText?.({ text, delta: text });
      return { text, truncated: false };
    };
    (window as unknown as { claude: unknown }).claude = { use: async (n: string) => (n === "sample" ? fake : null) };
  });
});

test("Orbital: lê PDF, manda ao Claude com as regras e mostra a resposta com segurança", async ({ page, browser }) => {
  const errors = trackErrors(page);
  // PDF de 2 páginas gerado na hora
  const g = await browser.newPage();
  await g.setContent('<h1>Edital Exemplo</h1><p>8.3 Sessão em 18/12/2026.</p><div style="page-break-before:always"></div><p>6.2 Prazo: 15 dias.</p>');
  const pdf = await g.pdf();
  await g.close();

  await login(page);
  await openMenu(page, "Orbital");
  await expect(page.locator("[data-testid=orbital-status]")).toHaveText(/Ligado ao Claude/);
  await page.locator("main [role=tab]", { hasText: "Analisar edital" }).click();
  await page.setInputFiles('input[aria-label="Arquivos do edital"]', { name: "edital.pdf", mimeType: "application/pdf", buffer: pdf });
  await expect(page.locator("[data-testid=orbital-docs] li")).toContainText("2 pág.");
  await page.getByRole("button", { name: "Analisar com o Orbital" }).click();

  const msgs = page.locator("[data-testid=orbital-msgs]");
  await expect(msgs.locator("table")).toBeVisible();
  const html = await msgs.innerHTML();
  expect(html).not.toContain("<script");
  expect(html).not.toMatch(/href="\s*javascript:/i);
  expect(html).toContain('href="https://pncp.gov.br"');

  const sent = JSON.stringify(await page.evaluate(() => (window as unknown as { __lastInput: unknown }).__lastInput));
  expect(sent).toContain("O.R.B.I.T.A.L");
  expect(sent).toContain("[edital.pdf, p. 2]");
  expect(errors).toEqual([]);
});

test("Orbital: busca no PNCP monta o pedido e o link para o Claude", async ({ page }) => {
  await login(page);
  await openMenu(page, "Orbital");
  await page.locator("main [role=tab]", { hasText: "Buscar no PNCP" }).click();
  await page.fill("#pncp-palavra", "observabilidade");
  await page.keyboard.press("Enter");
  await expect(page.locator("[data-testid=pncp-prompt]")).toContainText('"observabilidade"');
  const href = await page.locator("[data-testid=pncp-abrir]").getAttribute("href");
  expect(href).toMatch(/^https:\/\/claude\.ai\/new\?q=/);
  expect(decodeURIComponent(href!)).toContain("Use a skill orbital.");
});

test("Orbital sem Claude (fora do claude.ai) avisa e não quebra", async ({ page }) => {
  await page.addInitScript(() => {
    (window as unknown as { claude: unknown }).claude = { use: async () => null };
  });
  await login(page);
  await openMenu(page, "Orbital");
  await expect(page.locator("[data-testid=orbital-status]")).toHaveText(/indisponível/);
});
