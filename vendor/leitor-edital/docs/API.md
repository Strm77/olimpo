# API REST

Base: `/api` no servidor de referência (no Olimpo, o prefixo que você montar, ex.: `/api/leitor-edital`).
Autenticação: a função `usuario(req)` passada em `criarRotas` devolve o id do usuário; sem id → `401`.
Erros: `{ "erro": "mensagem" }` com o status HTTP adequado.

| Método | Rota | O que faz | Resposta |
|---|---|---|---|
| GET | `/editais` | Lista as análises do usuário (mais recentes primeiro) | `200 Edital[]` |
| POST | `/editais` | **Cria**: multipart com `arquivos` (1 a 10 PDFs), `nome`, `perfil` (opcionais). Extrai o texto, salva e dispara a análise em segundo plano | `202 Edital` com `status:"analisando"` · `400` sem PDF · `422` PDF ilegível ou escaneado |
| GET | `/editais/:id` | **Lê** uma análise (use para acompanhar `status` e `progresso`) | `200 Edital` · `404` |
| PATCH | `/editais/:id` | **Atualiza** campos editáveis: `nome`, `nota`, `marks`, `check`, `decisao`, `log` (qualquer outro campo → `400`) | `200 Edital` |
| POST | `/editais/:id/reanalisar` | Refaz a análise com o perfil atual | `202 Edital` · `409` se já está analisando |
| DELETE | `/editais/:id` | **Exclui** a análise, páginas, conversa e PDFs; aborta a análise em andamento | `204` |
| POST | `/editais/excluir-lote` | Exclui várias: `{ "ids": ["...", "..."] }` (máx. 200) | `200 { "excluidas": n }` |
| GET | `/editais/:id/paginas` | Texto por página (visualizador da fonte) | `200 Pagina[]` |
| GET | `/editais/:id/arquivos/:i` | PDF original do arquivo `i` | `200 application/pdf` |
| GET | `/editais/:id/mensagens` | Histórico do chat | `200 Mensagem[]` |
| POST | `/editais/:id/chat` | Pergunta ao agente: `{ "pergunta": "..." }`. Resposta em **Server-Sent Events** | `text/event-stream` |
| GET | `/perfil` | Perfil da empresa | `200 { "texto": "..." }` |
| PUT | `/perfil` | Salva o perfil: `{ "texto": "..." }` | `200` |

## Ciclo de vida de uma análise

```
POST /editais ──► status "analisando" ──► progresso.a = ["run", ...]
                                          A (ficha, score, riscos, prazos)  ──► grava cache do documento
                                          B (habilitação) ‖ C (objeto, contrato, impugnação)
                 ──► status "pronto"  (A gerado; B/C podem faltar individualmente)
                 └─► status "erro"    (A não gerado; campo err explica)
```
O front consulta `GET /editais/:id` a cada 3 s enquanto `status = "analisando"`.
Se o servidor reiniciar no meio, a análise fica presa em `analisando`: trate no boot do Olimpo
(marcar como `erro` as que estão `analisando` há mais de 10 min) ou rode a análise numa fila (ver ARQUITETURA.md).

## Chat (SSE)

```
event: texto   data: {"texto":"<resposta acumulada até agora>"}
event: texto   data: {...}
event: fim     data: {"id":"...","role":"assistant","text":"<resposta final>","at":1765...}
event: erro    data: {"erro":"mensagem amigável"}
```
O cliente envia com `fetch` (POST) e lê `response.body` como stream (ver `web/adaptador-api.js`, função `send`).
A pergunta e a resposta são gravadas no histórico pelo servidor.

## Exemplos

```bash
curl -F arquivos=@edital.pdf -F arquivos=@termo-referencia.pdf -F nome="PE 12/2027" http://localhost:3333/api/editais
```

```bash
curl -X PATCH -H 'Content-Type: application/json' -d '{"nome":"PE 12/2027 · Prefeitura X"}' http://localhost:3333/api/editais/<id>
```

```bash
curl -X DELETE http://localhost:3333/api/editais/<id>
```

```bash
curl -N -H 'Content-Type: application/json' -d '{"pergunta":"Exige visita técnica?"}' http://localhost:3333/api/editais/<id>/chat
```
