# Arquitetura

## Visão geral

```
 Navegador (web/index.html)                Backend (Node/Express)                       Claude API
 ┌───────────────────────────┐   REST    ┌──────────────────────────────────┐   HTTPS   ┌─────────────┐
 │ Painel: KPIs, filtros,     │ ───────► │ routes.ts  (CRUD, chat SSE)       │ ────────► │ Messages API│
 │ lista + detalhe (CRUD),    │ ◄─────── │ pdf.ts     (pdf.js → páginas)     │ ◄──────── │ + ferramentas│
 │ 9 abas, gaveta do chat     │   SSE    │ analise.ts (3 tarefas A, B‖C)     │           └─────────────┘
 │ adaptador-api.js           │          │ claude.ts  (loop de ferramentas)  │
 └───────────────────────────┘          │ store.ts   (Repositorio)          │──► Postgres + storage (Olimpo)
                                         └──────────────────────────────────┘
                 src/core (sem dependências): tipos, prazos por regra, score, contexto, prompts
```

## Módulos

| Arquivo | Responsabilidade | Depende de |
|---|---|---|
| `src/core/types.ts` | Modelo de domínio (`Edital`, `AnaliseA/B/C`, `Pagina`, `Mensagem`) | — |
| `src/core/prazos.ts` | Dias úteis, feriados nacionais (Páscoa), art. 164, linha do tempo, prazo fatal | — |
| `src/core/score.ts` | Pesos 25/25/20/10/10/10, recomendação, status efetivo da habilitação | — |
| `src/core/contexto.ts` | Texto com marcações `[[p.N · arquivo]]`, corte para documentos longos, `buscar`, `ler_paginas` | — |
| `src/core/prompts.ts` | Prompt de sistema e das tarefas A, B, C e chat | — |
| `src/server/claude.ts` | Chamada à Messages API em streaming, loop manual de ferramentas, fallback de recusa, cache | SDK Anthropic, zod |
| `src/server/analise.ts` | Orquestra A → (B ‖ C), grava progresso, isola falhas por bloco | claude.ts |
| `src/server/pdf.ts` | Extração de texto por página (pdfjs-dist) | pdfjs-dist |
| `src/server/store.ts` | Interface `Repositorio` + implementação em arquivos (dev) | — |
| `src/server/routes.ts` | Rotas REST, validação (zod), autorização por dono, SSE do chat | todos |
| `web/index.html` | Interface completa (mesma do artifact) com o adaptador da API injetado | API REST |
| `prototipo-artifact/index.html` | Versão original que roda dentro do claude.ai (referência visual) | `window.claude` |

`src/core` não tem dependência de rede nem de Node: pode ser importado também no front (ou em outro serviço do Olimpo).

## Fluxo da análise

1. **Ingestão** — `POST /editais` recebe os PDFs (edital + anexos), `pdf.ts` extrai o texto página a página.
   Numeração **global**: se o edital tem 30 páginas e o TR 12, o TR vai de p.31 a p.42. Toda fonte cita esse número.
2. **Recusa de escaneado** — menos de 300 caracteres no total → `422` (OCR fica para a próxima versão).
3. **Contexto** — até 110 mil caracteres o documento vai inteiro; acima disso vão os primeiros ~60 mil e o agente
   é instruído a consultar o restante com `buscar` (busca sem acento) e `ler_paginas` (até 6 por vez).
4. **Tarefa A** primeiro (ficha, scores, riscos, prazos, condições). Ela grava o **cache de prompt** do documento.
5. **Tarefas B e C** em paralelo, lendo o documento do cache (mais rápido e mais barato).
6. **Regras no código, não no modelo** — score ponderado, recomendação e prazos em dias úteis são calculados
   por `src/core` (e repetidos na interface). O modelo só extrai e avalia.
7. **Revisão humana** — o analista muda status (clique), marca checklist, registra decisão. Tudo vai para o `log`.

## O agente (claude.ts)

- Modelo `claude-opus-5-5` (troque por `LEITOR_MODEL`). Pensamento adaptativo, `effort: "high"` na análise e `"medium"` no chat.
- `system = [SISTEMA, DOCUMENTO(cache_control)]` → o prefixo (ferramentas + sistema + documento) é igual em todas as chamadas do mesmo edital.
- Loop: enquanto `stop_reason === "tool_use"`, executa as ferramentas localmente e devolve todos os `tool_result` numa única mensagem. Máximo de 12 voltas.
- Entradas das ferramentas validadas com zod antes de executar (`eager_input_streaming` está ligado).
- `fallbacks: "default"` (beta `server-side-fallback-2026-07-01`): se o classificador de segurança recusar, a própria API reexecuta num modelo de fallback. Recusa final → `RecusaError`.
- Erros de API (`RateLimitError`, `APIError`) sobem com classe tipada; a rota do chat traduz em mensagem amigável.

## Segurança e privacidade

- Toda rota filtra por `ownerId`; não há acesso a análises de outro usuário.
- `PATCH` aceita só campos editáveis (zod `.strict()`), análise e arquivos não podem ser forjados pelo cliente.
- Texto vindo do modelo ou do PDF é sempre escapado na interface (`esc()`/`textContent`); o markdown do chat é um renderizador mínimo sobre texto já escapado.
- PDFs ficam no storage do Olimpo; a exclusão remove documento, páginas, conversa e arquivos.
- Upload limitado a 10 arquivos de 32 MB.

## Produção: o que mudar no Olimpo

| Tema | Servidor de referência | Recomendado no Olimpo |
|---|---|---|
| Persistência | `ArquivoRepositorio` (JSON em disco) | Implementar `Repositorio` com `db/schema.sql` |
| Autenticação | cabeçalho `x-user-id` (só fora de produção) | sessão/JWT do Olimpo em `usuario(req)` |
| Execução da análise | promessa em memória no processo da API | fila (BullMQ, SQS, pg-boss) com worker chamando `analisarEdital`; sobrevive a restart e escala |
| PDFs | pasta `dados/pdfs` | S3/GCS com URL assinada |
| Acompanhamento | polling de 3 s | manter polling ou trocar por SSE/WebSocket do Olimpo |
| Limites | nenhum | limite de análises e perguntas por usuário/dia; registrar `usage` das respostas para custo |

## Pontos de evolução (V3)

- OCR para PDFs escaneados (enviar as páginas como imagem ou o PDF como bloco `document` para o modelo).
- Saídas: PDF executivo (2 a 4 páginas) e planilha (itens e checklist) geradas da mesma análise.
- Saída estruturada (`output_config.format` com um JSON Schema derivado de `src/core/types.ts`) no lugar do JSON por instrução.
- Cruzamento automático com o cofre de documentos da empresa (validades de certidões, atestados, índices).
- Monitoramento de retificações: reanalisar e destacar o que mudou, aba por aba.
- Feriados estaduais e municipais por UF/município do órgão (`extras` em `prazos.ts`).
