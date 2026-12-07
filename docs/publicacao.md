# Publicação no claude.ai

O app é publicado como **artifact privado** no claude.ai, sempre no mesmo endereço.

## Gerar o arquivo

```bash
npm run build:artifact
```

O comando gera `dist/index.html` (o app completo) e, a partir dele, `dist/artifact.html`.

## O que o `scripts/build-artifact.mjs` faz

O claude.ai já fornece o `<html>`, o `<head>`, o `<body>` e as metas de charset e viewport. Por isso o script:

1. Corta o conteúdo do `<head>` e do `<body>`.
   - O corte usa a **última** ocorrência real de `<body>` / `</body>`.
   - As bibliotecas embutidas contêm esses textos dentro de strings, e um corte "guloso" duplicava o script do app. Isso fez a tela de login sumir na versão 25.
2. Remove as metas de charset e viewport, e tudo da PWA (manifest, telas de abertura, metas do app instalado). A PWA só existe no site.
3. Troca o título e adiciona a cor de fundo escura e o ajuste de bordas no celular.
4. Confere que existe **exatamente um** `<script type="module">`. Se não existir, o build falha.

## Capacidades

O artifact usa a capacidade `sample`, que permite ao menu Orbital conversar com o Claude.
Ao republicar no mesmo endereço, as capacidades já gravadas continuam valendo.

## Antes de publicar

```bash
npm run test:e2e
```

O teste `login.spec.ts` abre o próprio `dist/artifact.html` e faz login. É a garantia de que o arquivo publicado abre.

## Site (Vercel) e PWA

O site publica a pasta `dist/` inteira: além do `index.html`, vão o `sw.js`, o `manifest.webmanifest`, o `offline.html` e as pastas `icons/` e `splash/`.
O `sw.js` não pode ficar em cache longo no servidor. O padrão do Vercel para arquivos sem hash (`max-age=0, must-revalidate`) já serve.
Como instalar no iPhone: [celular-e-pwa.md](celular-e-pwa.md).
