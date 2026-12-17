/**
 * Regras puras das tarefas (sem React): prazo, texto relativo, tamanho do bloco, ordenação e números por área.
 * Usadas pelo menu Atividades (tarefas em blocos) e reaproveitáveis nos outros menus.
 * Datas sempre em horário local, comparando só o dia (sem horas), para "hoje" e "amanhã" não errarem à noite.
 */
import type { Task, TaskGroup } from "./TaskBlocks";

export type Prio = "alta" | "media" | "baixa";
export type BlockSize = "xl" | "l" | "m" | "s";
export type SortMode = "urgencia" | "prioridade";
/** tarefa como a tela usa: prioridade sempre definida (o prazo pode faltar em tarefas antigas) */
export type NTask = Task & { prio: Prio };

const PRIO_ORDER: Record<Prio, number> = { alta: 0, media: 1, baixa: 2 };
const DIAS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const pad = (n: number) => String(n).padStart(2, "0");

/** preenche só para exibir o que falta em tarefas antigas; não grava nada */
export function normalizeTask(t: Task): NTask {
  const prio: Prio = t.prio === "alta" || t.prio === "baixa" || t.prio === "media" ? t.prio : "media";
  return { ...t, prio };
}

/** meia-noite local do dia */
export const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
/** "YYYY-MM-DD" em horário local */
export const toYmd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** lê "YYYY-MM-DD" como data local (new Date("2026-12-18") seria UTC) */
export function parseYmd(s?: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s ?? "");
  if (!m) return null;
  const d = new Date(+m[1], +m[2] - 1, +m[3]);
  return d.getMonth() === +m[2] - 1 ? d : null;
}
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

/** dias até o prazo (negativo = atrasada); null quando não há prazo */
export function daysUntil(due: string | undefined, today: Date = new Date()): number | null {
  const d = parseYmd(due);
  if (!d) return null;
  return Math.round((d.getTime() - startOfDay(today).getTime()) / 864e5);
}

/** texto relativo: "vence hoje", "em 3 dias", "atrasada há 2 dias"... */
export function relDue(due: string | undefined, today: Date = new Date()): string {
  const n = daysUntil(due, today);
  if (n === null) return "sem prazo definido";
  if (n < -1) return `atrasada há ${-n} dias`;
  if (n === -1) return "atrasada desde ontem";
  if (n === 0) return "vence hoje";
  if (n === 1) return "vence amanhã";
  if (n <= 6) return `em ${n} dias`;
  if (n <= 13) return "em 1 semana";
  if (n < 60) return `em ${Math.floor(n / 7)} semanas`;
  return `em ${Math.floor(n / 30)} meses`;
}

/** "vence sex, 18/12" */
export function longDue(due: string | undefined): string {
  const d = parseYmd(due);
  if (!d) return "sem prazo definido";
  return `vence ${DIAS[d.getDay()]}, ${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;
}

/** partes do prazo para o canto do bloco: "18" e "SEX · DEZ" */
export function dueParts(due: string | undefined): { day: string; sub: string } | null {
  const d = parseYmd(due);
  if (!d) return null;
  return { day: String(d.getDate()), sub: `${DIAS[d.getDay()]} · ${MESES[d.getMonth()]}`.toUpperCase() };
}

export const isLate = (t: Task, today: Date = new Date()) => !t.done && (daysUntil(t.due, today) ?? 0) < 0;

/** tamanho do bloco pela urgência */
export function blockSize(t: Task, today: Date = new Date()): BlockSize {
  const { prio } = normalizeTask(t);
  const n = daysUntil(t.due, today);
  if (n !== null && (n < 0 || (prio === "alta" && n <= 1))) return "xl";
  if (prio === "alta" || (n !== null && n <= 2)) return "l";
  if (prio === "media") return "m";
  return "s";
}

/** urgência: prazo (atrasadas primeiro), empate por prioridade, sem prazo no fim. prioridade: prioridade, depois prazo */
export function sortByUrgency<T extends Task>(tasks: T[], mode: SortMode = "urgencia", today: Date = new Date()): T[] {
  const due = (t: Task) => daysUntil(t.due, today) ?? Number.POSITIVE_INFINITY;
  const pr = (t: Task) => PRIO_ORDER[normalizeTask(t).prio];
  return [...tasks].sort((a, b) => {
    const byDue = due(a) === due(b) ? 0 : due(a) < due(b) ? -1 : 1;
    const byPrio = pr(a) - pr(b);
    const first = mode === "prioridade" ? byPrio || byDue : byDue || byPrio;
    return first || a.id - b.id;
  });
}

export interface AreaStats {
  total: number;
  feitas: number;
  ativas: number;
  atrasadas: number;
  /** tarefa ativa mais urgente (com prazo, se houver) */
  proxima: Task | null;
  pct: number;
}
export function areaStats(tasks: Task[], group: TaskGroup, today: Date = new Date()): AreaStats {
  const list = tasks.filter((t) => t.group === group);
  const ativasL = list.filter((t) => !t.done);
  const feitas = list.length - ativasL.length;
  return {
    total: list.length,
    feitas,
    ativas: ativasL.length,
    atrasadas: ativasL.filter((t) => isLate(t, today)).length,
    proxima: sortByUrgency(ativasL, "urgencia", today)[0] ?? null,
    pct: list.length ? Math.round((feitas / list.length) * 100) : 0,
  };
}

/** adiar: atrasada conta a partir de hoje; senão, a partir do prazo atual */
export function postpone(due: string | undefined, days: number, today: Date = new Date()): string {
  const d = parseYmd(due);
  const base = !d || d < startOfDay(today) ? startOfDay(today) : d;
  return toYmd(addDays(base, days));
}
/** +1 mês mantendo o dia (31/01 -> 28/02) */
export function postponeMonth(due: string | undefined, today: Date = new Date()): string {
  const d = parseYmd(due);
  const base = !d || d < startOfDay(today) ? startOfDay(today) : d;
  const last = new Date(base.getFullYear(), base.getMonth() + 2, 0).getDate();
  return toYmd(new Date(base.getFullYear(), base.getMonth() + 1, Math.min(base.getDate(), last)));
}

/** próximo id numérico único (as tarefas antigas usam Date.now()) */
export const nextTaskId = (tasks: Task[]) => Math.max(Date.now(), ...tasks.map((t) => t.id + 1));
