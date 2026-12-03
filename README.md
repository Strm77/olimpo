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
| **Stefanini** | CRM de clientes e projetos, meta anual e fechamento. |
| **Tarefas** | Tarefas por área (Pessoal, Stefanini, Shark) com calendário. |
| **Orbital** | Agente de análise de editais (Lei 14.133/2021) ligado ao Claude: conversar, analisar edital em PDF e montar busca no PNCP. |

Também tem **Meu perfil** (pelo avatar) e o modo **Chill / Lock**, que bloqueia os menus com uma senha.

Mais telas em [`docs/telas`](docs/telas).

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
├── lib/              # utilitários (classes CSS, carregamento do pdf.js)
└── styles/           # CSS global e cores de destaque por menu
e2e/                  # testes de ponta a ponta (Playwright)
scripts/              # build do artifact e geração dos prints
docs/                 # documentação e telas
```

Detalhes em [docs/arquitetura.md](docs/arquitetura.md).

## Testes

Os testes de ponta a ponta rodam no Chromium contra o arquivo gerado, e cobrem:

- **Login:** senha errada não entra, a conta de demonstração entra e "Sair" volta. Também abre o próprio `artifact.html` publicado.
- **Dados:** o app começa vazio, o que é cadastrado continua depois de atualizar, e o Apagar tudo pede confirmação.
- **Sessão:** continua logado ao atualizar (no app e no artifact), "Sair" encerra de verdade, perfil criado e modo Lock sobrevivem ao recarregar.
- **Telas:** todos os menus e todas as abas carregam sem erro de JavaScript.
- **Botões:** um robô clica em todos os controles de cada tela e confere que nada quebra.
- **Celular:** nenhuma tela tem rolagem lateral em 390 px, e o quadro do Shark usa setas.
- **Integrações:** arte arrastada muda de status e aparece em Atividades. O pagamento do Shark entra no Cofrinho. A edição de cliente funciona, com banner. A Home abre o cliente. O modo Lock bloqueia e desbloqueia.
- **Orbital:** lê PDF página por página, envia as regras da skill ao Claude (simulado) e mostra a resposta sem scripts nem links perigosos. Também monta a busca no PNCP.

O GitHub Actions roda tipos, build e testes a cada push (veja [`.github/workflows/ci.yml`](.github/workflows/ci.yml)).
Mais em [docs/testes.md](docs/testes.md).

## Publicação no claude.ai

```bash
npm run build:artifact
```

Isso gera `dist/artifact.html`, que é o arquivo publicado como artifact. O passo a passo e os cuidados estão em [docs/publicacao.md](docs/publicacao.md).

## Dados

- O app **começa limpo**: não há dados de exemplo. Só os 3 clientes do Shark (KMKZY, Senta o Pé e NKR) já vêm cadastrados.
- **Tudo fica gravado no navegador** (`localStorage`, em `src/lib/storage.ts`): login, contas, modo Lock e os dados de Cofrinho, Shark, Stefanini (inclusive o fechamento) e Tarefas. Atualizar a página não perde nada. O Orbital não grava as conversas.
- A gravação vale por navegador e aparelho, e o espaço é de uns 5 MB. Se acabar, o app mostra um aviso.
- Cofrinho e Stefanini têm o botão **Apagar tudo**, que pede confirmação antes de limpar.
- A base de parceiros do Orbital **não** faz parte deste repositório.
