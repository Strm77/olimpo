/**
 * Ponte entre a Stefanini e o Leitor de Edital (menu "Editais" do robô).
 * As análises ficam na tabela leitor_edital do Supabase (RLS: cada pessoa vê só as suas);
 * aqui lemos um resumo delas para mostrar dentro dos projetos e abrimos o leitor já no edital certo.
 */
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export interface EditalResumo {
  orgao?: string;
  objeto?: string;
  modalidade?: string;
  numero?: string;
  valorTotal?: string;
  sessaoData?: string;
  sessaoHora?: string;
  criterio?: string;
  plataforma?: string;
  prazoExecucao?: string;
  garantia?: string;
}
export interface EditalRisco {
  titulo: string;
  detalhe?: string;
  fonte?: string;
  gravidade?: string;
}
export interface Edital {
  id: string;
  nome: string;
  status: "analisando" | "pronto" | "erro";
  criadoEm: string;
  nPaginas: number;
  resumo: EditalResumo;
  scores?: Record<string, { n?: number }>;
  riscos: EditalRisco[];
  decisao?: { v?: "participar" | "condicoes" | "descartar"; nota?: string; at?: number } | null;
}

/* mesmos pesos do score do Leitor (vendor/leitor-edital/web/index.html, const W) */
const W: Record<string, [number, string]> = {
  objeto: [25, "Aderência do objeto"],
  habilitacao: [25, "Habilitação atendida"],
  financeiro: [20, "Viabilidade financeira"],
  prazos: [10, "Prazos factíveis"],
  riscos: [10, "Riscos contratuais"],
  competitividade: [10, "Competitividade"],
};
export const SCORE_PARTS = W;
export function editalScore(e: Pick<Edital, "scores">): number | null {
  if (!e.scores) return null;
  return Math.round(Object.keys(W).reduce((t, k) => t + (W[k][0] * Math.max(0, Math.min(100, Number(e.scores?.[k]?.n) || 0))) / 100, 0));
}
export function recommendation(score: number | null) {
  if (score == null) return { label: "Aguardando análise", color: "#a3a3a3" };
  if (score >= 75) return { label: "Participar", color: "#16a34a" };
  if (score >= 50) return { label: "Participar com condições", color: "#d97706" };
  return { label: "Descartar", color: "#dc2626" };
}
export const DECISAO: Record<string, { label: string; color: string }> = {
  participar: { label: "Participar", color: "#16a34a" },
  condicoes: { label: "Com condições", color: "#d97706" },
  descartar: { label: "Descartar", color: "#dc2626" },
};

type Row = {
  id: string;
  nome: string;
  status: Edital["status"];
  criado_em: string;
  n_paginas: number;
  decisao: Edital["decisao"];
  analise: { a?: { resumo?: EditalResumo; scores?: Edital["scores"]; riscos?: EditalRisco[] } } | null;
};
const fromRow = (r: Row): Edital => ({
  id: r.id,
  nome: r.nome || "Edital sem nome",
  status: r.status,
  criadoEm: r.criado_em,
  nPaginas: r.n_paginas,
  resumo: r.analise?.a?.resumo ?? {},
  scores: r.analise?.a?.scores,
  riscos: Array.isArray(r.analise?.a?.riscos) ? r.analise!.a!.riscos! : [],
  decisao: r.decisao,
});

/* cache simples, compartilhado entre as telas */
let cache: Edital[] | null = null;
let inflight: Promise<Edital[]> | null = null;
const listeners = new Set<() => void>();

async function fetchEditais(): Promise<Edital[]> {
  const { data: u } = await supabase.auth.getUser();
  if (!u?.user) throw new Error("sem-conta");
  const { data, error } = await supabase
    .from("leitor_edital")
    .select("id,nome,status,criado_em,n_paginas,decisao,analise")
    .order("criado_em", { ascending: false });
  if (error) throw error;
  return (data as Row[]).map(fromRow);
}

export function refreshEditais() {
  inflight ??= fetchEditais()
    .then((l) => {
      cache = l;
      listeners.forEach((f) => f());
      return l;
    })
    .finally(() => (inflight = null));
  return inflight;
}

/** lista das análises do Leitor (atualiza ao abrir e quando a janela volta ao foco) */
export function useEditais() {
  const [list, setList] = useState<Edital[] | null>(cache);
  const [error, setError] = useState<"" | "sem-conta" | "falhou">("");
  const [loading, setLoading] = useState(!cache);
  const load = useCallback(() => {
    setLoading(true);
    refreshEditais()
      .then(() => setError(""))
      .catch((e) => setError(e instanceof Error && e.message === "sem-conta" ? "sem-conta" : "falhou"))
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => {
    const on = () => setList(cache ? [...cache] : null);
    listeners.add(on);
    load();
    const focus = () => document.visibilityState === "visible" && load();
    window.addEventListener("focus", focus);
    document.addEventListener("visibilitychange", focus);
    return () => {
      listeners.delete(on);
      window.removeEventListener("focus", focus);
      document.removeEventListener("visibilitychange", focus);
    };
  }, [load]);
  return { editais: list ?? [], loaded: list !== null, loading, error, reload: load };
}

/* ---------- abrir o Leitor já no edital (ou para ler um novo e vincular ao projeto) ---------- */
export const MENU_EVENT = "olimpo:menu";
const PENDING = "olimpo:leitor-vincular";

export function openInLeitor(editalId?: string) {
  if (editalId) localStorage.setItem("edx-cur", JSON.stringify(editalId)); // o leitor abre no último edital escolhido
  window.dispatchEvent(new CustomEvent(MENU_EVENT, { detail: "orbital" }));
}

/** marca que o próximo edital lido no robô deve entrar neste projeto */
export function startReadingFor(projectId: number) {
  localStorage.setItem(PENDING, JSON.stringify({ projectId, at: new Date().toISOString() }));
  openInLeitor();
}
export function pendingFor(projectId: number): string | null {
  try {
    const p = JSON.parse(localStorage.getItem(PENDING) || "null");
    return p && p.projectId === projectId ? p.at : null;
  } catch {
    return null;
  }
}
export const clearPending = () => localStorage.removeItem(PENDING);

/** "R$ 1.284.500,00" → 1284500 */
export function parseMoney(s?: string): number {
  if (!s) return 0;
  const m = s.match(/[\d.]+,\d{2}|[\d.]+/);
  if (!m) return 0;
  const n = Number(m[0].replace(/\./g, "").replace(",", "."));
  return Number.isFinite(n) ? n : 0;
}

export function daysUntil(iso?: string) {
  if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return null;
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  const t = new Date();
  t.setHours(0, 0, 0, 0);
  return Math.round((+new Date(y, m - 1, d) - +t) / 86_400_000);
}
