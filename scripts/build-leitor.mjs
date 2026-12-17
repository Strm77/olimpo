/**
 * Monta public/leitor-edital/index.html a partir do pacote original (vendor/leitor-edital/web/index.html):
 * troca o adaptador da API REST (servidor Node) pelo adaptador do Olimpo (Supabase + função do Vercel)
 * e ajusta os avisos que falavam do claude.ai. O resto da página fica exatamente como veio no pacote.
 * Roda sozinho no `npm run build`.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const web = join(root, "vendor/leitor-edital/web");
let html = readFileSync(join(web, "index.html"), "utf8");
const adaptador = readFileSync(join(web, "adaptador-olimpo.js"), "utf8");
// módulos do Olimpo que entram depois do adaptador (antes de boot())
const modulos = ["modulo-decreto-13201.js"].map((f) => readFileSync(join(web, f), "utf8").trim()).join("\n");

const start = html.indexOf("/* ===== Adaptador Olimpo: troca o armazenamento do artifact (window.claude) pela API REST");
const end = html.lastIndexOf("\nboot();");
if (start < 0 || end < start) throw new Error("build-leitor: não achei o adaptador da API na página do pacote");
html = html.slice(0, start) + adaptador.trim() + "\n" + modulos + "\n" + html.slice(end);

const troca = (de, para) => {
  if (!html.includes(de)) throw new Error("build-leitor: texto não encontrado: " + de.slice(0, 60));
  html = html.split(de).join(para);
};
troca("<title>Analista de editais</title>", "<title>Leitor de Edital · Olimpo</title>");
troca(
  "O agente precisa do Claude neste visualizador. Abra o artefato no claude.ai para conversar e analisar novos editais.",
  "O agente usa a sua conta na nuvem do Olimpo. Entre com ela para conversar e analisar novos editais."
);
troca("A análise usa o Claude: abra o artefato no claude.ai para enviar editais.", "A análise usa o Claude pela sua conta na nuvem do Olimpo.");
troca("toast('O agente precisa do Claude neste visualizador')", "toast('O agente precisa da sua conta na nuvem do Olimpo')");

const out = join(root, "public/leitor-edital/index.html");
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, html);
console.log("leitor-edital: página gerada em public/leitor-edital/index.html");
