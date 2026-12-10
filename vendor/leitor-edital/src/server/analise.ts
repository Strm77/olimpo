/**
 * Pipeline de análise: 3 tarefas sobre o mesmo documento.
 * A roda primeiro (grava o cache do documento); B e C rodam em paralelo lendo do cache.
 * Cada bloco é independente: se um falhar, os outros ficam salvos.
 */
import { montarContexto, extrairJSON, blocoPerfil, TAREFA_A, TAREFA_B, TAREFA_C } from "../core/index.js";
import type { AnaliseA, AnaliseB, AnaliseC, Edital, Pagina } from "../core/index.js";
import { rodarAgente } from "./claude.js";

export type Etapa = "a" | "b" | "c";
export const ROTULO_ETAPA: Record<Etapa, string> = {
  a: "Ficha bate-pronto, score, riscos e prazos",
  b: "Habilitação nas 4 frentes e checklist",
  c: "Objeto, proposta, contrato, garantias e impugnação",
};

export async function analisarEdital(
  e: Edital,
  paginas: Pagina[],
  perfil: string,
  aoProgredir: (etapa: Etapa, estado: "run" | "ok" | "err", detalhe?: string) => Promise<void> | void,
): Promise<void> {
  const ctx = montarContexto(paginas);
  e.partial = ctx.parcial;
  let erroA = "";
  const tarefa = async (k: Etapa, prompt: string) => {
    await aoProgredir(k, "run");
    try {
      const texto = await rodarAgente({
        paginas,
        documento: ctx.texto,
        esforco: "high",
        mensagens: [{ role: "user", content: `${prompt}\n\n${blocoPerfil(perfil)}` }],
      });
      const json = extrairJSON(texto);
      if (k === "a") e.analysis.a = json as AnaliseA;
      if (k === "b") e.analysis.b = json as AnaliseB;
      if (k === "c") e.analysis.c = json as AnaliseC;
      await aoProgredir(k, "ok");
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (k === "a") erroA = msg;
      await aoProgredir(k, "err", msg);
    }
  };
  await tarefa("a", TAREFA_A);
  await Promise.all([tarefa("b", TAREFA_B), tarefa("c", TAREFA_C)]);
  e.status = e.analysis.a ? "pronto" : "erro";
  if (!e.analysis.a) e.err = `A ficha principal não foi gerada${erroA ? ` (${erroA})` : ""}. Tente refazer a análise.`;
}
