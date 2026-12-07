# Celular, iPhone e app instalável (PWA)

O Olimpo funciona no celular como um app: dá para instalar na tela de início do iPhone (sem App Store), ele abre em tela cheia, com ícone próprio, e continua abrindo mesmo sem internet.
A referência de testes é o **iPhone 17 Pro Max** (440 × 956 pontos, densidade 3), mas o layout se adapta a qualquer largura.

![iPhone](telas/08-celular-home.png)

## Instalar no iPhone

1. Abra o **site** do Olimpo no **Safari** (o artifact do claude.ai não instala: ele roda dentro do claude.ai).
2. Toque em **Compartilhar** (o quadrado com a seta para cima).
3. Role e toque em **Adicionar à Tela de Início**. Se não aparecer, toque em **Editar ações** e ative a opção.
4. Confira o nome **Olimpo** e toque em **Adicionar**.
5. Abra pelo ícone novo. O app abre em tela cheia, sem a barra de endereço do Safari.

Na tela de login do Safari aparece um lembrete com esse caminho. Ele pode ser dispensado no **X** e não volta.
No Android (Chrome) e no computador (Chrome/Edge), o lembrete vira um botão **Instalar o Olimpo como app**.

> Os dados de quem já usava o site no Safari **não passam** para o app instalado: no iPhone, o app da tela de início tem armazenamento próprio. Com a conta da nuvem basta entrar de novo, e tudo aparece. A conta de teste começa vazia no app instalado.

## Como o celular foi adaptado

| Parte | No celular (até 767 px) | A partir de 768 px |
|---|---|---|
| Navegação | Barra de abas flutuante embaixo, acima do indicador Home | Trilho lateral preto (como antes) |
| Cabeçalho | Barra preta fixa no topo, abaixo da Dynamic Island: menu, Chill/Lock (só ícones), avatar e Sair | Cabeçalho claro (como antes) |
| Painel detalhado | Gaveta (botão do cabeçalho). Fecha tocando fora, com Esc ou deslizando para a esquerda | Coluna ao lado do trilho. Começa fechada quando falta altura (celular deitado) |
| Campos | Sempre com 16 px ou mais, para o Safari não dar zoom ao tocar | Igual ao de antes |
| Teclado | A barra de abas sai da frente enquanto se digita, e o campo é rolado para ficar visível | — |
| Tabelas | "Geral por cliente" (Shark) vira lista de cartões. Planilhas do Fechamento deslizam para o lado com a 1ª coluna fixa | Tabela completa |
| Toque | Botões pequenos ganham área de toque de ~44 px (sem mudar o desenho), resposta visual ao tocar e sem atraso de toque duplo | Igual ao de antes |

### Áreas seguras (Dynamic Island, indicador Home e laterais)

- A página ocupa a tela toda (`viewport-fit=cover` e barra de status `black-translucent`). As margens vêm de `env(safe-area-inset-*)`, guardadas nas variáveis `--safe-top`, `--safe-bottom`, `--safe-left` e `--safe-right` (`src/styles/index.css`).
- Uma faixa preta fica atrás da barra de status, então o relógio e a bateria (brancos) ficam sempre legíveis, inclusive no iPad.
- Deitado, o trilho lateral e o conteúdo se afastam da Dynamic Island pelas laterais.
- Gaveta, tela de senha do modo Lock e tela de login também respeitam as áreas seguras.

## PWA

| Arquivo | Para que serve |
|---|---|
| `public/manifest.webmanifest` | Nome, nome curto, ícones (192, 512 e *maskable*), `display: standalone`, cores |
| `public/apple-touch-icon.png` e `public/icons/` | Ícones do iPhone/iPad (180, 167, 152) e da PWA, com o anel do logo sobre fundo preto |
| `public/splash/` | Telas de abertura do iOS (em pé e deitado) para iPhone 17 Pro Max, 17 Pro, Air, Plus, Pro e modelos de 6,1" |
| `public/sw.js` | Service Worker |
| `public/offline.html` | Aviso para quando não há internet e o app ainda não foi guardado no aparelho |
| `src/lib/pwa.ts` | Registra o Service Worker, marca app instalado/iOS no `<html>`, trata o teclado e guarda o pedido de instalação do Android |
| `src/components/InstallHint.tsx` | Lembrete de instalação na tela de login |

### Cache e segurança

- **Páginas:** rede primeiro, com limite de 4 s. Sem rede (ou rede travada), abre o app guardado. Como o build é um arquivo único, o app inteiro abre offline. Se nem ele foi guardado, mostra `offline.html`.
- **Ícones e imagens:** cache primeiro.
- **Fontes do Google:** guardadas depois do primeiro uso.
- **Supabase, login, dados, Claude e PNCP:** **nunca** passam pelo cache. Vão direto à rede. Nenhum dado pessoal ou token fica guardado pelo Service Worker (há teste para isso).
- Cada build troca a versão do cache (`__BUILD__` em `sw.js`, trocado pelo `vite.config.ts`). Caches antigos são apagados, e o app busca versão nova sempre que volta para a frente.

### Sem internet

- A conta de teste funciona normalmente.
- A conta da nuvem mostra o aviso **Sem conexão**. O que for mudado fica guardado na tela e é reenviado sozinho quando a conexão volta (comportamento que já existia em `src/lib/storage.ts`). Fechar o app antes disso perde essas mudanças, e o aviso diz isso.
- Nada que depende do servidor é simulado offline: entrar com e-mail, criar perfil e o Orbital continuam precisando de internet.

### Onde a PWA não vale

- **Artifact do claude.ai:** `scripts/build-artifact.mjs` tira o manifest, as telas de abertura e as metas do app instalado, e o Service Worker não é registrado dentro de iframes.
- **`file://`** (testes que abrem `dist/index.html` direto): o Service Worker só é registrado em `https` ou `localhost`.

## Limitações do iOS

- O iPhone não tem botão automático de instalação: é sempre pelo menu Compartilhar do Safari.
- Telas de abertura: o iOS só usa a imagem que bate exatamente com o tamanho do aparelho. Modelos fora da lista abrem com fundo preto, sem o logo.
- O `apple-mobile-web-app-status-bar-style` vale só ao instalar. Se mudar, é preciso remover e adicionar o ícone de novo.
- O iOS pode apagar os dados de sites e apps da tela de início que ficam muitas semanas sem uso. A conta da nuvem não perde nada, porque os dados ficam no Supabase.
