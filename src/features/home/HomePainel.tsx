/**
 * Painel da Home: junta o que importa dos menus que existem
 * (Cofrinho, Shark, Stefanini e Tarefas) em uma visão só.
 */
import type { ReactNode } from "react";
import { AlertTriangle, ArrowUpRight, Briefcase, CalendarClock, ListChecks, PiggyBank, Receipt, Target, Wallet } from "lucide-react";
import { cn } from "@/lib/utils";
import type { CofrinhoStore } from "@/features/cofrinho/store";
import { billStatus, brl, daysUntil as cofDays, debtPaidAmount, monthKey, monthName, todayIso } from "@/features/cofrinho/data";
import { SharkIcon, artName, isDone, stageLabel, type SharkStore } from "@/features/shark/Shark";
import { clientNumbers, controlSummary } from "@/features/shark/data";
import { StefaniniIcon } from "@/features/stefanini/StefaniniIcon";
import { ACTIVITY_STATUS, brlShort, isOpen, stageOf, type StefaniniStore } from "@/features/stefanini/data";
import { TASK_GROUPS, type Task } from "@/features/tarefas/TaskBlocks";

export type HomeGo = "cofrinho" | "shark" | "stefanini" | "diario";

const card = "rounded-[26px] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] sm:p-6";
const dayDiff = (iso: string) => cofDays(iso);
const when = (d: number) => (d < 0 ? `${-d}d atrasado` : d === 0 ? "hoje" : d === 1 ? "amanhã" : `em ${d} dias`);
const ddmm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

type Source = "cofrinho" | "shark" | "stefanini";
export interface AgendaItem {
  key: string;
  date: string;
  title: string;
  detail: string;
  source: Source;
  amount?: number;
  late: boolean;
}

const SOURCE: Record<Source, { label: string; chip: string }> = {
  cofrinho: { label: "Cofrinho", chip: "bg-acid text-ink" },
  shark: { label: "Shark", chip: "bg-[#ece4ff] text-[#5b34b8]" },
  stefanini: { label: "Stefanini", chip: "bg-[#e3eaff] text-[#2747a8]" },
};

/** tudo que tem data nos próximos dias (e o que já passou sem resolver) */
export function buildAgenda(cof: CofrinhoStore, shark: SharkStore, stef: StefaniniStore, horizon = 14): AgendaItem[] {
  const out: AgendaItem[] = [];
  cof.bills.forEach((b) => {
    if (b.paidAt) return;
    const d = dayDiff(b.due);
    if (d > horizon) return;
    out.push({ key: `b${b.id}`, date: b.due, title: b.name, detail: "Conta a pagar", source: "cofrinho", amount: b.amount, late: d < 0 });
  });
  shark.arts.forEach((a) => {
    if (isDone(a) || !a.deadline) return;
    const d = dayDiff(a.deadline);
    if (d > horizon) return;
    const c = shark.clients.find((x) => x.id === a.clientId);
    out.push({ key: `a${a.id}`, date: a.deadline, title: `${artName(a)} · ${c?.name ?? ""}`, detail: stageLabel(a.status), source: "shark", late: d < 0 });
  });
  stef.opps.forEach((o) => {
    if (!isOpen(o) || !o.closeDate) return;
    const d = dayDiff(o.closeDate);
    if (d < 0 || d > horizon) return;
    const c = stef.clients.find((x) => x.id === o.clientId);
    out.push({ key: `o${o.id}`, date: o.closeDate, title: o.title, detail: `${c?.name ?? ""} · ${stageOf(o.stage).label}`, source: "stefanini", amount: o.value, late: false });
  });
  stef.events.forEach((e) => {
    const d = dayDiff(e.date);
    if (d < 0 || d > horizon) return;
    const c = stef.clients.find((x) => x.id === e.clientId);
    out.push({ key: `e${e.id}`, date: e.date, title: e.title, detail: `${c?.name ?? ""} · ${e.type}`, source: "stefanini", late: false });
  });
  stef.activities.forEach((a) => {
    if (a.status === "feita" || !a.due) return;
    const d = dayDiff(a.due);
    if (d > horizon) return;
    const c = stef.clients.find((x) => x.id === a.clientId);
    out.push({ key: `t${a.id}`, date: a.due, title: a.title, detail: [c?.name, ACTIVITY_STATUS[a.status].label].filter(Boolean).join(" · "), source: "stefanini", late: d < 0 });
  });
  return out.sort((a, b) => (a.date === b.date ? a.title.localeCompare(b.title) : a.date < b.date ? -1 : 1));
}

/** números do mês atual do Cofrinho */
export function cofrinhoMonth(cof: CofrinhoStore) {
  const m = monthKey(todayIso());
  const bills = cof.bills.filter((b) => monthKey(b.due) === m);
  const income = cof.incomes.filter((i) => monthKey(i.date) === m).reduce((s, i) => s + i.amount, 0);
  const total = bills.reduce((s, b) => s + b.amount, 0);
  const paid = bills.filter((b) => b.paidAt).reduce((s, b) => s + b.amount, 0);
  const late = cof.bills.filter((b) => billStatus(b) === "atrasada");
  const soon = cof.bills.filter((b) => billStatus(b) === "vencendo");
  return { m, bills, income, total, paid, open: total - paid, balance: income - total, late, soon };
}

function Kpi({ label, value, sub, icon, onClick, tone = "white", warn }: { label: string; value: string; sub: ReactNode; icon: ReactNode; onClick: () => void; tone?: "white" | "ink" | "acid"; warn?: boolean }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "group flex min-w-0 flex-col rounded-[26px] p-4 text-left transition-transform hover:-translate-y-0.5 sm:p-5",
        tone === "ink" ? "bg-ink text-white" : tone === "acid" ? "bg-acid text-ink" : "bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className={cn("text-sm", tone === "ink" ? "text-white/60" : tone === "acid" ? "text-ink/60" : "text-neutral-500")}>{label}</p>
        <span className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-full [&_svg]:h-4 [&_svg]:w-4", tone === "ink" ? "bg-white/10 text-acid" : tone === "acid" ? "bg-ink text-acid" : "bg-[#f2f2ee]")}>{icon}</span>
      </div>
      <p className="mt-2 truncate text-2xl font-light tracking-tight sm:text-3xl">{value}</p>
      <p className={cn("mt-1 text-xs", warn ? "text-red-500" : tone === "ink" ? "text-white/55" : tone === "acid" ? "text-ink/70" : "text-neutral-500")}>{sub}</p>
    </button>
  );
}

function Bar({ pct, className }: { pct: number; className?: string }) {
  return (
    <div className={cn("h-2 w-full overflow-hidden rounded-full bg-[#efefea]", className)}>
      <div className="h-full rounded-full bg-acid" style={{ width: `${Math.max(0, Math.min(100, pct * 100))}%` }} />
    </div>
  );
}

function Head({ title, sub, onClick }: { title: string; sub?: string; onClick?: () => void }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div>
        <p className="text-xl font-light">{title}</p>
        {sub && <p className="text-xs text-neutral-500">{sub}</p>}
      </div>
      {onClick && (
        <button onClick={onClick} aria-label={`Abrir ${title}`} className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#f2f2ee] hover:bg-acid">
          <ArrowUpRight className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

export function HomePainel({ cofrinho, shark, stefanini, tasks, go, semKpis = false }: { cofrinho: CofrinhoStore; shark: SharkStore; stefanini: StefaniniStore; tasks: Task[]; go: (id: HomeGo) => void; semKpis?: boolean }) {
  const fin = cofrinhoMonth(cofrinho);
  const agenda = buildAgenda(cofrinho, shark, stefanini);
  const month = monthKey(todayIso());

  /* Shark */
  const sharkOpen = shark.arts.filter((a) => !isDone(a));
  const sharkReceivedMonth = shark.payments.filter((p) => p.date.slice(0, 7) === month).reduce((s, p) => s + p.amount, 0);
  const sharkDoneMonth = shark.arts.filter((a) => isDone(a) && a.doneAt?.slice(0, 7) === month).length;

  /* Stefanini */
  const goal = stefanini.plan.goal;
  const pct = goal ? stefanini.sold / goal : 0;
  const openOpps = stefanini.opps.filter(isOpen);
  const pipe = openOpps.reduce((s, o) => s + o.value, 0);
  const weighted = openOpps.reduce((s, o) => s + (o.value * o.probability) / 100, 0);
  const nowMonth = new Date().getMonth();
  const actions = stefanini.plan.actions.filter((a) => a.month === nowMonth && !a.done);

  /* Tarefas */
  const pending = tasks.filter((t) => !t.done);
  const doneTasks = tasks.length - pending.length;

  /* Cofrinho extras */
  const debtsLeft = cofrinho.debts.reduce((s, d) => s + (d.total - debtPaidAmount(d)), 0);
  const goals = cofrinho.goals.slice(0, 3);

  return (
    <div className="space-y-5" data-testid="home-painel">
      {/* ---------- indicadores ---------- */}
      <div className={cn("grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-4", semKpis && "hidden")}>
        <Kpi
          label={`Saldo de ${monthName(fin.m).toLowerCase()}`}
          value={brl.format(fin.balance)}
          sub={`${brl.format(fin.income)} entrou · ${brl.format(fin.total)} em contas`}
          icon={<PiggyBank />}
          tone="ink"
          onClick={() => go("cofrinho")}
        />
        <Kpi
          label="Contas a pagar"
          value={brl.format(fin.open)}
          sub={fin.late.length ? `${fin.late.length} atrasada(s)!` : fin.soon.length ? `${fin.soon.length} vencendo em até 3 dias` : "Nada atrasado"}
          warn={fin.late.length > 0}
          icon={<Receipt />}
          tone="ink"
          onClick={() => go("cofrinho")}
        />
        <Kpi
          label="Shark no mês"
          value={brl.format(sharkReceivedMonth)}
          sub={`${sharkDoneMonth} arte(s) feita(s) · ${sharkOpen.length} em andamento`}
          icon={<SharkIcon />}
          tone="ink"
          onClick={() => go("shark")}
        />
        <Kpi
          label={`Meta Stefanini ${stefanini.plan.year}`}
          value={goal ? `${Math.round(pct * 100)}%` : "—"}
          sub={goal ? `${brlShort(stefanini.sold)} de ${brlShort(goal)}` : "Defina a meta do ano"}
          icon={<StefaniniIcon />}
          tone="ink"
          onClick={() => go("stefanini")}
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-5">
        {/* ---------- próximos 14 dias ---------- */}
        <section className={cn(card, "min-w-0 lg:col-span-3")} aria-label="Próximos 14 dias">
          <Head title="Próximos 14 dias" sub="Contas, prazos de artes e compromissos da Stefanini" />
          <ul className="mt-4 space-y-1.5" data-testid="agenda-home">
            {agenda.length === 0 && <li className="rounded-2xl border border-dashed border-neutral-300 px-3 py-6 text-center text-sm text-neutral-400">Nada marcado para os próximos dias.</li>}
            {agenda.slice(0, 9).map((a) => {
              const d = dayDiff(a.date);
              return (
                <li key={a.key}>
                  <button onClick={() => go(a.source)} className="flex w-full items-center gap-3 rounded-2xl bg-[#f6f6f3] px-3 py-2.5 text-left hover:bg-[#efefea]">
                    <span className={cn("grid w-12 shrink-0 place-items-center rounded-xl py-1 text-center leading-tight", a.late ? "bg-red-100 text-red-700" : d <= 2 ? "bg-ink text-white" : "bg-white")}>
                      <span className="text-sm font-medium">{ddmm(a.date)}</span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{a.title}</span>
                      <span className="block truncate text-xs text-neutral-500">
                        {a.detail} · <span className={cn(a.late && "text-red-600")}>{when(d)}</span>
                      </span>
                    </span>
                    {a.amount != null && <span className="hidden shrink-0 text-sm tabular-nums sm:block">{brl.format(a.amount)}</span>}
                    <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[11px]", SOURCE[a.source].chip)}>{SOURCE[a.source].label}</span>
                  </button>
                </li>
              );
            })}
            {agenda.length > 9 && <li className="px-1 pt-1 text-xs text-neutral-500">+ {agenda.length - 9} item(ns)</li>}
          </ul>
        </section>

        {/* ---------- financeiro ---------- */}
        <section className={cn(card, "min-w-0 lg:col-span-2")} aria-label="Financeiro do mês">
          <Head title="Financeiro do mês" sub={monthName(fin.m)} onClick={() => go("cofrinho")} />
          <div className="mt-4 space-y-4">
            <div>
              <div className="flex justify-between text-sm">
                <span className="text-neutral-500">Contas pagas</span>
                <span className="tabular-nums">
                  {brl.format(fin.paid)} <span className="text-neutral-400">/ {brl.format(fin.total)}</span>
                </span>
              </div>
              <Bar pct={fin.total ? fin.paid / fin.total : 0} className="mt-2" />
              <p className="mt-1 text-xs text-neutral-500">
                {fin.bills.filter((b) => b.paidAt).length} de {fin.bills.length} contas pagas
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-2xl bg-[#f6f6f3] p-3">
                <p className="flex items-center gap-1.5 text-xs text-neutral-500">
                  <Wallet className="h-3.5 w-3.5" /> Receitas
                </p>
                <p className="mt-1 truncate text-lg font-light">{brl.format(fin.income)}</p>
              </div>
              <div className="rounded-2xl bg-[#f6f6f3] p-3">
                <p className="flex items-center gap-1.5 text-xs text-neutral-500">
                  <AlertTriangle className="h-3.5 w-3.5" /> Dívidas restantes
                </p>
                <p className="mt-1 truncate text-lg font-light">{brl.format(debtsLeft)}</p>
              </div>
            </div>
            {goals.length > 0 && (
              <div className="space-y-2.5">
                <p className="flex items-center gap-1.5 text-xs text-neutral-500">
                  <Target className="h-3.5 w-3.5" /> Metas de economia
                </p>
                {goals.map((g) => (
                  <div key={g.id}>
                    <div className="flex justify-between gap-2 text-sm">
                      <span className="truncate">{g.name}</span>
                      <span className="shrink-0 text-xs text-neutral-500">{Math.round((g.saved / (g.target || 1)) * 100)}%</span>
                    </div>
                    <Bar pct={g.saved / (g.target || 1)} className="mt-1 h-1.5" />
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        {/* ---------- Shark por cliente ---------- */}
        <section className={cn(card, "min-w-0")} aria-label="Shark por cliente">
          <Head title="Shark" sub={`${sharkOpen.length} arte(s) em andamento`} onClick={() => go("shark")} />
          <ul className="mt-4 space-y-3">
            {shark.clients.length === 0 && <li className="text-sm text-neutral-400">Nenhum cliente.</li>}
            {shark.clients
              .filter((c) => c.featured)
              .concat(shark.clients.filter((c) => !c.featured))
              .slice(0, 4)
              .map((c) => {
                const s = controlSummary(c, shark.arts);
                const n = clientNumbers(c, shark.arts, shark.payments);
                return (
                  <li key={c.id}>
                    <button onClick={() => {
                        shark.goClient(c.id);
                        go("shark");
                      }} className="w-full text-left">
                      <div className="flex items-center gap-2 text-sm">
                        <i className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: c.color }} />
                        <span className="min-w-0 flex-1 truncate font-medium">{c.name}</span>
                        <span className="shrink-0 text-xs text-neutral-500">{brl.format(n.received)}</span>
                      </div>
                      <p className="mt-0.5 truncate pl-[18px] text-xs text-neutral-500">{s.text}</p>
                      {s.pct != null && <Bar pct={s.pct} className="mt-1.5 h-1.5" />}
                    </button>
                  </li>
                );
              })}
          </ul>
          {sharkOpen.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-1.5">
              {sharkOpen.slice(0, 4).map((a) => (
                <span key={a.id} className="rounded-full bg-[#f2f2ee] px-2.5 py-1 text-[11px]">
                  {artName(a)} — {stageLabel(a.status)}
                </span>
              ))}
            </div>
          )}
        </section>

        {/* ---------- Stefanini ---------- */}
        <section className={cn(card, "min-w-0")} aria-label="Stefanini">
          <Head title="Stefanini" sub={`${stefanini.clients.length} cliente(s) · ${openOpps.length} oportunidade(s) abertas`} onClick={() => go("stefanini")} />
          <div className="mt-4">
            <div className="flex items-end justify-between">
              <p className="text-3xl font-light">{goal ? `${Math.round(pct * 100)}%` : "—"}</p>
              <p className="text-xs text-neutral-500">{goal ? `faltam ${brlShort(Math.max(0, goal - stefanini.sold))}` : "sem meta"}</p>
            </div>
            <Bar pct={pct} className="mt-2" />
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <div className="rounded-2xl bg-[#f6f6f3] p-3">
              <p className="flex items-center gap-1.5 text-xs text-neutral-500">
                <Briefcase className="h-3.5 w-3.5" /> Pipeline
              </p>
              <p className="mt-1 text-lg font-light">{brlShort(pipe)}</p>
            </div>
            <div className="rounded-2xl bg-[#f6f6f3] p-3">
              <p className="text-xs text-neutral-500">Ponderado</p>
              <p className="mt-1 text-lg font-light">{brlShort(weighted)}</p>
            </div>
          </div>
          <p className="mt-4 text-xs text-neutral-500">Ações deste mês</p>
          <ul className="mt-1.5 space-y-1.5 text-sm">
            {actions.length === 0 && <li className="text-neutral-400">Nenhuma ação pendente.</li>}
            {actions.slice(0, 3).map((a) => (
              <li key={a.id} className="flex gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-ink" />
                <span className="min-w-0">{a.text}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* ---------- tarefas ---------- */}
        <section className={cn(card, "min-w-0")} aria-label="Resumo de tarefas">
          <Head title="Tarefas" sub={`${doneTasks} de ${tasks.length} concluídas`} onClick={() => go("diario")} />
          <Bar pct={tasks.length ? doneTasks / tasks.length : 0} className="mt-4" />
          <ul className="mt-4 space-y-2">
            {(Object.keys(TASK_GROUPS) as (keyof typeof TASK_GROUPS)[]).map((g) => {
              const all = tasks.filter((t) => t.group === g);
              const open = all.filter((t) => !t.done).length;
              return (
                <li key={g} className="flex items-center gap-3 rounded-2xl bg-[#f6f6f3] px-3 py-2.5">
                  <span className={cn("h-3 w-3 shrink-0 rounded-full ring-1 ring-ink/10", TASK_GROUPS[g].dot)} />
                  <span className="min-w-0 flex-1 text-sm">{TASK_GROUPS[g].label}</span>
                  <span className="text-sm tabular-nums">
                    {open} <span className="text-xs text-neutral-500">pendente(s)</span>
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="mt-4 flex items-center gap-1.5 text-xs text-neutral-500">
            <ListChecks className="h-3.5 w-3.5" /> {pending.length ? `Próxima: ${pending[0].text}` : "Tudo em dia!"}
          </p>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-neutral-500">
            <CalendarClock className="h-3.5 w-3.5" /> {agenda.filter((a) => dayDiff(a.date) <= 7).length} item(ns) na agenda dos próximos 7 dias
          </p>
        </section>
      </div>
    </div>
  );
}
