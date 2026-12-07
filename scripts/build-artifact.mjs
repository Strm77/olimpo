/**
 * Gera dist/artifact.html: a versão do app publicada como Artifact no claude.ai.
 *
 * O claude.ai monta o <html>, o <head> com charset/viewport e o <body>; por isso
 * este script tira essas tags do build e mantém só o conteúdo.
 * Atenção: o código das bibliotecas contém textos como "<head>" e "</body>",
 * então os cortes usam a ÚLTIMA ocorrência real de cada tag (bug corrigido na v26).
 */
import { readFileSync, writeFileSync } from "node:fs";

/** no artifact não há pasta public/: o favicon vai embutido no próprio arquivo */
const favicon = `data:image/png;base64,${readFileSync("public/favicon-64.png").toString("base64")}`;

const src = readFileSync("dist/index.html", "utf8");
const bodyStart = src.lastIndexOf("<body>");
const bodyEnd = src.lastIndexOf("</body>");
const headEnd = src.lastIndexOf("</head>", bodyStart);
const headStart = src.indexOf("<head>");
if ([bodyStart, bodyEnd, headEnd, headStart].some((i) => i < 0)) throw new Error("dist/index.html sem <head>/<body>: rode `npm run build` antes.");

let head = src.slice(headStart + 6, headEnd);
const body = src.slice(bodyStart + 6, bodyEnd);
head = head.replace(/<meta charset[^>]*>/, "").replace(/<meta name="viewport"[^>]*>/, "");
// PWA (manifest, Service Worker, ícones e metas do app instalado) só vale no site: o artifact roda dentro do claude.ai.
// As trocas valem só para as tags antes do primeiro <script>: o JS embutido contém textos parecidos.
{
  const cut = head.indexOf("<script");
  const tags = (cut < 0 ? head : head.slice(0, cut))
    .replace(/<!--[\s\S]*?-->\s*/g, "")
    .replace(/<link rel="(?:icon|apple-touch-icon|apple-touch-startup-image|manifest)"[^>]*>\s*/g, "")
    .replace(/<meta name="(?:mobile-web-app-capable|apple-mobile-web-app-[a-z-]+|application-name|theme-color|color-scheme|format-detection)"[^>]*>\s*/g, "");
  head = cut < 0 ? tags : tags + head.slice(cut);
}
head = head.replace("</title>", `</title>\n<link rel="icon" type="image/png" href="${favicon}">`);
head = head.replace(
  /<title>[^<]*<\/title>/,
  '<title>Login Céu Estrelado</title>\n<meta name="claude:viewport-fit-sides" content="cover">\n<style>:root{color-scheme:dark}html{background:#050505}</style>'
);

const out = `${head.trim()}\n${body.trim()}\n`;
const modules = out.match(/<script type="module"/g)?.length ?? 0;
if (modules !== 1) throw new Error(`Esperado 1 <script type="module">, encontrei ${modules}. O corte do HTML falhou.`);
writeFileSync("dist/artifact.html", out);
console.log(`dist/artifact.html gerado (${(out.length / 1024 / 1024).toFixed(2)} MB)`);
