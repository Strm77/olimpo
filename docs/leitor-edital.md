# Leitor de Edital (menu do robô, "Editais")

Agente que lê e analisa editais de licitação (Lei 14.133/2021): análise em 9 abas com a página de origem de
cada informação, prazos e score por regra, chat com o documento e histórico com CRUD completo (criar, ler,
editar, refazer, excluir uma ou várias). Veio do pacote `vendor/leitor-edital` (README e docs originais lá).

## Como está montado no Olimpo

```
Olimpo (React)  ── menu "Editais" ──►  iframe ./leitor-edital/index.html  (interface original do pacote)
                                          │  ponte window.olimpoLeitor (mesma origem)
                                          ├─► Supabase do Olimpo: tabelas leitor_edital*, bucket leitor-edital
                                          └─► /api/leitor-edital/claude (função do Vercel) ──► Claude (Messages API)
```

| Peça | Arquivo |
|---|---|
| Interface (igual ao pacote, gerada no build) | `public/leitor-edital/index.html` ← `scripts/build-leitor.mjs` |
| Adaptador (dados + agente) | `vendor/leitor-edital/web/adaptador-olimpo.js` |
| Tela do menu e ponte | `src/features/leitor/LeitorEdital.tsx` |
| Função do Claude | `api/leitor-edital/claude.ts` (SDK oficial, Opus 5.5, pensamento adaptativo, esforço `high` na análise e `medium` no chat, cache do documento, fallback de recusa) |
| Banco | `supabase/leitor_edital.sql` (já aplicado no projeto do Olimpo) |

- **Banco:** o mesmo do Olimpo. RLS em todas as tabelas e no bucket: cada pessoa só vê as próprias análises.
- **PDF:** lido no navegador com o pdf.js do próprio app; o texto vai para `leitor_edital_pagina` e o PDF original para o bucket privado `leitor-edital/<id do usuário>/`.
- **Agente:** o navegador roda o loop (ferramentas `buscar` e `ler_paginas` sobre o texto); cada volta é uma chamada à função, que confere o login do Olimpo. A análise acontece com a página aberta (como no protótipo); se fechar no meio, a análise aparece como interrompida e dá para refazer.
- **Conta de teste** (sem nuvem): vê o exemplo, mas não analisa nem guarda.

## Configuração no Vercel (uma vez)

| Variável | Obrigatória | Para quê |
|---|---|---|
| `ANTHROPIC_API_KEY` | sim | chave da API do Claude (console.anthropic.com → API Keys) |
| `LEITOR_USUARIOS` | não | e-mails que podem usar o agente, separados por vírgula (vazio = qualquer conta logada) |
| `LEITOR_MODEL` | não | troca o modelo (padrão `claude-opus-5-5`) |

Depois de salvar a variável, faça um novo deploy (Deployments → ⋯ → Redeploy) para a função passar a enxergar a chave.
A função pode rodar até 300 s por volta (`vercel.json`).

## Ligação com a Stefanini (cliente › projeto › edital)

- Um cliente tem vários projetos; cada projeto é **Licitação / edital** ou **Demanda do cliente** (cliente ativo, assunto qualquer).
- Um projeto pode ter uma ou mais leituras do robô (`Project.editalIds`, ids de `leitor_edital`); cada leitura fica em um projeto só.
- **Na tela do projeto** (`src/features/stefanini/ProjetoPagina.tsx`): resumo da leitura (score, recomendação, decisão da equipe,
  sessão, valor, riscos), "Abrir leitura completa no robô" (abre o menu Editais já no edital), "Vincular edital já lido" e
  "Ler novo edital com o robô" (o próximo edital enviado entra sozinho no projeto).
- **No robô**: uma faixa acima da análise mostra a que cliente/projeto o edital pertence (com "Abrir projeto →") ou deixa
  vincular a um projeto existente ou criar um projeto novo no cliente. A ponte é `window.olimpoLeitor` (ver `LeitorEdital.tsx`).
- O resumo é lido direto da tabela `leitor_edital` (RLS por usuário), em `src/features/stefanini/editais.ts`.
