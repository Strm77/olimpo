/**
 * Score de decisão. O agente dá as notas por dimensão (0 a 100, com justificativa);
 * o peso e a recomendação final são calculados aqui, por regra, para serem auditáveis.
 */
import type { ChaveScore, Edital, Status, SubScore } from "./types.js";

export const PESOS: Record<ChaveScore, { peso: number; label: string }> = {
  objeto: { peso: 25, label: "Aderência do objeto" },
  habilitacao: { peso: 25, label: "Habilitação atendida" },
  financeiro: { peso: 20, label: "Viabilidade financeira" },
  prazos: { peso: 10, label: "Prazos factíveis" },
  riscos: { peso: 10, label: "Riscos contratuais" },
  competitividade: { peso: 10, label: "Competitividade" },
};

const clamp = (n: number) => Math.max(0, Math.min(100, Number.isFinite(n) ? n : 0));

export function calcularScore(scores: Partial<Record<ChaveScore, SubScore>> | undefined): number | null {
  if (!scores) return null;
  let t = 0;
  for (const k of Object.keys(PESOS) as ChaveScore[]) t += (PESOS[k].peso * clamp(Number(scores[k]?.n))) / 100;
  return Math.round(t);
}

export type Recomendacao = { texto: string; nivel: "ok" | "warn" | "bad" | "na" };

/** Acima de 75: participar. 50 a 74: com condições. Abaixo de 50: descartar. */
export function recomendacao(score: number | null): Recomendacao {
  if (score == null) return { texto: "Aguardando análise", nivel: "na" };
  if (score >= 75) return { texto: "Participar", nivel: "ok" };
  if (score >= 50) return { texto: "Participar com condições", nivel: "warn" };
  return { texto: "Descartar", nivel: "bad" };
}

export const ROTULO_STATUS: Record<Status, string> = {
  ok: "Conforme",
  atencao: "Atenção",
  impeditivo: "Impeditivo",
  verificar: "Verificar",
  na: "Não se aplica",
};

/** Ordem do clique no status (interface). */
export const CICLO_STATUS: Status[] = ["verificar", "ok", "atencao", "impeditivo", "na"];

/** Itens de habilitação com o status efetivo (marcação manual tem prioridade sobre o agente). */
export function habilitacaoEfetiva(e: Edital) {
  const H = e.analysis.b?.habilitacao;
  const out: { frente: string; i: number; key: string; status: Status; exigencia: string }[] = [];
  if (!H) return out;
  for (const frente of ["juridica", "fiscal", "economica", "tecnica"] as const) {
    (H[frente] || []).forEach((it, i) => {
      const key = `hab.${frente}.${i}`;
      out.push({ frente, i, key, status: e.marks?.[key] || it.status, exigencia: it.exigencia });
    });
  }
  return out;
}

/** Converte "R$ 1.284.500,00" em 1284500. */
export function valorBRL(s: string | undefined): number {
  const n = parseFloat(String(s || "").replace(/[^\d,]/g, "").replace(",", "."));
  return Number.isFinite(n) ? n : 0;
}
