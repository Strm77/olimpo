# Arquitetura

## Visão geral

```
main.tsx → app/App.tsx ── não logado ─→ features/auth (login)
                       └─ logado ─────→ app/Dashboard.tsx
                                          ├─ app/SidePanel.tsx   (barra lateral + painel do menu)
                                          ├─ app/menus.tsx       (lista de menus e ícones)
                                          └─ features/<menu>     (conteúdo de cada menu)
```

- O **Dashboard** cria os estados de cada área (`useSharkStore`, `useCofrinhoStore`, Stefanini, tarefas e `useOrbitalStore`). Depois passa esses estados para a Home, a barra lateral e o menu aberto.
- Cada menu tem uma **cor de destaque** própria. O Dashboard põe a classe `accent-stefanini`, `accent-shark` ou `accent-orbital` na raiz, e o Tailwind lê a cor `acid` de variáveis CSS (`src/styles/index.css`).
- Os imports usam o atalho `@/` para `src/`.

## Celular e PWA

- `main.tsx` chama `setupPlatform()` (`lib/pwa.ts`): registra o Service Worker (só no site), marca app instalado/iOS no `<html>` e trata o teclado virtual (`data-keyboard`).
- O Dashboard tem uma só árvore para todos os tamanhos. Abaixo de `md` o cabeçalho vira a barra preta fixa e a navegação vai para a barra de abas inferior (`nav.mobile-tabbar`). A partir de `md` fica o trilho lateral de sempre.
- Regras globais de toque, áreas seguras, campos de 16 px e tabelas no celular (`.sticky-first`, `.table-cards`) ficam em `styles/index.css`.
- Detalhes em [celular-e-pwa.md](celular-e-pwa.md).

## Ligações entre menus

| De | Para | Como |
|---|---|---|
| Shark → pagamentos | Cofrinho → receitas | `useSharkStore().incomes` vira receita com `source: "shark"`, passada para `useCofrinhoStore(external)`. Na lista, ela aparece com o selo "Shark" e só pode ser apagada pelo Shark. |
| Cofrinho, Shark, Stefanini, Tarefas | Home | `HomePainel` monta os cartões e a agenda com `buildAgenda()` e `cofrinhoMonth()` (inclui as atividades da Stefanini em aberto). |
| Atividades da Stefanini | Cliente, Histórico, painel | `stefanini:atividades`; o componente `Atividades` é o mesmo na aba e na página do cliente. `setActivityStatus` cria o registro "Atividade concluída" no Histórico ao concluir e o remove ao reabrir. |
| Home | Shark | Os botões de cliente chamam `goClient()`, que abre o menu Shark na página do cliente. |
| Arte no quadro | Atividades | A atividade mostra "Arte N — status" a partir do status atual da arte no kanban. |

## Orbital e o Claude

`features/orbital/engine.ts`:

- **Conversar / Analisar edital.** Usa o Claude da própria conta de quem abre o artifact (`window.claude.use("sample")`).
  - Cada pedido leva uma instrução com as regras da skill O.R.B.I.T.A.L (`kb/*.md`), as adaptações para o app e o texto dos documentos.
  - O app não guarda memória entre pedidos, por isso a conversa inteira é enviada a cada mensagem.
- **PDFs.** São lidos no navegador com pdf.js (`lib/pdf.ts`), página por página, com marcadores `=== [arquivo.pdf, p. N] ===` para as citações.
  - Páginas sem texto são marcadas como escaneadas.
  - O limite de texto é `DOCS_BUDGET` (170 mil caracteres).
- **Buscar no PNCP.** A página do artifact não acessa a internet. Por isso a aba monta o pedido e abre `claude.ai/new?q=…`, onde a skill roda a busca de verdade.
- **Respostas.** São convertidas de Markdown com `marked` e limpas com `DOMPurify`, que só deixa links `https` (abertos em nova aba).
- **Fora do claude.ai.** Quando a capacidade `sample` não existe, o menu mostra "indisponível" e não quebra.

## Build em arquivo único

- O `vite-plugin-singlefile` junta JS e CSS em `dist/index.html`.
- O pdf.js roda com um worker no mesmo processo (`globalThis.pdfjsWorker`), porque um arquivo só não tem como carregar um worker separado.
- `scripts/build-artifact.mjs` transforma esse arquivo no formato do artifact. Detalhes em [publicacao.md](publicacao.md).
