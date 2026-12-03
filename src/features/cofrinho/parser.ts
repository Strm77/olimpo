/**
 * Leitor de faturas em PDF (roda 100% no navegador com pdf.js).
 *
 * É heurístico: procura linhas no formato "data  descrição  valor", parcelas como
 * "3/10" ou "Parcela 3 de 10", o total da fatura, o vencimento, o banco e o final
 * do cartão. Cada banco monta o PDF de um jeito, então ajuste as regras abaixo
 * conforme as suas faturas reais.
 */
import { loadPdfJs } from "@/lib/pdf";
import { BANKS, categorize, dayInMonth, norm, type BankId, type Invoice, type InvoiceItem } from "./data";

const MONTHS: Record<string, number> = { jan: 1, fev: 2, mar: 3, abr: 4, mai: 5, jun: 6, jul: 7, ago: 8, set: 9, out: 10, nov: 11, dez: 12 };
const VALUE = /(-\s?)?(?:R\$\s?)?(-\s?)?(\d{1,3}(?:\.\d{3})*,\d{2})\s*(-)?$/;
const DATE_START = /^(\d{1,2})\s?(?:\/\s?(\d{1,2})(?:\/(\d{2,4}))?|\s?(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)[a-z]*\.?)\b\s*/i;
const SKIP = /(pagamento|pgto|credito de|crédito de|estorno|saldo anterior|total|encargos|juros|iof|limite|tarifa de anuidade isenta|valor minimo|valor mínimo)/i;

/** Extrai o texto do PDF agrupado em linhas (de cima para baixo) */
export async function pdfLines(file: File): Promise<string[]> {
  const pdfjs = await loadPdfJs();
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const lines: string[] = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const content = await page.getTextContent();
    const rows: { y: number; parts: { x: number; w: number; s: string }[] }[] = [];
    for (const it of content.items) {
      if (!("str" in it) || !it.str.trim()) continue;
      const x = it.transform[4];
      const y = it.transform[5];
      let row = rows.find((r) => Math.abs(r.y - y) < 3);
      if (!row) rows.push((row = { y, parts: [] }));
      row.parts.push({ x, w: it.width, s: it.str });
    }
    rows.sort((a, b) => b.y - a.y);
    for (const r of rows) {
      r.parts.sort((a, b) => a.x - b.x);
      let line = "";
      let end = -Infinity;
      for (const part of r.parts) {
        line += line && part.x - end > 2 ? "  " : "";
        line += part.s;
        end = part.x + part.w;
      }
      lines.push(line.replace(/\s{3,}/g, "  ").trim());
    }
  }
  return lines;
}

function findDate(text: string): { d: number; m: number; y?: number } | null {
  const full = text.match(/(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
  if (full) return { d: +full[1], m: +full[2], y: +full[3] < 100 ? 2000 + +full[3] : +full[3] };
  const named = text.match(/(\d{1,2})\s?(?:de\s)?(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)[a-z]*\.?(?:\s?(?:de\s)?(\d{4}))?/i);
  if (named) return { d: +named[1], m: MONTHS[named[2].toLowerCase()], y: named[3] ? +named[3] : undefined };
  return null;
}

const toNumber = (s: string) => Number(s.replace(/\./g, "").replace(",", "."));
const iso = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

export interface ParseResult {
  invoice: Omit<Invoice, "id">;
  warnings: string[];
}

export function parseInvoiceText(lines: string[], fileName: string, fallbackMonth: string): ParseResult {
  const warnings: string[] = [];
  const all = norm(lines.join("\n"));

  /* banco: pelo nome no texto ou no nome do arquivo */
  const where = `${all} ${norm(fileName)}`;
  const bank =
    (Object.entries(BANKS).find(([id, b]) => id !== "outro" && b.keys.some((k) => where.includes(norm(k))))?.[0] as BankId) ?? "outro";
  if (bank === "outro") warnings.push("Não reconheci o banco — escolha no cartão.");

  /* final do cartão */
  const last4 =
    lines.join(" ").match(/(?:final|terminad[oa] em|cart[aã]o\s*(?:n[º°o.]*)?)\s*[:\-]?\s*(?:[*•xX.\s]*)(\d{4})\b/i)?.[1] ??
    lines.join(" ").match(/[*•xX]{2,}[\s.]*(\d{4})\b/)?.[1] ??
    "0000";

  /* vencimento */
  let due: string | null = null;
  lines.forEach((l, i) => {
    if (due || !/venc/i.test(l)) return;
    const dt = findDate(l) ?? findDate(lines[i + 1] ?? "");
    if (dt) due = iso(dt.y ?? new Date().getFullYear(), dt.m, dt.d);
  });
  if (!due) {
    due = dayInMonth(fallbackMonth, 10);
    warnings.push("Vencimento não encontrado — usei o dia 10 do mês selecionado.");
  }
  const dueDate = due as string;
  const [dueY, dueM] = dueDate.split("-").map(Number);

  /* total da fatura */
  let total: number | null = null;
  lines.forEach((l, i) => {
    if (total !== null) return;
    if (/(total (da|desta|de sua) fatura|valor (total|da fatura)|total a pagar|fatura atual)/i.test(l)) {
      const m = l.match(/(\d{1,3}(?:\.\d{3})*,\d{2})/) ?? (lines[i + 1] ?? "").match(/(\d{1,3}(?:\.\d{3})*,\d{2})/);
      if (m) total = toNumber(m[1]);
    }
  });

  /* lançamentos */
  const items: InvoiceItem[] = [];
  let id = Date.now();
  for (const raw of lines) {
    const line = raw.trim();
    const dm = line.match(DATE_START);
    if (!dm) continue;
    const vm = line.match(VALUE);
    if (!vm) continue;
    const negative = Boolean(vm[1] || vm[2] || vm[4]);
    let description = line.slice(dm[0].length, line.length - vm[0].length).trim();
    if (!description || SKIP.test(description) || negative) continue;

    const day = +dm[1];
    const month = dm[2] ? +dm[2] : MONTHS[dm[4].slice(0, 3).toLowerCase()];
    if (!month || month > 12 || day > 31) continue;
    const year = dm[3] ? (+dm[3] < 100 ? 2000 + +dm[3] : +dm[3]) : month > dueM ? dueY - 1 : dueY;

    /* parcela: "3/10", "03 de 10", "Parc 3/10", "Parcela 3 de 10" */
    let installment: InvoiceItem["installment"];
    const pm = description.match(/(?:parc(?:ela)?\.?\s*)?\b(\d{1,2})\s?(?:\/|de)\s?(\d{1,2})\b\s*$/i);
    if (pm && +pm[2] > 1 && +pm[2] <= 48 && +pm[1] >= 1 && +pm[1] <= +pm[2]) {
      installment = { n: +pm[1], of: +pm[2] };
      description = description.slice(0, pm.index).replace(/[\s\-–]+$/, "").trim();
    }
    description = description.replace(/\s{2,}/g, " ");
    items.push({ id: id++, date: iso(year, month, day), description, amount: toNumber(vm[3]), category: categorize(description), installment });
  }

  if (!items.length) warnings.push("Nenhum lançamento encontrado neste PDF.");
  const sum = Math.round(items.reduce((a, i) => a + i.amount, 0) * 100) / 100;
  if (total === null) {
    total = sum;
    if (items.length) warnings.push("Total não encontrado — somei os lançamentos.");
  }

  return { invoice: { bank, last4, due: dueDate, total: total as number, items, fileName }, warnings };
}

export async function readInvoicePdf(file: File, fallbackMonth: string) {
  const lines = await pdfLines(file);
  return parseInvoiceText(lines, file.name, fallbackMonth);
}
