/**
 * pdf.js compartilhado (faturas do Cofrinho e editais do Leitor de Edital).
 * O worker roda no mesmo processo da página: o app é um arquivo único
 * e o claude.ai não deixa a página carregar workers externos.
 */
let loading: Promise<typeof import("pdfjs-dist")> | null = null;

export function loadPdfJs() {
  if (!loading) {
    loading = (async () => {
      const worker = await import("pdfjs-dist/build/pdf.worker.min.mjs");
      (globalThis as unknown as { pdfjsWorker: unknown }).pdfjsWorker = worker;
      return await import("pdfjs-dist");
    })();
  }
  return loading;
}
