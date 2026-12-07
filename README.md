# Olimpo

Painel pessoal para organizar finanças, trabalhos de design, clientes e tarefas, com um agente de licitações ligado ao Claude.
É feito em React + Vite, gerado como **um único arquivo HTML** e publicado como artifact privado no claude.ai.

![Home](docs/telas/02-home.png)

## Menus

| Menu | O que faz |
|---|---|
| **Home** | Painel com dados reais dos outros menus: saldo do mês, contas a pagar, Shark no mês, meta Stefanini, agenda e tarefas. A assistente Lola (robô 3D) fica no centro. |
| **Cofrinho** | Controle financeiro: receitas, contas, faturas de cartão (lê o PDF da fatura), assinaturas e painel do mês. Os pagamentos do Shark entram aqui como receita. |
| **Shark** | Trabalhos de design: quadro de artes (arrastar e soltar no PC, setas no celular), clientes com banner e método de controle próprio (contador, por piloto/etapa, etapas + extras), pagamentos e atividades. |
| **Stefanini** | CRM de clientes e projetos, atividades com prazo e status, meta anual e fechamento. As atividades aparecem na aba própria, na página de cada cliente, no Início, no painel lateral e na agenda da Home; concluir uma atividade registra no Histórico do cliente. |
| **Tarefas** | Tarefas por área (Pessoal, Stefanini, Shark) com calendário. |
| **Diário** | Diário de bordo (dia, semana e mês) com senha própria e criptografia no aparelho. Inclui a **Máquina do Tempo**: cartas para o eu do futuro que só abrem (e chegam por e-mail) no dia escolhido. Veja [docs/diario.md](docs/diario.md). |
| **Orbital** | Agente de análise de editais (Lei 14.133/2021) ligado ao Claude: conversar, analisar edital em PDF e montar busca no PNCP. |

Também tem **Meu perfil** (pelo avatar) e o modo **Chill / Lock**, que bloqueia os menus com uma senha.

Mais telas em [`docs/telas`](docs/telas).

## No celular (app instalável)

O Olimpo foi adaptado para o celular, com o **iPhone 17 Pro Max** como referência, e pode ser **instalado na tela de início do iPhone** como um app (PWA), sem App Store:

1. Abra o site no **Safari**.
2. Toque em **Compartilhar** e depois em **Adicionar à Tela de Início**.
3. Abra pelo ícone **Olimpo**: ele abre em tela cheia, sem a barra do Safari.

No celular o app tem barra de abas embaixo, cabeçalho fixo abaixo da Dynamic Island, campos que não dão zoom e funciona sem internet com o que já foi aberto antes.
Detalhes, cache e limitações em [docs/celular-e-pwa.md](docs/celular-e-pwa.md).

## Como rodar

Precisa do Node 20 ou mais novo.

```bash
npm install
npm run dev
```

Abra o endereço que aparecer no terminal e entre com a conta de demonstração **Teste / 1234**.

### Scripts

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento |
| `npm run typecheck` | Checagem de tipos (TypeScript estrito) |
| `npm run build` | Tipos + build em `dist/index.html` (arquivo único) |
| `npm run build:artifact` | Build + `dist/artifact.html`, pronto para publicar no claude.ai |
| `npm run test:e2e` | Build do artifact + todos os testes de ponta a ponta |
| `npm test` | Só os testes (usa o build que já existe) |
| `npm run screenshots` | Gera os prints de `docs/telas` a partir do build |

## Estrutura

```
src/
├── app/              # casca do app: login → painel, barra lateral e lista de menus
├── components/       # componentes compartilhados (botões, inputs, logo)
├── features/         # um diretório por menu
│   ├── auth/         # tela de login
│   ├── home/         # painel da Home e mensagens da Lola
│   ├── cofrinho/     # finanças (dados, store, leitura de fatura em PDF)
│   ├── shark/        # artes, clientes e pagamentos
│   ├── stefanini/    # CRM, projetos e fechamento
│   ├── tarefas/      # tarefas e calendário
│   ├── orbital/      # agente de editais (ponte com o Claude + regras da skill em kb/)
│   ├── perfil/       # Meu perfil
│   ├── lock/         # modo Lock
│   └── lola/         # robô 3D (three.js)
├── lib/              # utilitários (classes CSS, pdf.js, armazenamento, PWA/celular)
└── styles/           # CSS global e cores de destaque por menu
public/               # ícones, manifest, Service Worker e telas de abertura da PWA
e2e/                  # testes de ponta a ponta (Playwright)
scripts/              # build do artifact e geração dos prints
docs/                 # documentação e telas
```

Detalhes em [docs/arquitetura.md](docs/arquitetura.md).

## Testes

Os testes de ponta a ponta rodam no Chromium contra o arquivo gerado, e cobrem:

- **Login:** senha errada não entra, a conta de demonstração entra e "Sair" volta. Também abre o próprio `artifact.html` publicado.
- **Dados:** o app começa vazio, o que é cadastrado continua depois de atualizar, e o Apagar tudo pede confirmação.
- **Nuvem:** com um Supabase simulado nos testes, o mesmo login mostra os mesmos dados em dois "computadores". Também confere senha errada, sem internet, criar perfil, trocar senha e atualizar a página logo depois de mudar algo.
- **Sessão:** continua logado ao atualizar (no app e no artifact), "Sair" encerra de verdade, perfil criado e modo Lock sobrevivem ao recarregar.
- **Telas:** todos os menus e todas as abas carregam sem erro de JavaScript.
- **Botões:** um robô clica em todos os controles de cada tela e confere que nada quebra.
- **Celular:** nenhuma tela tem rolagem lateral (Pixel 7 e iPhone 17 Pro Max), e o quadro do Shark usa setas.
- **iPhone:** barra de abas, cabeçalho fixo, campos com 16 px (sem zoom), teclado, gaveta, áreas seguras e modo paisagem.
- **PWA:** manifest e ícones, metas do iPhone, Service Worker, abrir sem internet e nada do servidor no cache.
- **Integrações:** arte arrastada muda de status e aparece em Atividades. O pagamento do Shark entra no Cofrinho. A edição de cliente funciona, com banner. A Home abre o cliente. O modo Lock bloqueia e desbloqueia.
- **Orbital:** lê PDF página por página, envia as regras da skill ao Claude (simulado) e mostra a resposta sem scripts nem links perigosos. Também monta a busca no PNCP.

O GitHub Actions roda tipos, build e testes a cada push (veja [`.github/workflows/ci.yml`](.github/workflows/ci.yml)).
Mais em [docs/testes.md](docs/testes.md).

## Publicação no claude.ai

```bash
npm run build:artifact
```

Isso gera `dist/artifact.html`, que é o arquivo publicado como artifact. O passo a passo e os cuidados estão em [docs/publicacao.md](docs/publicacao.md).

## Login e dados (Supabase)

- **Conta com e-mail** (criar perfil, entrar, resetar senha) fica no **Supabase**. O mesmo login abre os mesmos dados em qualquer computador ou celular, e a sessão é lembrada até clicar em **Sair**.
- Os dados de Cofrinho, Shark, Stefanini (com o fechamento), Tarefas, perfil e modo Lock ficam na tabela `public.olimpo_data`, uma linha por "gaveta" (`cofrinho:contas`, `shark:artes`, `tarefas`…). A tabela é protegida por RLS: cada pessoa só lê e grava os próprios dados.
- Ao entrar, tudo é carregado de uma vez. Cada mudança é enviada ao servidor logo em seguida, e quem fecha ou atualiza a página não perde o que acabou de mudar.
- **Várias sessões ao mesmo tempo:** uma aba aberta recebe o que outro aparelho mudou ao voltar para ela e a cada 15 s, sem recarregar. A gravação checa a versão (função `olimpo_save`): se outro aparelho mudou o mesmo dado antes, o app junta as duas versões item por item (`src/lib/merge.ts`) em vez de apagar o que o outro fez.
- No primeiro login na nuvem, o que já estava gravado no navegador é levado junto.
- A **conta de teste** (Teste / 1234) continua só no navegador, sem servidor.
- O app começa limpo, sem dados de exemplo. Só os 3 clientes do Shark já vêm cadastrados. Cofrinho e Stefanini têm **Apagar tudo**, com confirmação.
- No **claude.ai** a página não acessa a internet, então lá só funciona a conta de teste. A versão com login de verdade é o site (Vercel).
- O projeto do Supabase está em `src/lib/supabase.ts`. Para usar outro, defina `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY`. A tabela é criada pelo SQL em [`supabase/olimpo_data.sql`](supabase/olimpo_data.sql).
- A base de parceiros do Orbital **não** faz parte deste repositório.
- A Máquina do Tempo usa a tabela `olimpo_cartas`, criada por [`supabase/maquina_do_tempo.sql`](supabase/maquina_do_tempo.sql), e a Edge Function `supabase/functions/maquina-do-tempo` para os e-mails. O passo a passo está em [docs/diario.md](docs/diario.md).
