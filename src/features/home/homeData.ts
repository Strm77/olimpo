/**
 * Dados da Home, calculados a partir do que já existe nos módulos (tarefas, CRM do Stefanini, Shark).
 * Nada aqui é inventado: se não há registro, a seção mostra um estado vazio.
 * A Home não mostra dados financeiros pessoais (Cofrinho).
 */
import type { SharkStore } from "@/features/shark/Shark";
import { artName, controlSummary, isDone, stageLabel } from "@/features/shark/data";
import type { CrmStore } from "@/features/stefanini2/crm/store";
import { clientName as cName, isActOpen, isInAnalysis, isOpenOpp, isProject, type Activity } from "@/features/stefanini2/crm/model";
import { soldIn } from "@/features/stefanini3/vendas";
import type { Task, TaskGroup } from "@/features/tarefas/TaskBlocks";
import { addDays, daysUntil, isLate, parseYmd, toYmd } from "@/features/tarefas/logic";

const clientName = (list: CrmStore["clients"], id?: string) => (id ? cName(list.find((c) => c.id === id)) : "");

/* ---------------- para onde um item leva ---------------- */
export type GoTarget =
  | { t: "tarefas" }
  | { t: "shark"; id?: number }
  | { t: "crm-cliente"; id: string }
  | { t: "crm-negocio"; id: string }
  | { t: "crm-atividades" }
  | { t: "crm" };

/** módulo de origem de uma tarefa (tarefa normal → Tarefas; atividade do CRM → ficha no Stefanini) */
export function taskTarget(t: Task, crm: CrmStore, shark?: Pick<SharkStore, "arts">): GoTarget {
  if (t.artId != null) return { t: "shark", id: shark?.arts.find((a) => a.id === t.artId)?.clientId };
  if (!t.crmId) return { t: "tarefas" };
  const a = crm.activities.find((x) => x.id === t.crmId);
  if (a?.dealId) return { t: "crm-negocio", id: a.dealId };
  if (a?.clientId) return { t: "crm-cliente", id: a.clientId };
  return { t: "crm-atividades" };
}

/* ---------------- Meu Dia ---------------- */
export type DayFilter = "todas" | "hoje" | "amanha" | "proximas" | "atrasadas" | "semprazo";
export const DAY_FILTERS: { id: DayFilter; label: string }[] = [
  { id: "todas", label: "Todas" },
  { id: "hoje", label: "Hoje" },
  { id: "amanha", label: "Amanhã" },
  { id: "proximas", label: "Próximas" },
  { id: "atrasadas", label: "Atrasadas" },
  { id: "semprazo", label: "Sem prazo" },
];
export function matchesDay(t: Task, f: DayFilter, now = new Date()) {
  const d = daysUntil(t.due, now);
  if (f === "hoje") return d === 0;
  if (f === "amanha") return d === 1;
  if (f === "proximas") return d !== null && d > 0 && d <= 14;
  if (f === "atrasadas") return d !== null && d < 0;
  if (f === "semprazo") return d === null;
  return true;
}
const PRIO_W = { alta: 0, media: 1, baixa: 2 } as const;
/** prioridade de execução: atrasadas, depois hoje, depois por prioridade e prazo; sem prazo por último */
export function byPriority(a: Task, b: Task, now = new Date()) {
  const da = daysUntil(a.due, now);
  const db = daysUntil(b.due, now);
  const bucket = (d: number | null) => (d === null ? 3 : d < 0 ? 0 : d === 0 ? 1 : 2);
  return (
    bucket(da) - bucket(db) ||
    PRIO_W[a.prio ?? "media"] - PRIO_W[b.prio ?? "media"] ||
    (da ?? 9999) - (db ?? 9999) ||
    a.text.localeCompare(b.text)
  );
}
export function dayStats(tasks: Task[], now = new Date()) {
  const open = tasks.filter((t) => !t.done);
  const ymd = toYmd(now);
  return {
    pendentes: open.length,
    concluidasHoje: tasks.filter((t) => t.done && t.doneAt && toYmd(new Date(t.doneAt)) === ymd).length,
    atrasadas: open.filter((t) => isLate(t, now)).length,
    hoje: open.filter((t) => daysUntil(t.due, now) === 0).length,
    amanha: open.filter((t) => daysUntil(t.due, now) === 1).length,
    semPrazo: open.filter((t) => !t.due).length,
  };
}

/* ---------------- Agenda ---------------- */
export type AgendaKind = "tarefa" | "reuniao" | "entrega" | "prazo" | "fechamento";
export const AGENDA_KIND: Record<AgendaKind, string> = {
  tarefa: "Tarefa",
  reuniao: "Compromisso",
  entrega: "Entrega",
  prazo: "Prazo de projeto",
  fechamento: "Fechamento previsto",
};
export interface AgendaItem {
  id: string;
  date: string;
  hora?: string;
  title: string;
  sub: string;
  kind: AgendaKind;
  area: TaskGroup;
  late: boolean;
  go: GoTarget;
}
const MEETING = new Set(["Reunião", "Compromisso", "Visita", "Ligação"]);

/** tudo que tem data: tarefas, atividades do CRM, entregas do Shark, prazos de projetos e fechamentos previstos */
export function buildAgenda(tasks: Task[], crm: CrmStore, shark: SharkStore, horizon = 14, now = new Date()): AgendaItem[] {
  const out: AgendaItem[] = [];
  const within = (date: string) => {
    const d = daysUntil(date, now);
    return d !== null && d <= horizon;
  };
  const late = (date: string) => (daysUntil(date, now) ?? 0) < 0;
  for (const t of tasks) {
    if (t.done || !t.due || t.crmId || t.artId != null || !within(t.due)) continue; // CRM e artes entram abaixo, pelo próprio registro
    out.push({ id: `t${t.id}`, date: t.due, title: t.text, sub: "Tarefa", kind: "tarefa", area: t.group, late: late(t.due), go: { t: "tarefas" } });
  }
  for (const a of crm.activities) {
    if (!isActOpen(a) || !a.vencimento || !within(a.vencimento)) continue;
    out.push({
      id: `c${a.id}`,
      date: a.vencimento,
      hora: a.hora || undefined,
      title: a.titulo,
      sub: [a.tipo, a.clientId ? clientName(crm.clients, a.clientId) : ""].filter(Boolean).join(" · "),
      kind: MEETING.has(a.tipo) ? "reuniao" : "tarefa",
      area: "stefanini",
      late: late(a.vencimento),
      go: actTarget(a),
    });
  }
  for (const a of shark.arts) {
    if (isDone(a) || !a.deadline || !within(a.deadline)) continue;
    const c = shark.clients.find((x) => x.id === a.clientId);
    out.push({
      id: `a${a.id}`,
      date: a.deadline,
      title: `${artName(a)}${a.title ? ` · ${a.title}` : ""}`,
      sub: [c?.name, stageLabel(a.status)].filter(Boolean).join(" · "),
      kind: "entrega",
      area: "shark",
      late: late(a.deadline),
      go: { t: "shark", id: a.clientId },
    });
  }
  for (const d of crm.deals) {
    if (isProject(d) && isInAnalysis(d) && d.prazo && within(d.prazo))
      out.push({ id: `p${d.id}`, date: d.prazo, title: d.nome, sub: clientName(crm.clients, d.clientId), kind: "prazo", area: "stefanini", late: late(d.prazo), go: { t: "crm-negocio", id: d.id } });
    const fp = d.opp?.fechamentoPrevisto;
    if (isOpenOpp(d) && fp && within(fp) && !late(fp))
      out.push({ id: `f${d.id}`, date: fp, title: d.opp!.nome || d.nome, sub: clientName(crm.clients, d.clientId), kind: "fechamento", area: "stefanini", late: false, go: { t: "crm-negocio", id: d.id } });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || (a.hora ?? "99").localeCompare(b.hora ?? "99") || a.title.localeCompare(b.title));
}
export const actTarget = (a: Activity): GoTarget => (a.dealId ? { t: "crm-negocio", id: a.dealId } : a.clientId ? { t: "crm-cliente", id: a.clientId } : { t: "crm-atividades" });

/* ---------------- Shark ---------------- */
export interface SharkCard {
  id: number;
  name: string;
  color: string;
  stage: string;
  arts: number;
  open: number;
  review: number;
  pct: number | null;
  progress: string;
  next?: { date: string; label: string };
  lateCount: number;
  status: { label: string; tone: "late" | "ok" | "idle" };
}
export function sharkCards(shark: SharkStore, now = new Date()): SharkCard[] {
  return shark.clients
    .map((c) => {
      const arts = shark.arts.filter((a) => a.clientId === c.id);
      const open = arts.filter((a) => !isDone(a));
      const withDeadline = open.filter((a) => a.deadline).sort((a, b) => a.deadline!.localeCompare(b.deadline!));
      const lateCount = withDeadline.filter((a) => (daysUntil(a.deadline, now) ?? 0) < 0).length;
      const ctl = c.control;
      const stage = ctl.kind === "pilotos" || ctl.kind === "etapas_extras" ? `Etapa ${c.currentStage} de ${ctl.stages}` : ctl.kind === "contador" ? `Meta de ${ctl.target} artes` : "Sem contador";
      const sum = controlSummary(c, shark.arts);
      const next = withDeadline[0];
      return {
        id: c.id,
        name: c.name,
        color: c.color,
        stage,
        arts: arts.length,
        open: open.length,
        review: open.filter((a) => a.status === "revisao_interna" || a.status === "cliente").length,
        pct: sum.pct,
        progress: sum.text,
        next: next ? { date: next.deadline!, label: artName(next) } : undefined,
        lateCount,
        status: lateCount ? { label: `${lateCount} atrasada${lateCount > 1 ? "s" : ""}`, tone: "late" as const } : open.length ? { label: "Em andamento", tone: "ok" as const } : { label: "Sem pendências", tone: "idle" as const },
      };
    })
    .sort((a, b) => b.lateCount - a.lateCount || b.open - a.open || a.name.localeCompare(b.name));
}

/* ---------------- Stefanini ---------------- */
export function stefaniniSummary(crm: CrmStore, now = new Date()) {
  const year = now.getFullYear();
  const opps = crm.deals.filter(isOpenOpp);
  const stages = crm.config.estagios.map((s) => {
    const list = opps.filter((d) => d.opp!.estagio === s.id);
    return { id: s.id, label: s.label, count: list.length, value: list.reduce((a, d) => a + (d.opp!.valor ?? 0), 0) };
  });
  const emAnalise = crm.deals.filter((d) => isProject(d) && isInAnalysis(d));
  const propostas = opps.filter((d) => d.opp!.estagio === "proposta" || d.opp!.estagio === "negociacao").length;
  const openActs = crm.activities.filter(isActOpen).sort((a, b) => (a.vencimento || "9999").localeCompare(b.vencimento || "9999"));
  const lateActs = openActs.filter((a) => a.vencimento && (daysUntil(a.vencimento, now) ?? 0) < 0);
  const prazos = emAnalise.filter((d) => d.prazo && (daysUntil(d.prazo, now) ?? 99) <= 7);
  const goal = crm.plan.year === year ? crm.plan.goal : 0;
  const sold = soldIn(crm, year);
  return {
    year,
    clients: crm.clients.length,
    openOpps: opps.length,
    emAnalise: emAnalise.length,
    propostas,
    stages,
    pipeline: stages.reduce((a, s) => a + s.value, 0),
    nextActs: openActs.slice(0, 4),
    lateActs,
    prazos,
    goal,
    sold,
  };
}

/* ---------------- Indicadores de produtividade ---------------- */
export function productivity(tasks: Task[], now = new Date()) {
  const month = toYmd(now).slice(0, 7);
  const doneMonth = tasks.filter((t) => t.done && t.doneAt && toYmd(new Date(t.doneAt)).startsWith(month)).length;
  const open = tasks.filter((t) => !t.done);
  const rate = doneMonth + open.length ? Math.round((doneMonth / (doneMonth + open.length)) * 100) : null;
  // últimas 6 semanas (segunda a domingo)
  const monday = addDays(now, -((now.getDay() + 6) % 7));
  const weeks = Array.from({ length: 6 }, (_, i) => {
    const start = addDays(monday, -7 * (5 - i));
    const end = addDays(start, 7);
    const n = tasks.filter((t) => {
      if (!t.done || !t.doneAt) return false;
      const d = new Date(t.doneAt);
      return d >= start && d < end;
    }).length;
    return { label: `${String(start.getDate()).padStart(2, "0")}/${String(start.getMonth() + 1).padStart(2, "0")}`, n };
  });
  const byArea = (["stefanini", "shark", "pessoal"] as TaskGroup[]).map((g) => ({ g, n: open.filter((t) => t.group === g).length }));
  return { doneMonth, rate, weeks, late: open.filter((t) => isLate(t, now)).length, byArea, open: open.length };
}

/* ---------------- Lola: leitura do dia (só dados reais) ---------------- */
export interface LolaLine {
  text: string;
  tone: "alert" | "info" | "ok";
}
export function lolaBriefing(tasks: Task[], agenda: AgendaItem[], crm: CrmStore, shark: SharkStore, now = new Date()): { headline: string; lines: LolaLine[]; focus: Task[] } {
  const open = tasks.filter((t) => !t.done);
  const late = open.filter((t) => isLate(t, now));
  const today = open.filter((t) => daysUntil(t.due, now) === 0);
  const noDue = open.filter((t) => !t.due);
  const focus = [...open].sort((a, b) => byPriority(a, b, now)).slice(0, 3);
  const lines: LolaLine[] = [];
  if (late.length) lines.push({ tone: "alert", text: `${late.length} ${late.length === 1 ? "tarefa atrasada" : "tarefas atrasadas"} — a mais antiga é "${[...late].sort((a, b) => (a.due ?? "").localeCompare(b.due ?? ""))[0].text}".` });
  if (today.length) lines.push({ tone: "info", text: `${today.length} ${today.length === 1 ? "vence" : "vencem"} hoje.` });
  if (noDue.length) lines.push({ tone: "info", text: `${noDue.length} ${noDue.length === 1 ? "tarefa está" : "tarefas estão"} sem prazo — vale definir uma data.` });
  const todayYmd = toYmd(now);
  const meetings = agenda.filter((a) => a.kind === "reuniao" && a.date === todayYmd);
  if (meetings.length) lines.push({ tone: "info", text: `Compromisso hoje: ${meetings.map((m) => `${m.hora ? `${m.hora} ` : ""}${m.title}`).join(", ")}.` });
  else {
    const nextMeet = agenda.find((a) => a.kind === "reuniao" && a.date > todayYmd);
    if (nextMeet) lines.push({ tone: "info", text: `Próximo compromisso: ${nextMeet.title} em ${fmtShort(nextMeet.date)}.` });
  }
  const sharkLate = shark.arts.filter((a) => !isDone(a) && a.deadline && (daysUntil(a.deadline, now) ?? 0) < 0).length;
  if (sharkLate) lines.push({ tone: "alert", text: `Shark: ${sharkLate} ${sharkLate === 1 ? "arte passou" : "artes passaram"} do prazo de entrega.` });
  const crmPrazos = crm.deals.filter((d) => isProject(d) && isInAnalysis(d) && d.prazo && (daysUntil(d.prazo, now) ?? 99) >= 0 && (daysUntil(d.prazo, now) ?? 99) <= 3);
  if (crmPrazos.length) lines.push({ tone: "alert", text: `Stefanini: ${crmPrazos.length} ${crmPrazos.length === 1 ? "projeto em análise vence" : "projetos em análise vencem"} em até 3 dias.` });
  if (!lines.length) lines.push({ tone: "ok", text: open.length ? "Nada atrasado nem vencendo hoje. Bom momento para adiantar o que vem pela frente." : "Nenhuma tarefa pendente. Dia livre para planejar." });
  const headline = late.length
    ? `Comece pelo que atrasou: ${late.length} ${late.length === 1 ? "pendência" : "pendências"}.`
    : today.length
      ? `Hoje tem ${today.length} ${today.length === 1 ? "entrega" : "entregas"} para fechar.`
      : open.length
        ? `${open.length} ${open.length === 1 ? "tarefa pendente" : "tarefas pendentes"}, nada atrasado.`
        : "Tudo em dia.";
  return { headline, lines, focus };
}

/* ---------------- Notificações ---------------- */
export interface Notif {
  id: string;
  title: string;
  detail: string;
  tone: "late" | "soon" | "info";
  go: GoTarget;
}
/** ids estáveis: a mesma pendência não reaparece depois de lida, mas um novo dia/prazo gera um aviso novo */
export function buildNotifications(tasks: Task[], crm: CrmStore, shark: SharkStore, now = new Date()): Notif[] {
  const out: Notif[] = [];
  const ymd = toYmd(now);
  for (const t of tasks) {
    if (t.done || !t.due || t.artId != null) continue; // artes já avisam pelo próprio prazo, abaixo
    const d = daysUntil(t.due, now)!;
    const target = taskTarget(t, crm, shark);
    if (d < 0) out.push({ id: `late:${t.crmId ?? t.id}:${t.due}`, title: t.text, detail: `Atrasada desde ${fmtShort(t.due)}${t.fonte ? ` · ${t.fonte}` : ""}`, tone: "late", go: target });
    else if (d <= 1) out.push({ id: `soon:${t.crmId ?? t.id}:${t.due}`, title: t.text, detail: `${d === 0 ? "Vence hoje" : "Vence amanhã"}${t.fonte ? ` · ${t.fonte}` : ""}`, tone: "soon", go: target });
  }
  for (const a of crm.activities) {
    if (!isActOpen(a) || !MEETING.has(a.tipo) || a.criadoEm.slice(0, 10) < toYmd(addDays(now, -3))) continue;
    out.push({ id: `novo:${a.id}`, title: `Novo compromisso: ${a.titulo}`, detail: [a.vencimento ? fmtShort(a.vencimento) : "sem data", a.hora, clientName(crm.clients, a.clientId)].filter(Boolean).join(" · "), tone: "info", go: actTarget(a) });
  }
  for (const a of shark.arts) {
    if (isDone(a) || !a.deadline) continue;
    const d = daysUntil(a.deadline, now)!;
    const c = shark.clients.find((x) => x.id === a.clientId);
    if (d < 0) out.push({ id: `shark:${a.id}:${a.deadline}`, title: `${artName(a)} · ${c?.name ?? "Shark"}`, detail: `Entrega atrasada desde ${fmtShort(a.deadline)}`, tone: "late", go: { t: "shark", id: a.clientId } });
    else if (d <= 2) out.push({ id: `shark:${a.id}:${a.deadline}`, title: `${artName(a)} · ${c?.name ?? "Shark"}`, detail: `Entrega ${d === 0 ? "hoje" : `em ${d} dia${d > 1 ? "s" : ""}`}`, tone: "soon", go: { t: "shark", id: a.clientId } });
  }
  for (const d of crm.deals) {
    if (!(isProject(d) && isInAnalysis(d) && d.prazo)) continue;
    const n = daysUntil(d.prazo, now)!;
    if (n <= 3) out.push({ id: `prazo:${d.id}:${d.prazo}`, title: `Projeto sem decisão: ${d.nome}`, detail: n < 0 ? `Prazo passou em ${fmtShort(d.prazo)}` : `Prazo ${n === 0 ? "hoje" : `em ${n} dia${n > 1 ? "s" : ""}`} · GO/NO GO pendente`, tone: n < 0 ? "late" : "soon", go: { t: "crm-negocio", id: d.id } });
  }
  const rank = { late: 0, soon: 1, info: 2 };
  void ymd;
  return out.sort((a, b) => rank[a.tone] - rank[b.tone] || a.title.localeCompare(b.title));
}

/* ---------------- utilidades ---------------- */
const WD = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
export function fmtShort(ymd: string) {
  const d = parseYmd(ymd);
  if (!d) return ymd;
  return `${WD[d.getDay()]} ${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
}
export function relDay(ymd: string, now = new Date()) {
  const d = daysUntil(ymd, now);
  if (d === null) return "";
  if (d === 0) return "Hoje";
  if (d === 1) return "Amanhã";
  if (d === -1) return "Ontem";
  if (d < 0) return `${-d} dias atrás`;
  return fmtShort(ymd);
}
