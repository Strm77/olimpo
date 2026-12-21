/**
 * Shark — cálculos puros da produção (indicadores, atenção, alertas, produtividade, calendário).
 * Três marcos separados, contados cada um à parte:
 *   arte CRIADA (producedAt) · arte APROVADA (approvedAt) · arte ENTREGUE (doneAt, só com registro de entrega).
 * Registros antigos (anteriores a esta versão) não têm histórico: os entregues valem como criados/aprovados/entregues
 * na data de entrega que já estava gravada, e aparecem marcados como "registro antigo".
 */
import { STAGES, daysUntil, monthOf, stageIndex, stageLabel, toIso, type Art, type Prio, type SharkProject, type Stage } from "./data";

export const isLegacy = (a: Art) => !a.history || a.history.length === 0;
export const isDelivered = (a: Art) => a.status === "entregue";
export const createdOn = (a: Art) => a.producedAt ?? (isDelivered(a) ? a.doneAt : undefined);
export const approvedOn = (a: Art) => a.approvedAt ?? (isDelivered(a) && !a.delivery ? a.doneAt : undefined);
export const deliveredOn = (a: Art) => (isDelivered(a) ? a.doneAt : undefined);
export const artLabel = (a: Art) => `Arte ${a.no}${a.title ? ` · ${a.title}` : ""}`;
export const vLabel = (n?: number) => (n ? `V${String(n).padStart(2, "0")}` : "—");
export const lastVersion = (a: Art) => (a.versions ?? []).reduce<NonNullable<Art["versions"]>[number] | undefined>((m, v) => (!m || v.n > m.n ? v : m), undefined);
export const pendingAdjustments = (a: Art) => (a.adjustments ?? []).filter((x) => !x.done);
export const artThumb = (a: Art) => {
  const vs = [...(a.versions ?? [])].sort((x, y) => y.n - x.n);
  return vs.find((v) => v.thumb)?.thumb ?? a.delivery?.files.find((f) => f.thumb)?.thumb ?? a.briefing?.files.find((f) => f.thumb)?.thumb;
};

/** prazo que vale agora, conforme a etapa */
export function stageDue(a: Art): { date: string; label: string } | null {
  const s = a.status;
  if (s === "entregue") return null;
  const adj = pendingAdjustments(a)
    .map((x) => x.due)
    .filter(Boolean)
    .sort()[0];
  if (s === "ajustes" && adj) return { date: adj, label: "Prazo dos ajustes" };
  if ((s === "revisao_interna" || s === "cliente") && a.deadlineApproval) return { date: a.deadlineApproval, label: "Prazo de aprovação" };
  if (s === "aprovado" && a.deliveryDue) return { date: a.deliveryDue, label: "Entrega combinada" };
  if (a.deadline && stageIndex(s) <= stageIndex("criacao")) return { date: a.deadline, label: "Prazo de criação" };
  if (a.deliveryDue) return { date: a.deliveryDue, label: "Entrega combinada" };
  if (a.deadline) return { date: a.deadline, label: "Prazo de criação" };
  return null;
}
export const lastMoveDay = (a: Art) => a.statusAt?.slice(0, 10) ?? a.createdAt;
const diffDays = (from: string, to: string) => {
  const [y1, m1, d1] = from.split("-").map(Number);
  const [y2, m2, d2] = to.split("-").map(Number);
  return Math.round((new Date(y2, m2 - 1, d2).getTime() - new Date(y1, m1 - 1, d1).getTime()) / 86_400_000);
};
export const daysBetween = diffDays;
export const daysInStage = (a: Art, today: string) => Math.max(0, diffDays(lastMoveDay(a), today));
export const isLate = (a: Art) => {
  const d = stageDue(a);
  return !!d && daysUntil(d.date) < 0;
};

/* ======================= atenção ======================= */
export interface Attention {
  art: Art;
  prio: Prio;
  reasons: string[];
}
const PRIO_ORDER: Prio[] = ["critica", "alta", "media", "baixa"];
export function attention(a: Art, today: string): Attention | null {
  if (isDelivered(a)) return null;
  const reasons: { p: Prio; t: string }[] = [];
  const due = stageDue(a);
  if (due) {
    const d = daysUntil(due.date);
    if (d < 0) reasons.push({ p: "critica", t: `${due.label} vencido há ${-d} dia(s)` });
    else if (d <= 2) reasons.push({ p: "alta", t: `${due.label} ${d === 0 ? "é hoje" : d === 1 ? "é amanhã" : "em 2 dias"}` });
  }
  const stay = daysInStage(a, today);
  if (a.status === "cliente" && stay >= 5) reasons.push({ p: "alta", t: `Aguardando o cliente há ${stay} dias` });
  const pend = pendingAdjustments(a).length;
  if (a.status === "ajustes" || pend) reasons.push({ p: "alta", t: `${pend || "Há"} ajuste(s) a fazer` });
  if ((a.status === "briefing" || a.status === "aguardando") && stay >= 2) reasons.push({ p: "media", t: `Briefing recebido e não iniciado há ${stay} dias` });
  if (!a.owner && (a.status === "briefing" || a.status === "aguardando" || a.status === "criacao")) reasons.push({ p: "media", t: "Sem responsável pela criação" });
  if (a.status !== "cliente" && stay >= 7) reasons.push({ p: "media", t: `Parada em "${stageLabel(a.status)}" há ${stay} dias` });
  if (a.status === "aprovado" && stay >= 2) reasons.push({ p: "baixa", t: `Aprovada há ${stay} dias e ainda sem entrega` });
  if (a.prio === "critica" && !reasons.length) reasons.push({ p: "alta", t: "Marcada como prioridade crítica" });
  if (!reasons.length) return null;
  const prio = PRIO_ORDER.find((p) => reasons.some((r) => r.p === p))!;
  return { art: a, prio, reasons: reasons.sort((x, y) => PRIO_ORDER.indexOf(x.p) - PRIO_ORDER.indexOf(y.p)).map((r) => r.t) };
}
export const attentionList = (arts: Art[], today: string) =>
  arts
    .map((a) => attention(a, today))
    .filter((x): x is Attention => !!x)
    .sort((x, y) => PRIO_ORDER.indexOf(x.prio) - PRIO_ORDER.indexOf(y.prio) || (stageDue(x.art)?.date ?? "9").localeCompare(stageDue(y.art)?.date ?? "9"));

/* ======================= alertas ======================= */
export interface SharkAlert {
  id: string; // estável: o mesmo aviso não se repete depois de visto
  prio: Prio;
  text: string;
  artId?: number;
  projectId?: number;
}
export function alerts(arts: Art[], projects: SharkProject[], today: string): SharkAlert[] {
  const out: SharkAlert[] = [];
  for (const a of arts) {
    if (isDelivered(a)) continue;
    const n = artLabel(a);
    const due = stageDue(a);
    if (due) {
      const d = daysUntil(due.date);
      if (d < 0) out.push({ id: `atrasada:${a.id}:${due.date}`, prio: "critica", text: `${n} está atrasada (${due.label.toLowerCase()} venceu há ${-d} dia(s))`, artId: a.id });
      else if (d <= 2 && (a.status === "aprovado" || due.label === "Entrega combinada")) out.push({ id: `entrega:${a.id}:${due.date}`, prio: "alta", text: `Entrega de ${n} ${d === 0 ? "é hoje" : d === 1 ? "é amanhã" : "em 2 dias"}`, artId: a.id });
      else if (d <= 2) out.push({ id: `prazo:${a.id}:${due.date}`, prio: "alta", text: `${due.label} de ${n} ${d === 0 ? "é hoje" : d === 1 ? "é amanhã" : "em 2 dias"}`, artId: a.id });
    }
    if (a.status === "briefing" && !a.owner) out.push({ id: `semdono:${a.id}`, prio: "media", text: `Briefing de ${n} sem responsável`, artId: a.id });
    const stay = daysInStage(a, today);
    if (a.status === "cliente" && stay >= 3) out.push({ id: `aprovacao:${a.id}:${lastMoveDay(a)}`, prio: stay >= 5 ? "alta" : "media", text: `${n} aguarda aprovação do cliente há ${stay} dias`, artId: a.id });
    else if (stay >= 7) out.push({ id: `parada:${a.id}:${lastMoveDay(a)}`, prio: "media", text: `${n} está parada em "${stageLabel(a.status)}" há ${stay} dias`, artId: a.id });
    const pend = pendingAdjustments(a);
    if (pend.length) out.push({ id: `ajustes:${a.id}:${pend.length}`, prio: "alta", text: `${n}: ${pend.length} ajuste(s) não concluído(s)`, artId: a.id });
  }
  for (const p of projects) {
    if (p.status !== "ativo") continue;
    const mine = arts.filter((a) => a.projectId === p.id);
    if (mine.length && mine.every(isDelivered)) out.push({ id: `projeto:${p.id}:${mine.length}`, prio: "baixa", text: `Projeto ${p.name}: todas as ${mine.length} artes foram entregues — pode ser concluído`, projectId: p.id });
  }
  return out.sort((x, y) => PRIO_ORDER.indexOf(x.prio) - PRIO_ORDER.indexOf(y.prio));
}

/* ======================= períodos ======================= */
export interface Range {
  from: string;
  to: string;
}
export const inRange = (d: string | undefined, r: Range) => !!d && d >= r.from && d <= r.to;
export function monthRange(month = monthOf(toIso(new Date()))): Range {
  const [y, m] = month.split("-").map(Number);
  return { from: `${month}-01`, to: toIso(new Date(y, m, 0)) };
}
export function weekStart(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() - ((dt.getDay() + 6) % 7));
  return toIso(dt);
}
const addDays = (iso: string, n: number) => {
  const [y, m, d] = iso.split("-").map(Number);
  return toIso(new Date(y, m - 1, d + n));
};
export const plusDays = addDays;

/* ======================= indicadores ======================= */
export function stageCounts(arts: Art[]) {
  const m = Object.fromEntries(STAGES.map((s) => [s.id, 0])) as Record<Stage, number>;
  for (const a of arts) m[a.status]++;
  return m;
}
export function periodNumbers(arts: Art[], r: Range) {
  const created = arts.filter((a) => inRange(createdOn(a), r));
  const approved = arts.filter((a) => inRange(approvedOn(a), r));
  const delivered = arts.filter((a) => inRange(deliveredOn(a), r));
  const entered = arts.filter((a) => inRange(a.createdAt, r));
  const adjustments = arts.reduce((s, a) => s + (a.adjustments ?? []).filter((x) => inRange(x.at, r)).length, 0);
  const times = delivered.map((a) => daysBetween(a.createdAt, a.doneAt!)).filter((n) => n >= 0);
  const avgDays = times.length ? times.reduce((s, n) => s + n, 0) / times.length : null;
  // aprovação na 1ª versão: só artes com histórico (as antigas não registravam versões nem ajustes)
  const evaluated = approved.filter((a) => !isLegacy(a));
  const firstPass = evaluated.filter((a) => !(a.adjustments ?? []).length && (lastVersion(a)?.n ?? 1) <= 1);
  const withDue = delivered.filter((a) => a.deliveryDue || a.deadline);
  const onTime = withDue.filter((a) => a.doneAt! <= (a.deliveryDue ?? a.deadline)!);
  const versioned = arts.filter((a) => (a.versions ?? []).length && (inRange(a.createdAt, r) || inRange(deliveredOn(a), r)));
  const revisions = versioned.length ? versioned.reduce((s, a) => s + a.versions!.length, 0) / versioned.length : null;
  return {
    created: created.length,
    approved: approved.length,
    delivered: delivered.length,
    entered: entered.length,
    adjustments,
    avgDays,
    avgBase: times.length,
    firstPassRate: evaluated.length ? firstPass.length / evaluated.length : null,
    firstPassBase: evaluated.length,
    onTimeRate: withDue.length ? onTime.length / withDue.length : null,
    onTimeBase: withDue.length,
    revisions,
    revisionsBase: versioned.length,
    lists: { created, approved, delivered, entered },
  };
}

/** séries por semana ou por mês dentro do período */
export function series(arts: Art[], r: Range, unit: "semana" | "mes") {
  const buckets: { key: string; label: string; from: string; to: string }[] = [];
  if (unit === "semana") {
    for (let s = weekStart(r.from); s <= r.to; s = addDays(s, 7)) {
      const [, m, d] = s.split("-");
      buckets.push({ key: s, label: `${d}/${m}`, from: s, to: addDays(s, 6) });
    }
  } else {
    let [y, m] = r.from.slice(0, 7).split("-").map(Number);
    for (;;) {
      const key = `${y}-${String(m).padStart(2, "0")}`;
      if (`${key}-01` > r.to) break;
      const mr = monthRange(key);
      buckets.push({ key, label: new Date(y, m - 1, 1).toLocaleDateString("pt-BR", { month: "short" }).replace(".", ""), from: mr.from, to: mr.to });
      m++;
      if (m > 12) {
        m = 1;
        y++;
      }
    }
  }
  return buckets.map((b) => {
    const br = { from: b.from, to: b.to };
    return {
      ...b,
      created: arts.filter((a) => inRange(createdOn(a), br)).length,
      approved: arts.filter((a) => inRange(approvedOn(a), br)).length,
      delivered: arts.filter((a) => inRange(deliveredOn(a), br)).length,
      adjustments: arts.reduce((s, a) => s + (a.adjustments ?? []).filter((x) => inRange(x.at, br)).length, 0),
    };
  });
}

export function byOwner(arts: Art[], r: Range) {
  const m = new Map<string, { owner: string; created: number; delivered: number; open: number }>();
  const get = (o: string) => {
    if (!m.has(o)) m.set(o, { owner: o, created: 0, delivered: 0, open: 0 });
    return m.get(o)!;
  };
  for (const a of arts) {
    const o = a.owner || "Sem responsável";
    if (inRange(createdOn(a), r)) get(o).created++;
    if (inRange(deliveredOn(a), r)) get(o).delivered++;
    if (!isDelivered(a)) get(o).open++;
  }
  return [...m.values()].filter((x) => x.created || x.delivered || x.open).sort((x, y) => y.delivered + y.created - (x.delivered + x.created));
}

/* ======================= projetos ======================= */
export function projectStats(p: SharkProject, arts: Art[]) {
  const mine = arts.filter((a) => a.projectId === p.id);
  const delivered = mine.filter(isDelivered);
  const pending = mine.filter((a) => a.status === "briefing" || a.status === "aguardando");
  const inProgress = mine.filter((a) => !isDelivered(a) && !pending.includes(a));
  const dues = mine
    .filter((a) => !isDelivered(a))
    .map((a) => stageDue(a)?.date)
    .filter(Boolean)
    .sort() as string[];
  return {
    arts: mine,
    total: mine.length,
    delivered: delivered.length,
    pending: pending.length,
    inProgress: inProgress.length,
    late: mine.filter(isLate).length,
    nextDue: dues[0] ?? (p.deadline || undefined),
    pct: mine.length ? delivered.length / mine.length : 0,
    complete: mine.length > 0 && delivered.length === mine.length,
  };
}

/* ======================= calendário ======================= */
export type CalKind = "criacao" | "aprovacao" | "entrega" | "entregue" | "ajuste" | "projeto" | "tarefa";
export interface CalItem {
  id: string;
  date: string;
  kind: CalKind;
  title: string;
  sub: string;
  artId?: number;
  projectId?: number;
  taskId?: number;
  done: boolean;
  late: boolean;
  clientId?: number;
  owner?: string;
  status?: Stage;
}
export const CAL_KIND: Record<CalKind, { label: string; color: string }> = {
  criacao: { label: "Prazo de criação", color: "#9b8cff" },
  aprovacao: { label: "Prazo de aprovação", color: "#ffd84d" },
  entrega: { label: "Entrega combinada", color: "#ffd84d" },
  entregue: { label: "Entrega realizada", color: "#4be38d" },
  ajuste: { label: "Prazo de ajuste", color: "#ff4fa3" },
  projeto: { label: "Data do projeto", color: "#887be1" },
  tarefa: { label: "Tarefa / reunião", color: "#f4f4f0" },
};
export function calendarItems(
  arts: Art[],
  projects: SharkProject[],
  tasks: { id: number; text: string; due?: string; done: boolean; group: string; sharkArtId?: number; sharkProjectId?: number; sharkClientId?: number; owner?: string; category?: string }[],
  clientName: (id: number) => string
): CalItem[] {
  const out: CalItem[] = [];
  for (const a of arts) {
    const base = { artId: a.id, clientId: a.clientId, owner: a.owner, status: a.status, sub: clientName(a.clientId) };
    const open = !isDelivered(a);
    const lateIf = (d: string, active: boolean) => open && active && daysUntil(d) < 0;
    const early = stageIndex(a.status) <= stageIndex("criacao") || a.status === "ajustes";
    if (a.deadline) out.push({ ...base, id: `c${a.id}`, date: a.deadline, kind: "criacao", title: artLabel(a), done: !early || !open, late: lateIf(a.deadline, early) });
    if (a.deadlineApproval) {
      const active = a.status === "revisao_interna" || a.status === "cliente";
      out.push({ ...base, id: `a${a.id}`, date: a.deadlineApproval, kind: "aprovacao", title: artLabel(a), done: !!a.approvedAt || !open, late: lateIf(a.deadlineApproval, active) });
    }
    if (a.deliveryDue && open) out.push({ ...base, id: `e${a.id}`, date: a.deliveryDue, kind: "entrega", title: artLabel(a), done: false, late: daysUntil(a.deliveryDue) < 0 });
    if (a.doneAt && !open) out.push({ ...base, id: `d${a.id}`, date: a.doneAt, kind: "entregue", title: artLabel(a), done: true, late: false });
    for (const x of a.adjustments ?? []) if (x.due) out.push({ ...base, id: `j${x.id}`, date: x.due, kind: "ajuste", title: `${artLabel(a)} · ${x.text}`, done: x.done, late: !x.done && daysUntil(x.due) < 0 });
  }
  for (const p of projects) {
    if (p.start) out.push({ id: `ps${p.id}`, date: p.start, kind: "projeto", title: `Início · ${p.name}`, sub: clientName(p.clientId), projectId: p.id, clientId: p.clientId, owner: p.owner, done: true, late: false });
    if (p.deadline) out.push({ id: `pd${p.id}`, date: p.deadline, kind: "projeto", title: `Prazo final · ${p.name}`, sub: clientName(p.clientId), projectId: p.id, clientId: p.clientId, owner: p.owner, done: p.status === "concluido", late: p.status === "ativo" && daysUntil(p.deadline) < 0 });
  }
  for (const t of tasks) {
    if (t.group !== "shark" || !t.due) continue;
    const art = t.sharkArtId ? arts.find((a) => a.id === t.sharkArtId) : undefined;
    out.push({ id: `t${t.id}`, date: t.due, kind: "tarefa", title: t.text, sub: [t.category, art ? artLabel(art) : ""].filter(Boolean).join(" · ") || "Tarefa do Shark", taskId: t.id, artId: t.sharkArtId, projectId: t.sharkProjectId, clientId: t.sharkClientId ?? art?.clientId, owner: t.owner, done: t.done, late: !t.done && daysUntil(t.due) < 0 });
  }
  return out.sort((x, y) => x.date.localeCompare(y.date));
}
