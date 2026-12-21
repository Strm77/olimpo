import { useState } from "react";
import { load, usePersisted } from "@/lib/storage";

/* ======================= Fechamento do ano: só estrutura, tudo nasce vazio ======================= */
export type DealType = "New" | "Renew";
export type PipeStatus = "prospeccao" | "shortlist" | "negociacao" | "ganha" | "perdida";
export type Tier = "A" | "B" | "C";
export type AccountKind = "privada" | "governo";

export interface QuarterRow {
  goal: number | null;
  newV: number | null;
  renew: number | null;
}
/** pipeline do trimestre atual: um valor e o mês previsto */
export interface CurItem {
  id: number;
  client: string;
  project: string;
  type: DealType | "";
  status: PipeStatus | "";
  value: number | null;
  month: number | null; // 0..11
}
/** pipeline do próximo trimestre: um valor por mês do trimestre */
export interface NextItem {
  id: number;
  client: string;
  project: string;
  type: DealType | "";
  status: PipeStatus | "";
  monthly: [number | null, number | null, number | null];
}
export interface Account {
  id: number;
  client: string;
  tier: Tier | "";
  top10: boolean;
  target: boolean;
  state: string;
  kind: AccountKind | "";
  notes: string;
}
export interface Vacation {
  start: string;
  end: string;
}

export const PIPE_STATUS: Record<PipeStatus, { label: string; cls: string }> = {
  prospeccao: { label: "Prospecção", cls: "bg-[#f2f2ee] text-neutral-700" },
  shortlist: { label: "Short list", cls: "bg-[#C6BDFF] text-[#9B8CFF]" },
  negociacao: { label: "Em negociação", cls: "bg-ink text-acid" },
  ganha: { label: "Ganha", cls: "bg-acid text-ink" },
  perdida: { label: "Perdida", cls: "bg-red-100 text-red-700" },
};

export const UFS = ["AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG", "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO"];

const emptyQuarters = (): QuarterRow[] => Array.from({ length: 4 }, () => ({ goal: null, newV: null, renew: null }));

/**
 * prefix "fechamento" = menu Stefanini. O Stefanini 3 usa "stefanini3:fechamento" e, na primeira vez,
 * começa com uma cópia do que já estava preenchido no Stefanini.
 */
export function useFechamentoStore(prefix = "fechamento") {
  const seed = <T,>(k: string, empty: () => T) => () => (prefix === "fechamento" ? empty() : load<T>(`fechamento:${k}`, empty()));
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [currentQ, setCurrentQ] = useState(Math.floor(now.getMonth() / 3)); // 0 = Q1
  const [quarters, setQuarters] = usePersisted<QuarterRow[]>(`${prefix}:trimestres`, seed("trimestres", emptyQuarters));
  const [pipeCur, setPipeCur] = usePersisted<CurItem[]>(`${prefix}:pipeline-atual`, seed<CurItem[]>("pipeline-atual", () => []));
  const [pipeNext, setPipeNext] = usePersisted<NextItem[]>(`${prefix}:pipeline-proximo`, seed<NextItem[]>("pipeline-proximo", () => []));
  /** GAP do próximo trimestre quando ele cai no ano seguinte (ex.: estamos no Q4) */
  const [nextGap, setNextGap] = usePersisted<number | null>(`${prefix}:gap-proximo`, seed<number | null>("gap-proximo", () => null));
  const [accounts, setAccounts] = usePersisted<Account[]>(`${prefix}:contas`, seed<Account[]>("contas", () => []));
  const [vacations, setVacations] = usePersisted<Vacation[]>(
    `${prefix}:ferias`,
    seed<Vacation[]>("ferias", () => [
      { start: "", end: "" },
      { start: "", end: "" },
    ])
  );
  return { year, setYear, currentQ, setCurrentQ, quarters, setQuarters, pipeCur, setPipeCur, pipeNext, setPipeNext, nextGap, setNextGap, accounts, setAccounts, vacations, setVacations };
}
export type FechamentoStore = ReturnType<typeof useFechamentoStore>;
