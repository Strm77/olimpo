/**
 * Prazos calculados por REGRA (nunca pelo modelo de linguagem).
 * Erro de prazo elimina a empresa; por isso o cálculo é determinístico e testado.
 *
 * Considera fins de semana e feriados nacionais (fixos + móveis a partir da Páscoa:
 * Carnaval seg/ter, Sexta-feira Santa, Corpus Christi). Feriados estaduais e municipais
 * NÃO entram: passe-os em `extras` (formato AAAA-MM-DD) quando o órgão estiver em praça com feriado local.
 */
import type { Edital, PrazoExtraido } from "./types.js";

const pad = (n: number) => String(n).padStart(2, "0");

/** Data local em AAAA-MM-DD (nunca use toISOString: ela converte para UTC). */
export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Converte "AAAA-MM-DD" em Date local (meia-noite). Retorna null se inválido. */
export function parseData(s: string | undefined | null): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || "");
  return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
}

export const hoje = () => {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
};

/** Domingo de Páscoa (algoritmo de Meeus/Jones/Butcher). */
export function pascoa(ano: number): Date {
  const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(ano, mes - 1, dia);
}

const cache = new Map<number, Set<string>>();

/** Feriados nacionais do ano (inclui Carnaval, ponto facultativo federal que suspende expediente na maioria dos órgãos). */
export function feriadosNacionais(ano: number): Set<string> {
  const hit = cache.get(ano);
  if (hit) return hit;
  const s = new Set(["01-01", "04-21", "05-01", "09-07", "10-12", "11-02", "11-15", "11-20", "12-25"].map((x) => `${ano}-${x}`));
  const p = pascoa(ano);
  for (const off of [-48, -47, -2, 60]) {
    const d = new Date(p);
    d.setDate(d.getDate() + off);
    s.add(ymd(d));
  }
  cache.set(ano, s);
  return s;
}

export function diaUtil(d: Date, extras: string[] = []): boolean {
  const dow = d.getDay();
  if (dow === 0 || dow === 6) return false;
  const k = ymd(d);
  return !feriadosNacionais(d.getFullYear()).has(k) && !extras.includes(k);
}

/** Soma (n>0) ou subtrai (n<0) dias úteis. */
export function somarDiasUteis(d: Date, n: number, extras: string[] = []): Date {
  const r = new Date(d);
  const passo = n < 0 ? -1 : 1;
  let c = 0;
  while (c < Math.abs(n)) {
    r.setDate(r.getDate() + passo);
    if (diaUtil(r, extras)) c++;
  }
  return r;
}

export const diasCorridos = (a: Date, b: Date) => Math.round((b.getTime() - a.getTime()) / 864e5);

/**
 * Art. 164 da Lei 14.133/2021: impugnação e pedido de esclarecimento até 3 dias úteis
 * antes da data de abertura do certame.
 */
export function limiteImpugnacao(sessao: Date, extras: string[] = []): Date {
  return somarDiasUteis(sessao, -3, extras);
}

export interface PrazoCalculado extends PrazoExtraido {
  d: Date | null;
  rule?: boolean;
}

/** Junta os prazos lidos pelo agente com os calculados por regra. */
export function linhaDoTempo(e: Edital, extras: string[] = []): PrazoCalculado[] {
  const A = e.analysis.a;
  if (!A) return [];
  const out: PrazoCalculado[] = (A.prazos || []).map((p) => ({ ...p, d: parseData(p.data) }));
  const s = parseData(A.resumo?.sessaoData);
  if (s) {
    out.push({
      evento: "Limite para impugnação e esclarecimento",
      data: ymd(limiteImpugnacao(s, extras)),
      hora: "",
      d: limiteImpugnacao(s, extras),
      fonte: "Lei 14.133, art. 164",
      obs: "3 dias úteis antes da sessão, descontados fins de semana e feriados nacionais.",
      rule: true,
    });
  }
  return out;
}

/** Prazo fatal = próximo prazo datado, futuro, que não seja a própria sessão. */
export function prazoFatal(e: Edital, ref = hoje(), extras: string[] = []): PrazoCalculado | undefined {
  const s = parseData(e.analysis.a?.resumo?.sessaoData);
  return linhaDoTempo(e, extras)
    .filter((p) => p.d && p.d >= ref && !(s && p.d.getTime() === s.getTime()))
    .sort((a, b) => a.d!.getTime() - b.d!.getTime())[0];
}
