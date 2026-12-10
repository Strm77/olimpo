# Leitor de Edital — pacote de integração para o Olimpo

Agente especialista em leitura e análise de editais de licitação (Lei nº 14.133/2021).
Recebe o PDF do edital e anexos, gera a análise em 9 abas com a página de origem de cada informação,
calcula prazos e score por regra, conversa com o documento e mantém o histórico com CRUD completo
(criar, ler, editar, refazer, excluir individual e em lote).

## Conteúdo

```
leitor-edital/
├── README.md                    este arquivo (como integrar)
├── docs/
│   ├── ARQUITETURA.md           componentes, fluxo, agente, segurança, o que mudar em produção
│   ├── API.md                   rotas REST, ciclo de vida, SSE do chat, exemplos curl
│   └── REGRAS-DE-NEGOCIO.md     ficha de 15 campos, score, prazos, status, abas, CRUD
├── src/core/                    regras puras em TypeScript (sem dependências; servem no back e no front)
│   ├── types.ts                 modelo de dados (Edital, AnaliseA/B/C, Pagina, Mensagem)
│   ├── prazos.ts                dias úteis, feriados nacionais, art. 164, prazo fatal
│   ├── score.ts                 pesos, recomendação, status efetivo
│   ├── contexto.ts              texto com marcações de página, buscar, ler_paginas
│   ├── prompts.ts               prompts do agente (sistema, tarefas A, B, C, chat)
│   └── parse.ts                 leitura do JSON devolvido pelo agente
├── src/server/                  backend de referência (Node 20+, Express)
│   ├── claude.ts                agente: Messages API, streaming, loop de ferramentas, cache, fallback
│   ├── analise.ts               pipeline A → (B ‖ C)
│   ├── pdf.ts                   extração de texto por página (pdfjs-dist)
│   ├── store.ts                 interface Repositorio + implementação em disco (dev)
│   ├── routes.ts                rotas REST + chat SSE (montável em qualquer app Express)
│   └── index.ts                 servidor standalone
├── web/
│   ├── index.html               interface completa já ligada à API (gerada do protótipo + adaptador)
│   └── adaptador-api.js         a única camada que difere do protótipo (fonte legível do trecho injetado)
├── db/schema.sql                tabelas PostgreSQL
├── test/prazos.test.ts          testes de prazos, score, busca e parser
└── prototipo-artifact/index.html  versão que roda no claude.ai (referência visual e de comportamento)
```

## Rodar sozinho (5 minutos)

```bash
npm install
```

```bash
export ANTHROPIC_API_KEY=sk-ant-...   # ou: ant auth login
```

```bash
npm run dev
```

Abra http://localhost:3333 e envie um PDF de edital.

Testes e checagem de tipos:

```bash
npm test
```

```bash
npm run typecheck
```

Variáveis: `ANTHROPIC_API_KEY` (obrigatória), `LEITOR_MODEL` (padrão `claude-opus-5-5`), `PORT` (3333), `LEITOR_DADOS` (pasta de dados do modo dev).

## Integrar no Olimpo

### Backend Node/Express (caminho direto)

1. Copie `src/core` e `src/server` para o módulo do Olimpo (ex.: `modules/leitor-edital/`) e adicione as dependências do `package.json`.
2. Rode `db/schema.sql` e implemente `Repositorio` (`src/server/store.ts`) com o acesso a banco e storage do Olimpo.
3. Monte as rotas com a autenticação do Olimpo:

```ts
import { criarRotas } from "./modules/leitor-edital/server/routes.js";
app.use("/api/leitor-edital", criarRotas(repoOlimpo, { usuario: (req) => req.user?.id ?? null }));
```

4. Sirva `web/index.html` na rota da tela (ex.: `/leitor-edital`) e aponte a base da API antes do script da página:

```html
<script>window.LEITOR_API_BASE = "/api/leitor-edital";</script>
```

5. Em produção, rode `analisarEdital` numa fila/worker em vez de em memória (ver docs/ARQUITETURA.md → Produção).

### Backend em outra linguagem

- `src/core` é a especificação executável: porte `prazos.ts` e `score.ts` (use `test/prazos.test.ts` como casos de aceite) e copie os prompts de `prompts.ts`.
- Reproduza o contrato de `docs/API.md`; a interface em `web/` funciona com qualquer backend que siga esse contrato.
- O agente é a Messages API com duas ferramentas (`buscar`, `ler_paginas`) e o loop descrito em ARQUITETURA.md; há SDK oficial para Python, Java, Go, C#, PHP e Ruby.

### Front em React/Vue (componentizar)

`web/index.html` é a referência pronta. Para levar ao design system do Olimpo:
- Componentes: `KpiStrip`, `FiltroBar`, `ListaAnalises` (seleção em lote), `CartaoDetalhe` (ações editar/refazer/excluir/perguntar),
  `AbasAnalise` (9 abas), `FichaBatePronto`, `LinhaDoTempo`, `TabelaStatus` (status clicável), `Checklist`, `Registro`,
  `GavetaChat` (SSE), diálogos `NovaAnalise`, `EditarAnalise`, `ConfirmarExclusao`, `VisualizadorPagina`.
- Lógica de tela reaproveitável de `src/core` (score, recomendação, prazos, `paginaDaFonte` para o clique na fonte).
- Tokens visuais (do layout aprovado):

| Token | Valor | Uso |
|---|---|---|
| `--bg` | `#0b0d10` | fundo |
| `--s1` / `--s2` / `--s3` | `#14171c` / `#1b1f25` / `#23282f` | cartões e superfícies |
| `--line` | `#2b3038` | bordas |
| `--ink` / `--mute` | `#f2f4f6` / `#8d939d` | texto / texto secundário |
| `--lime` | `#b4f22e` | ação principal, item ativo, "conforme" |
| `--warn` / `--bad` | `#f6b93b` / `#ff5e5e` | atenção / impeditivo e exclusão |
| `--w` | `#ffffff` | cartão-livro da lista e barra de abas |
| Fonte | Manrope 300/400/600/700 | títulos e números em 300 |
| Raios | 28–30px cartões, 18–24px blocos, 999px pílulas | |

## Custos e desempenho

- Cada análise = 3 chamadas ao modelo (A, depois B e C em paralelo) + consultas de ferramenta em documentos longos.
- O documento fica em cache de prompt: B, C e as perguntas do chat no mesmo edital pagam a leitura com desconto.
- Esforço `high` na análise e `medium` no chat. Para baratear, teste `LEITOR_MODEL=claude-sonnet-5-5` ou esforço menor
  medindo a qualidade num conjunto de editais reais antes de trocar.

## Validado neste pacote

- `npm run typecheck` sem erros; `npm test` 8/8 (Páscoa, feriados móveis, art. 164 com Carnaval e feriado local, score 74 → "com condições", busca, contexto longo, parser).
- Teste ponta a ponta no navegador contra o servidor: upload de PDF → extração (texto e PDF servidos pela API) → renomear e anotar (PATCH) → excluir (DELETE), sem erros de script.
- **Não validado aqui:** a análise e o chat com o modelo de verdade (o ambiente de teste não tinha chave da API). Rode com a sua chave e um edital real antes de liberar.
