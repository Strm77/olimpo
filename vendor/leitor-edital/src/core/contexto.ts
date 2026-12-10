/**
 * Monta o texto do edital que vai para o agente e as duas ferramentas de leitura.
 *
 * Documento curto (até LIMITE_INTEGRAL caracteres): vai inteiro.
 * Documento longo: vai o início e o agente consulta o restante com `buscar` e `ler_paginas`.
 * Assim o agente nunca "inventa" o que não leu: ele busca.
 */
import type { Pagina } from "./types.js";

export const LIMITE_INTEGRAL = 110_000;
export const LIMITE_INICIO = 60_000;

const marca = (p: Pagina) => `[[p.${p.n} · ${p.file}]]\n${p.text}`;

export function montarContexto(paginas: Pagina[]): { texto: string; parcial: boolean } {
  const blocos = paginas.map(marca);
  const inteiro = blocos.join("\n\n");
  if (inteiro.length <= LIMITE_INTEGRAL) return { texto: inteiro, parcial: false };
  let t = "";
  let i = 0;
  while (i < blocos.length && t.length + blocos[i].length < LIMITE_INICIO) t += blocos[i++] + "\n\n";
  return {
    texto:
      t +
      `\n[O documento continua até a p.${paginas.length}. Use as ferramentas buscar e ler_paginas para consultar o restante antes de concluir.]`,
    parcial: true,
  };
}

const normalizar = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Busca sem acento e sem caixa; devolve até 10 trechos com a página. */
export function buscar(paginas: Pagina[], termo: string): string {
  const q = normalizar(termo || "");
  if (!q) return "termo vazio";
  const hits: string[] = [];
  for (const p of paginas) {
    const t = normalizar(p.text);
    let i = t.indexOf(q);
    while (i > -1 && hits.length < 10) {
      hits.push(`p.${p.n}: …${p.text.slice(Math.max(0, i - 220), i + 260)}…`);
      i = t.indexOf(q, i + q.length + 200);
    }
    if (hits.length >= 10) break;
  }
  return hits.length ? hits.join("\n\n") : `Nada encontrado para "${termo}".`;
}

/** Lê no máximo 6 páginas por chamada, até 7.000 caracteres cada. */
export function lerPaginas(paginas: Pagina[], de: number, ate?: number): string {
  const ini = Math.max(1, Math.floor(de) || 1);
  const fim = Math.min(paginas.length, Math.max(ini, Math.floor(ate ?? ini)), ini + 5);
  const sel = paginas.slice(ini - 1, fim);
  return sel.length ? sel.map((p) => `[[p.${p.n} · ${p.file}]]\n${p.text.slice(0, 7000)}`).join("\n\n") : "Página inexistente.";
}

/** Extrai o número da página de uma fonte como "p. 4, item 8.5". */
export const paginaDaFonte = (f: string | undefined): number | null => {
  const m = /p\.?\s*(\d{1,4})/i.exec(f || "");
  return m ? +m[1] : null;
};
