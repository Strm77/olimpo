import { expect, test, type Page } from "@playwright/test";
import { login, openMenu, trackErrors } from "./helpers";

/**
 * Clica em TODOS os botões, links, checkboxes e selects de cada tela,
 * um por um, e confere que nenhum gera erro de JavaScript.
 * Confirmações (window.confirm) são canceladas, então nada é apagado de vez.
 */
const SCREENS: [string, string?][] = [
  ["Home"],
  ["Cofrinho", "Painel"], ["Cofrinho", "Faturas"], ["Cofrinho", "Assinaturas"],
  ["Shark", "Painel"], ["Shark", "Quadro"], ["Shark", "Clientes"], ["Shark", "Controle"], ["Shark", "Tarefas"],
  ["Stefanini", "Início"], ["Stefanini", "Clientes"], ["Stefanini", "Projetos"], ["Stefanini", "Contatos"],
  ["Stefanini", "Oportunidades"], ["Stefanini", "Planejamento"], ["Stefanini", "Fechamento"],
  ["Tarefas"],
];
const CONTROLS = "main button:visible, main a[href]:visible, main summary:visible, main input[type=checkbox]:visible, main select:visible";

async function open(page: Page, menu: string, tab?: string) {
  await openMenu(page, menu);
  if (tab) await page.locator("main [role=tab]", { hasText: tab }).first().click();
}

for (const [menu, tab] of SCREENS) {
  test(`todos os controles de ${menu}${tab ? ` › ${tab}` : ""} funcionam sem erro`, async ({ page, context }) => {
    test.setTimeout(process.env.CI ? 480_000 : 180_000); // a Home tem muitos controles e o 3D é lento sem GPU
    const errors = trackErrors(page);
    page.on("dialog", (d) => d.dismiss());
    context.on("page", (p) => p.close()); // links que abrem o Claude em outra aba
    await login(page);
    await open(page, menu, tab);

    const done = new Set<string>();
    let clicked = 0;
    for (let guard = 0; guard < 150; guard++) {
      const names = await page.locator(CONTROLS).evaluateAll((els) =>
        els.map((el) => `${(el.getAttribute("aria-label") || (el as HTMLElement).innerText || el.getAttribute("title") || "").trim().replace(/\s+/g, " ").slice(0, 60)}#${el.tagName}`)
      );
      const keyAt = (i: number) => `${names[i]}@${names.slice(0, i).filter((n) => n === names[i]).length}`;
      const idx = names.findIndex((_, i) => !done.has(keyAt(i)));
      if (idx < 0) break;
      done.add(keyAt(idx));
      if (/^(Sair|Encerrar sessão)/.test(names[idx])) continue;
      const el = page.locator(CONTROLS).nth(idx);
      if (await el.isDisabled().catch(() => true)) continue;
      try {
        if (names[idx].endsWith("#SELECT")) {
          const values = await el.locator("option").evaluateAll((o) => o.map((x) => (x as HTMLOptionElement).value));
          if (values.length > 1) await el.selectOption(values[values.length - 1]);
        } else await el.click({ timeout: process.env.CI ? 6000 : 1500 });
      } catch {
        continue; // ficou coberto ou saiu da tela: segue
      }
      clicked++;
      // busca (Ctrl+K) e notificações abrem por cima da tela: fecha antes do próximo clique, como a pessoa faria
      if (await page.getByRole("dialog", { name: /^(Busca global|Notificações)$/ }).isVisible().catch(() => false)) await page.keyboard.press("Escape");
      // se o clique trocou de menu ou de aba, volta para a tela testada
      const title = await page.locator("header h1").first().innerText().catch(() => "");
      const selected = tab ? await page.locator("main [role=tab][aria-selected=true]").first().innerText().catch(() => "") : "";
      if (!title.includes(menu) || (tab && !selected.includes(tab))) {
        // fichas (painéis laterais) cobrem a tela: fecha com Esc antes de voltar
        for (let k = 0; k < 3 && (await page.locator('[role=dialog][aria-modal=true]').first().isVisible().catch(() => false)); k++) await page.keyboard.press("Escape");
        await open(page, menu, tab);
      }
    }
    expect(clicked).toBeGreaterThan(2);
    expect(errors).toEqual([]);
  });
}
