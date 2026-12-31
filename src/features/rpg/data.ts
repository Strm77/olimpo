/**
 * Classes RPG 16-bit (V1) da jornada de XP das Metas 2027.
 * Um único XP: Jornada (água e treinos) + Metas (hábitos, check-ins, ações, experiências, provas, plano do mês).
 * Classe, ajuste manual e valores de XP ficam salvos (usePersisted → banco do Olimpo);
 * nível, estágio e itens desbloqueados são sempre calculados do XP (não há cópia que possa divergir).
 */
import { useMemo } from "react";
import classesJson from "../../../public/classes/classes.json";
import { usePersisted } from "@/lib/storage";
import type { MetasStore, Acao } from "@/features/metas/data";
import type { Task } from "@/features/tarefas/TaskBlocks";

export type Slot = "cabeca" | "ombros" | "traje" | "capa" | "pes" | "arma" | "secundaria";
export const SLOTS: Slot[] = ["traje", "pes", "arma", "ombros", "secundaria", "capa", "cabeca"];
export const SLOT_NOME: Record<Slot, string> = { cabeca: "Cabeça", ombros: "Ombros", traje: "Traje", capa: "Capa", pes: "Pés", arma: "Arma", secundaria: "Secundária" };

export interface Estagio {
  nivel: number;
  titulo: string;
  raridade: string;
  sprite: string;
  itens: Partial<Record<Slot, string>>;
}
export interface Classe {
  id: string;
  nome: string;
  mascote: { nome: string; sprite: string };
  estagios: Estagio[];
}
export const CLASSES = (classesJson as { classes: Classe[] }).classes;
export const ESTAGIOS = [1, 5, 10, 20];
export const NIVEL_CLASSE = 5;
/** recruta sem classe (níveis 1–4) */
export const RECRUTA_SPRITE = "sprites/guerreiro-nv01.png";
export const img = (p: string) => `classes/${p}`;
export const classeById = (id?: string | null) => CLASSES.find((c) => c.id === id);

/* ---------- XP ---------- */
export interface XpValores {
  habito: number; // cada dia marcado num hábito (inclui sessões de idiomas)
  checkin: number;
  acao: number; // ação imediata concluída
  experiencia: number;
  prova: number;
  planoItem: number;
}
export interface Personagem {
  classeId: string | null;
  /** XP somado ou tirado à mão (ajuste) */
  ajuste: number;
  /** curva: XP para chegar ao nível L = fator × L × (L − 1) */
  fator: number;
  valores: XpValores;
}
export const DEFAULT_PERSONAGEM: Personagem = {
  classeId: null,
  ajuste: 0,
  fator: 25,
  valores: { habito: 5, checkin: 15, acao: 10, experiencia: 25, prova: 50, planoItem: 5 },
};

export const xpParaNivel = (L: number, fator: number) => fator * L * (L - 1);
export function nivelDe(xp: number, fator: number) {
  let L = 1;
  while (xpParaNivel(L + 1, fator) <= xp && L < 99) L++;
  const base = xpParaNivel(L, fator);
  const prox = xpParaNivel(L + 1, fator);
  return { n: L, atual: xp - base, falta: prox - xp, passo: prox - base, pct: ((xp - base) / (prox - base)) * 100, base, prox };
}

/** contagens das Metas que viram XP (calculadas lá, passadas para cá) */
export interface FontesMetas {
  habitos: number;
  checkins: number;
  acoes: number;
  experiencias: number;
  provas: number;
  planoItens: number;
}
export function calcularXp(jornadaXp: number, m: FontesMetas, p: Personagem) {
  const v = { ...DEFAULT_PERSONAGEM.valores, ...p.valores };
  const partes = {
    jornada: jornadaXp,
    habitos: m.habitos * v.habito,
    checkins: m.checkins * v.checkin,
    acoes: m.acoes * v.acao,
    experiencias: m.experiencias * v.experiencia,
    provas: m.provas * v.prova,
    plano: m.planoItens * v.planoItem,
    ajuste: p.ajuste,
  };
  const total = Math.max(0, Object.values(partes).reduce((a, b) => a + b, 0));
  return { total, partes };
}

/* ---------- estágio e itens ---------- */
export function estagioDe(c: Classe | undefined, nivel: number) {
  if (!c) return null;
  const atual = [...c.estagios].reverse().find((e) => e.nivel <= nivel) ?? c.estagios[0];
  const prox = c.estagios.find((e) => e.nivel > nivel) ?? null;
  return { atual, prox };
}
export const itensDe = (e: Estagio) => SLOTS.filter((s) => e.itens[s]).map((s) => ({ slot: s, src: e.itens[s]! }));

/** itens do próximo estágio liberados peça a peça conforme o XP avança entre os dois estágios */
export function progressoItens(c: Classe | undefined, xp: number, fator: number) {
  const lv = nivelDe(xp, fator);
  const st = estagioDe(c, lv.n);
  if (!c || !st) return null;
  if (!st.prox) return { ...st, liberados: [] as ReturnType<typeof itensDe>, travados: [] as ReturnType<typeof itensDe>, frac: 1 };
  const de = xpParaNivel(st.atual.nivel, fator);
  const ate = xpParaNivel(st.prox.nivel, fator);
  const frac = Math.max(0, Math.min(1, (xp - de) / (ate - de)));
  const todos = itensDe(st.prox);
  const n = Math.floor(frac * todos.length);
  return { ...st, liberados: todos.slice(0, n), travados: todos.slice(n), frac };
}

export function usePersonagem() {
  const [raw, setPersonagem] = usePersisted<Personagem>("rpg:personagem", DEFAULT_PERSONAGEM);
  const personagem = useMemo(() => ({ ...DEFAULT_PERSONAGEM, ...raw, valores: { ...DEFAULT_PERSONAGEM.valores, ...(raw?.valores ?? {}) } }), [raw]);
  return { personagem, setPersonagem };
}
export type PersonagemStore = ReturnType<typeof usePersonagem>;

/* ---------- contagens das Metas (lidas das próprias metas e das tarefas, sem cópia) ---------- */
const acaoFeita = (ac: Acao, tasks: Task[]) => (ac.taskId != null ? (tasks.find((t) => t.id === ac.taskId)?.done ?? ac.done) : ac.done);
export function fontesDasMetas(store: MetasStore, tasks: Task[]): FontesMetas {
  let habitos = 0;
  let acoes = 0;
  for (const a of store.areas) {
    const grupos = [{ habitos: a.habitos, acoes: a.acoes }, ...(a.extras ?? [])];
    for (const g of grupos) {
      habitos += g.habitos.reduce((s, h) => s + h.feitos.length, 0);
      acoes += g.acoes.filter((ac) => acaoFeita(ac, tasks)).length;
    }
  }
  return {
    habitos,
    acoes,
    checkins: store.checkins.length,
    experiencias: store.experiencias.filter((e) => e.feita).length,
    provas: store.provas.filter((p) => p.feita).length,
    planoItens: Object.values(store.planos).reduce((s, p) => s + p.itens.filter((i) => i.done).length, 0),
  };
}

/** XP e nível únicos do Olimpo: o mesmo valor aparece em Metas, Jornada, Home e painel */
export function useXpOlimpo(jornadaXp: number, metas: MetasStore, tasks: Task[], pers: PersonagemStore) {
  const fontes = useMemo(() => fontesDasMetas(metas, tasks), [metas, tasks]);
  const p = pers.personagem;
  return useMemo(() => {
    const xp = calcularXp(jornadaXp, fontes, p);
    const lv = nivelDe(xp.total, p.fator);
    const classe = lv.n >= NIVEL_CLASSE ? classeById(p.classeId) : undefined;
    return { ...xp, fontes, lv, classe, personagem: p, setPersonagem: pers.setPersonagem };
  }, [jornadaXp, fontes, p, pers.setPersonagem]);
}
export type XpOlimpo = ReturnType<typeof useXpOlimpo>;
