/**
 * Extração de texto por página com pdf.js (mesma lógica do protótipo, agora no servidor).
 * PDFs escaneados (só imagem) retornam páginas vazias: a rota recusa quando quase não há texto.
 */
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import type { Pagina } from "../core/index.js";

interface ItemTexto {
  str: string;
  transform?: number[];
}

export async function extrairPaginas(arquivos: { nome: string; dados: Uint8Array }[]): Promise<Pagina[]> {
  const out: Pagina[] = [];
  for (const f of arquivos) {
    const doc = await getDocument({ data: f.dados, useSystemFonts: true, isEvalSupported: false }).promise;
    for (let i = 1; i <= doc.numPages; i++) {
      const pg = await doc.getPage(i);
      const tc = await pg.getTextContent();
      let s = "";
      let y: number | null = null;
      for (const raw of tc.items) {
        const it = raw as ItemTexto;
        if (typeof it.str !== "string") continue;
        const yy: number | null = it.transform ? it.transform[5] : y;
        if (y !== null && yy !== null && Math.abs(yy - y) > 2) s += "\n";
        else if (s && !s.endsWith(" ")) s += " ";
        s += it.str;
        y = yy;
      }
      out.push({ n: out.length + 1, file: f.nome, text: s.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim() });
    }
    await doc.destroy();
  }
  return out;
}

export const temTexto = (p: Pagina[]) => p.reduce((t, x) => t + x.text.length, 0) >= 300;
