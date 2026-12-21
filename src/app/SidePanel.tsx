/**
 * Painel lateral contextual (a coluna detalhada ao lado dos ícones).
 * Cada menu mostra aqui algo útil para o tema dele; a Home e os demais menus
 * continuam mostrando a lista de menus (`fallback`).
 */
import { useMemo, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import { ArrowUpRight, Check, ChevronDown, ChevronLeft, ChevronRight, Cpu, Lock, MessageCircle, Phone, Plus, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { TASK_GROUPS, type Task, type TaskGroup } from "@/features/tarefas/TaskBlocks";
import type { CofrinhoStore } from "@/features/cofrinho/store";
import { BANKS, SPEND_CATEGORIES, addMonths, billStatus, brl, monthKey, monthName, todayIso, shortDate as cofShort } from "@/features/cofrinho/data";
import { balanceAt, debtInfo, subActive } from "@/features/cofrinho/engine";
import { Donut } from "@/features/cofrinho/ui";
import { artName, daysUntil, isDone, stageLabel, type SharkStore } from "@/features/shark/Shark";
import { STAGES as OPP_STAGES, activityDays, activityOrder, brlShort, digits, fmtDate, isActivityLate, isOpen, stageOf, type StefaniniStore } from "@/features/stefanini/data";

export type PanelMenu = "home" | "cofrinho" | "shark" | "stefanini" | "stefanini2" | "stefanini3" | "diario" | "atividades" | "bordo" | "orbital" | "perfil";

type Props = {
  active: PanelMenu;
  title: string;
  description: string;
  icon: ReactNode;
  locked: boolean;
  fallback: ReactNode;
  tasks: Task[];
  setTasks: Dispatch<SetStateAction<Task[]>>;
  cofrinho: CofrinhoStore;
  shark: SharkStore;
  stefanini: StefaniniStore;
  go: (menu: PanelMenu) => void;
};

/* peças visuais do painel escuro */
const box = "rounded-[20px] bg-gradient-to-br from-[#262626] to-[#151515] p-3.5";
const label = "text-xs text-white/55";
const shortDate = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

export function SidePanel(p: Props) {
  const contextual = ["cofrinho", "shark", "stefanini", "diario", "atividades"].includes(p.active);
  if (!contextual) return <>{p.fallback}</>;

  return (
    <div className="flex flex-col gap-3">
      {/* nome do menu aberto */}
      <div className="flex items-center gap-3 rounded-[22px] bg-acid p-3.5 text-ink" data-testid="painel-titulo">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ink text-acid [&_svg]:h-4 [&_svg]:w-4">{p.icon}</span>
        <div className="min-w-0">
          <p className="text-lg font-medium leading-tight">{p.title}</p>
          <p className="truncate text-xs text-ink/60">{p.description}</p>
        </div>
      </div>

      {p.locked ? (
        <div className={cn(box, "flex flex-col items-center gap-2 py-8 text-center")}>
          <Lock className="h-6 w-6 text-acid" />
          <p className="text-sm">Menu bloqueado</p>
          <p className="text-xs text-white/50">Desbloqueie para ver os detalhes aqui.</p>
        </div>
      ) : (
        <>
          {p.active === "cofrinho" && <CofrinhoPanel store={p.cofrinho} />}
          {p.active === "shark" && <SharkPanel store={p.shark} tasks={p.tasks} setTasks={p.setTasks} />}
          {p.active === "stefanini" && <StefaniniPanel store={p.stefanini} />}
          {(p.active === "diario" || p.active === "atividades") && <TarefasPanel tasks={p.tasks} go={p.go} />}
        </>
      )}
    </div>
  );
}

function PanelLink({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button onClick={onClick} className="mt-2 flex items-center gap-1 text-xs text-acid hover:underline">
      {children} <ArrowUpRight className="h-3 w-3" />
    </button>
  );
}

/* ======================= Cofrinho: mini dashboards ======================= */
function CofrinhoPanel({ store }: { store: CofrinhoStore }) {
  const { month, bills: allBills, invoices, debts, subscriptions, autoSubs, setTab, setMonth, ledger, flows } = store;
  const bills = allBills.filter((b) => !b.canceledAt);
  const monthBills = bills.filter((b) => monthKey(b.due) === month);
  const pending = monthBills.filter((b) => !b.paidAt);
  const toPay = pending.reduce((a, b) => a + b.amount, 0);
  const late = pending.filter((b) => billStatus(b) === "atrasada");
  const soon = pending.filter((b) => billStatus(b) === "vencendo");
  const paid = monthBills.filter((b) => b.paidAt);
  /* mesmo motor do Cofrinho: saldo de hoje, sem misturar com projeção */
  const balance = balanceAt(ledger, flows, todayIso());
  const sum = (l: { amount: number }[]) => l.reduce((a, b) => a + b.amount, 0);

  /* gastos no cartão por categoria */
  const cats = useMemo(() => {
    const map = new Map<string, number>();
    invoices.filter((i) => monthKey(i.due) === month).forEach((i) => i.items.forEach((it) => map.set(it.category, (map.get(it.category) ?? 0) + it.amount)));
    return [...map.entries()].sort((a, b) => b[1] - a[1]).map(([l, v]) => ({ label: l, value: v, color: SPEND_CATEGORIES[l]?.color ?? "#a3a3a3" }));
  }, [invoices, month]);
  const catTotal = cats.reduce((a, c) => a + c.value, 0);

  /* contas dos últimos 6 meses */
  const history = Array.from({ length: 6 }, (_, i) => addMonths(month, i - 5)).map((m) => ({ m, v: bills.filter((b) => monthKey(b.due) === m).reduce((a, b) => a + b.amount, 0) }));
  const maxH = Math.max(1, ...history.map((h) => h.v));

  const debtLeft = debts.reduce((a, d) => a + debtInfo(d).balance, 0);
  const debtTotal = debts.reduce((a, d) => a + d.total, 0);
  const subsMonth = [...autoSubs, ...subscriptions].filter(subActive).reduce((a, s) => a + (s.cycle === "mensal" ? s.amount : s.amount / 12), 0);

  return (
    <>
      <div className="flex items-center justify-between px-1">
        <button aria-label="Mês anterior" onClick={() => setMonth(addMonths(month, -1))} className="grid h-7 w-7 place-items-center rounded-full bg-white/10 hover:bg-white/20">
          <ChevronLeft className="h-4 w-4" />
        </button>
        <span className="text-sm">
          {monthName(month)} {month.slice(0, 4)}
        </span>
        <button aria-label="Próximo mês" onClick={() => setMonth(addMonths(month, 1))} className="grid h-7 w-7 place-items-center rounded-full bg-white/10 hover:bg-white/20">
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      <div className={box}>
        <p className={label}>Saldo atual</p>
        <p className={cn("text-2xl font-light", balance < 0 && "text-red-300")}>{brl.format(balance)}</p>
        <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
          <div>
            <p className="text-white/50">Falta pagar</p>
            <p className="text-sm" data-testid="painel-falta">
              {brl.format(toPay)}
            </p>
          </div>
          <div>
            <p className="text-white/50">Disponível</p>
            <p className={cn("text-sm", balance - toPay < 0 ? "text-red-300" : "text-acid")}>{brl.format(balance - toPay)}</p>
          </div>
        </div>
      </div>

      {/* rosca: situação das contas */}
      <div className={cn(box, "flex items-center gap-3")}>
        <Donut
          size={84}
          data={[
            { label: "Pagas", value: sum(paid), color: "#d6f35b" },
            { label: "A vencer", value: sum(pending) - sum(late) - sum(soon), color: "#6b6b6b" },
            { label: "Vencendo", value: sum(soon), color: "#fcd34d" },
            { label: "Atrasadas", value: sum(late), color: "#ef4444" },
          ]}
          center={<span className="text-[11px]">{monthBills.length}</span>}
        />
        <ul className="min-w-0 flex-1 space-y-1 text-xs">
          <li className="flex justify-between"><span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-acid" />Pagas</span>{paid.length}</li>
          <li className="flex justify-between"><span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-[#6b6b6b]" />A vencer</span>{pending.length - late.length - soon.length}</li>
          <li className="flex justify-between text-amber-300"><span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-amber-300" />Vencendo</span>{soon.length}</li>
          <li className="flex justify-between text-red-300"><span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-red-500" />Atrasadas</span>{late.length}</li>
        </ul>
      </div>

      {/* próximas contas */}
      <div className={box}>
        <p className={label}>Próximas contas</p>
        <ul className="mt-2 space-y-1.5">
          {pending.length === 0 && <li className="text-xs text-white/50">Tudo pago neste mês.</li>}
          {[...pending]
            .sort((a, b) => (a.due < b.due ? -1 : 1))
            .slice(0, 5)
            .map((b) => {
              const st = billStatus(b);
              return (
                <li key={b.id} className="flex items-center gap-2 text-xs">
                  <i className={cn("h-2 w-2 shrink-0 rounded-full", st === "atrasada" ? "bg-red-500" : st === "vencendo" ? "bg-amber-300" : "bg-white/30")} />
                  <span className="min-w-0 flex-1 truncate">{b.name}</span>
                  <span className={cn("text-white/50", st === "atrasada" && "text-red-300", st === "vencendo" && "text-amber-300")}>{cofShort(b.due).slice(0, 5)}</span>
                  <span className="tabular-nums">{brl.format(b.amount).replace("R$", "").trim()}</span>
                </li>
              );
            })}
        </ul>
        <PanelLink onClick={() => setTab("painel")}>Controle de pagamento</PanelLink>
      </div>

      {/* contas por mês */}
      <div className={box}>
        <p className={label}>Contas nos últimos 6 meses</p>
        <div className="mt-2 flex h-20 items-end gap-1.5">
          {history.map((h) => (
            <button key={h.m} onClick={() => setMonth(h.m)} className="flex h-full flex-1 flex-col items-center justify-end gap-1" title={`${monthName(h.m)}: ${brl.format(h.v)}`}>
              <span className={cn("w-full rounded-t", h.m === month ? "bg-acid" : "bg-white/25")} style={{ height: `${(h.v / maxH) * 100}%` }} />
              <span className="text-[9px] text-white/50">{monthName(h.m, "short").slice(0, 3)}</span>
            </button>
          ))}
        </div>
      </div>

      {/* cartões */}
      <div className={box}>
        <p className={label}>Gastos no cartão</p>
        {catTotal === 0 ? (
          <p className="mt-2 text-xs text-white/50">Sem faturas neste mês.</p>
        ) : (
          <>
            <p className="text-lg font-light">{brl.format(catTotal)}</p>
            <div className="mt-2 flex h-2 overflow-hidden rounded-full">
              {cats.map((c) => (
                <span key={c.label} style={{ width: `${(c.value / catTotal) * 100}%`, background: c.color }} />
              ))}
            </div>
            <ul className="mt-2 space-y-1 text-xs">
              {cats.slice(0, 4).map((c) => (
                <li key={c.label} className="flex items-center gap-1.5">
                  <i className="h-2 w-2 rounded-full" style={{ background: c.color === "#0d0d0d" ? "#fff" : c.color }} />
                  <span className="flex-1">{c.label}</span>
                  <span className="text-white/60">{Math.round((c.value / catTotal) * 100)}%</span>
                </li>
              ))}
            </ul>
            <div className="mt-2 flex gap-1.5">
              {invoices
                .filter((i) => monthKey(i.due) === month)
                .map((i) => (
                  <span key={i.id} title={`${BANKS[i.bank].name} •${i.last4}`} className="h-5 w-8 rounded" style={{ background: BANKS[i.bank].bg }} />
                ))}
            </div>
          </>
        )}
        <PanelLink onClick={() => setTab("faturas")}>Abrir faturas</PanelLink>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button onClick={() => setTab("painel")} className={cn(box, "text-left")}>
          <p className={label}>Dívidas</p>
          <p className="text-sm">{brlShort(debtLeft)}</p>
          <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/10">
            <div className="h-full bg-acid" style={{ width: `${debtTotal ? ((debtTotal - debtLeft) / debtTotal) * 100 : 0}%` }} />
          </div>
        </button>
        <button onClick={() => setTab("assinaturas")} className={cn(box, "text-left")}>
          <p className={label}>Assinaturas</p>
          <p className="text-sm">{brl.format(subsMonth)}</p>
          <p className="text-[10px] text-white/50">por mês</p>
        </button>
      </div>
    </>
  );
}

/* ======================= Shark: a fazer + calendário ======================= */
function SharkPanel({ store, tasks, setTasks }: { store: SharkStore; tasks: Task[]; setTasks: Dispatch<SetStateAction<Task[]>> }) {
  const [view, setView] = useState<"fazer" | "calendario">("fazer");
  const { arts, clients } = store;
  const order = ["cliente", "ajustes", "revisao_interna", "aprovado", "criacao", "aguardando", "briefing"];
  const active = arts
    .filter((a) => !isDone(a))
    .sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status) || (a.deadline ?? "9").localeCompare(b.deadline ?? "9"));
  const client = (id: number) => clients.find((c) => c.id === id);

  return (
    <>
      <div role="tablist" className="grid grid-cols-2 rounded-full bg-white/[0.06] p-1 text-sm">
        {(["fazer", "calendario"] as const).map((v) => (
          <button key={v} role="tab" aria-selected={view === v} onClick={() => setView(v)} className={cn("rounded-full py-1.5", view === v ? "bg-acid text-ink" : "text-white/70")}>
            {v === "fazer" ? "A fazer" : "Calendário"}
          </button>
        ))}
      </div>

      {view === "fazer" ? (
        <>
          <MiniTasks group="shark" tasks={tasks} setTasks={setTasks} />
          <div className={box} data-testid="painel-artes">
            <p className={label}>Artes em andamento</p>
            <ul className="mt-2 space-y-2">
              {active.length === 0 && <li className="text-xs text-white/50">Nenhuma arte no quadro.</li>}
              {active.slice(0, 8).map((a) => {
                const d = a.deadline ? daysUntil(a.deadline) : null;
                return (
                  <li key={a.id} className="text-xs">
                    <button onClick={() => store.setTab("quadro")} className="flex w-full items-center gap-2 text-left">
                      <i className="h-2 w-2 shrink-0 rounded-full" style={{ background: client(a.clientId)?.color }} />
                      <span className="min-w-0 flex-1 truncate">
                        {artName(a)} — {stageLabel(a.status)}
                      </span>
                      {a.deadline && d != null && (
                        <span className={cn("shrink-0", d < 0 ? "text-red-300" : d <= 2 ? "text-acid" : "text-white/50")}>{d < 0 ? `${-d}d atraso` : d === 0 ? "hoje" : shortDate(a.deadline)}</span>
                      )}
                    </button>
                    <p className="pl-4 text-[11px] text-white/45">{client(a.clientId)?.name}</p>
                  </li>
                );
              })}
              {active.length > 8 && <li className="text-[11px] text-white/45">+ {active.length - 8} no quadro</li>}
            </ul>
          </div>
        </>
      ) : (
        <SharkCalendar store={store} />
      )}
    </>
  );
}

function SharkCalendar({ store }: { store: SharkStore }) {
  const now = new Date();
  const [cursor, setCursor] = useState(new Date(now.getFullYear(), now.getMonth(), 1));
  const [picked, setPicked] = useState<string | null>(null);
  const y = cursor.getFullYear();
  const m = cursor.getMonth();
  const key = `${y}-${String(m + 1).padStart(2, "0")}`;
  const days = new Date(y, m + 1, 0).getDate();
  const lead = new Date(y, m, 1).getDay();
  type Item = { id: number; date: string; text: string; done: boolean; late: boolean };
  const byDay = new Map<string, Item[]>();
  const cname = (id: number) => store.clients.find((c) => c.id === id)?.name ?? "";
  store.arts.forEach((a) => {
    if (a.deadline?.startsWith(key))
      byDay.set(a.deadline, [...(byDay.get(a.deadline) ?? []), { id: a.id, date: a.deadline, text: `${artName(a)} · ${cname(a.clientId)}`, done: isDone(a), late: !isDone(a) && daysUntil(a.deadline) < 0 }]);
  });
  const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const list = picked ? byDay.get(picked) ?? [] : [...byDay.values()].flat().sort((a, b) => (a.date < b.date ? -1 : 1));

  return (
    <>
      <div className={box} data-testid="calendario-shark">
        <div className="flex items-center justify-between">
          <button aria-label="Mês anterior" onClick={() => setCursor(new Date(y, m - 1, 1))} className="grid h-7 w-7 place-items-center rounded-full bg-white/10 hover:bg-white/20">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="text-sm">{(() => { const t = cursor.toLocaleDateString("pt-BR", { month: "long", year: "numeric" }); return t.charAt(0).toUpperCase() + t.slice(1); })()}</span>
          <button aria-label="Próximo mês" onClick={() => setCursor(new Date(y, m + 1, 1))} className="grid h-7 w-7 place-items-center rounded-full bg-white/10 hover:bg-white/20">
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-3 grid grid-cols-7 gap-1 text-center text-[10px] text-white/40">
          {["D", "S", "T", "Q", "Q", "S", "S"].map((d, i) => (
            <span key={i}>{d}</span>
          ))}
        </div>
        <div className="mt-1 grid grid-cols-7 gap-1 text-center text-xs">
          {Array.from({ length: lead }, (_, i) => (
            <span key={`e${i}`} />
          ))}
          {Array.from({ length: days }, (_, i) => {
            const iso = `${key}-${String(i + 1).padStart(2, "0")}`;
            const items = byDay.get(iso) ?? [];
            const late = items.some((p) => p.late);
            return (
              <button
                key={iso}
                onClick={() => setPicked(picked === iso ? null : iso)}
                aria-label={`${i + 1}: ${items.length} prazo(s)`}
                className={cn(
                  "relative grid aspect-square place-items-center rounded-lg",
                  iso === todayKey && "ring-1 ring-acid",
                  picked === iso ? "bg-acid text-ink" : items.length ? "bg-white/10" : "text-white/60 hover:bg-white/5"
                )}
              >
                {i + 1}
                {items.length > 0 && <i className={cn("absolute bottom-0.5 h-1 w-1 rounded-full", late ? "bg-red-500" : picked === iso ? "bg-ink" : "bg-acid")} />}
              </button>
            );
          })}
        </div>
      </div>
      <div className={box}>
        <p className={label}>{picked ? `Prazos em ${shortDate(picked)}` : "Prazos de artes no mês"}</p>
        <ul className="mt-2 space-y-1.5 text-xs">
          {list.length === 0 && <li className="text-white/50">Nenhum prazo. Defina prazos ao criar artes.</li>}
          {list.map((p) => (
            <li key={p.id} className="flex gap-2">
              <span className="w-10 shrink-0 text-white/50">{shortDate(p.date)}</span>
              <span className={cn("min-w-0 flex-1 truncate", p.done && "text-white/40 line-through", p.late && "text-red-300")}>{p.text}</span>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

function MiniTasks({ group, tasks, setTasks }: { group: TaskGroup; tasks: Task[]; setTasks: Dispatch<SetStateAction<Task[]>> }) {
  const [text, setText] = useState("");
  const list = tasks.filter((t) => t.group === group);
  const g = TASK_GROUPS[group];
  return (
    <div className={cn("rounded-[20px] p-3.5", g.block)}>
      <p className="text-[10.5px] font-extrabold uppercase tracking-[0.14em] opacity-75">Tarefas {g.label}</p>
      <ul className="mt-2 space-y-1">
        {list.map((t) => (
          <li key={t.id}>
            <button
              onClick={() => setTasks((all) => all.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)))}
              className="flex w-full items-start gap-2 rounded-lg px-1 py-1 text-left text-xs hover:bg-black/10"
              role="checkbox"
              aria-checked={t.done}
            >
              <span className={cn("mt-px grid h-4 w-4 shrink-0 place-items-center rounded-full border border-current", t.done && g.check)}>{t.done && <Check className="h-2.5 w-2.5" />}</span>
              <span className={cn(t.done && "line-through opacity-50")}>{t.text}</span>
            </button>
          </li>
        ))}
      </ul>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          setTasks((all) => [...all, { id: Date.now(), text: text.trim(), done: false, group }]);
          setText("");
        }}
        className="mt-2 flex gap-1.5"
      >
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Nova tarefa..." aria-label={`Nova tarefa ${g.label} (painel)`} className="h-8 min-w-0 flex-1 rounded-full bg-white/85 px-3 text-xs text-ink outline-none" />
        <button type="submit" aria-label="Adicionar" className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-full", g.button)}>
          <Plus className="h-3.5 w-3.5" />
        </button>
      </form>
    </div>
  );
}

/* ======================= Stefanini: tudo unificado ======================= */
type Section = "oportunidades" | "atividades" | "contatos" | "clientes" | "fechamentos";

function StefaniniPanel({ store }: { store: StefaniniStore }) {
  const { clients, contacts, opps, activities, plan, sold, goClient, goActivities, setActivityStatus, setTab, setOpenClient } = store;
  const [open, setOpen] = useState<Section | null>("oportunidades");
  const [q, setQ] = useState("");
  const query = q.trim().toLowerCase();
  const clientName = (id: number) => clients.find((c) => c.id === id)?.name ?? "";
  const pct = plan.goal ? Math.min(100, Math.round((sold / plan.goal) * 100)) : 0;
  const match = (...s: string[]) => !query || s.some((x) => x.toLowerCase().includes(query));

  const allOpps = opps
    .filter((o) => match(o.title, clientName(o.clientId), o.notes))
    .sort((a, b) => Number(isOpen(b)) - Number(isOpen(a)) || b.value - a.value);
  const allActivities = activities
    .filter((a) => a.status !== "feita" && match(a.title, a.notes, a.clientId ? clientName(a.clientId) : ""))
    .sort(activityOrder);
  const allContacts = contacts.filter((c) => match(c.name, c.role, c.phone, c.email, c.does, clientName(c.clientId)));
  const allClients = clients.filter((c) => match(c.name, c.segment, c.city));
  const nextClose = opps.filter(isOpen).sort((a, b) => (a.closeDate < b.closeDate ? -1 : 1));

  const toggle = (s: Section) => setOpen((o) => (o === s ? null : s));
  const openTab = (t: "inicio" | "oportunidades" | "contatos" | "clientes") => {
    setTab(t);
    setOpenClient(null);
  };

  return (
    <>
      <button onClick={() => openTab("inicio")} className={cn(box, "text-left")} data-testid="painel-meta">
        <div className="flex items-center justify-between">
          <p className={label}>Meta {plan.year}</p>
          <span className="rounded-full bg-acid px-2 py-0.5 text-[11px] font-medium text-ink">{pct}%</span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
          <div className="h-full rounded-full bg-acid" style={{ width: `${pct}%` }} />
        </div>
        <div className="mt-2 flex justify-between text-xs">
          <span>
            <span className="text-white/50">Vendido </span>
            {brlShort(sold)}
          </span>
          <span>
            <span className="text-white/50">Falta </span>
            {brlShort(Math.max(0, plan.goal - sold))}
          </span>
        </div>
      </button>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/40" />
        <input
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            if (!open) setOpen("contatos");
          }}
          placeholder="Buscar em tudo..."
          aria-label="Buscar clientes, contatos, oportunidades e atividades"
          className="h-10 w-full rounded-full bg-white/[0.07] pl-9 pr-3 text-sm text-white outline-none placeholder:text-white/40 focus-visible:ring-2 focus-visible:ring-acid"
        />
      </div>

      <Accordion title="Oportunidades" count={allOpps.length} open={open === "oportunidades"} onToggle={() => toggle("oportunidades")} onAll={() => openTab("oportunidades")}>
        {allOpps.map((o) => {
          const st = stageOf(o.stage);
          return (
            <li key={o.id}>
              <button onClick={() => goClient(o.clientId)} className="w-full rounded-xl px-2 py-1.5 text-left hover:bg-white/5" data-panel-opp={o.title}>
                <p className={cn("text-xs leading-snug", !isOpen(o) && "text-white/45")}>{o.title}</p>
                <div className="mt-0.5 flex items-center gap-1.5 text-[11px]">
                  <span className="truncate text-white/50">{clientName(o.clientId)}</span>
                  <span className="ml-auto shrink-0 tabular-nums">{brlShort(o.value)}</span>
                  <span className={cn("shrink-0 rounded-full px-1.5 py-px text-[10px]", st.cls)}>{st.label}</span>
                </div>
              </button>
            </li>
          );
        })}
      </Accordion>

      <Accordion title="Atividades" count={allActivities.length} open={open === "atividades"} onToggle={() => toggle("atividades")} onAll={() => goActivities(null)}>
        {allActivities.length === 0 && <li className="px-2 py-1.5 text-xs text-white/45">Nada em aberto.</li>}
        {allActivities.map((a) => {
          const late = isActivityLate(a);
          const d = activityDays(a);
          return (
            <li key={a.id} className="flex items-start gap-2 rounded-xl px-2 py-1.5 hover:bg-white/5" data-panel-activity={a.title}>
              <button
                onClick={() => setActivityStatus(a.id, "feita")}
                aria-label={`Concluir ${a.title}`}
                className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full border border-white/30 hover:border-acid hover:text-acid"
              >
                <Check className="h-2.5 w-2.5 opacity-0 hover:opacity-100" />
              </button>
              <button onClick={() => (a.clientId ? goClient(a.clientId) : goActivities(null))} className="min-w-0 flex-1 text-left">
                <p className="text-xs leading-snug">{a.title}</p>
                <div className="mt-0.5 flex items-center gap-1.5 text-[11px]">
                  <span className="truncate text-white/50">{a.clientId ? clientName(a.clientId) : "Sem cliente"}</span>
                  <span className={cn("ml-auto shrink-0", late ? "text-red-400" : "text-white/60")}>
                    {d === null ? "sem prazo" : late ? `atrasada ${-d}d` : d === 0 ? "hoje" : fmtDate(a.due)}
                  </span>
                </div>
              </button>
            </li>
          );
        })}
      </Accordion>

      <Accordion title="Contatos" count={allContacts.length} open={open === "contatos"} onToggle={() => toggle("contatos")} onAll={() => openTab("contatos")}>
        {allContacts.map((c) => {
          const phone = digits(c.phone);
          return (
            <li key={c.id} className="flex items-center gap-2 rounded-xl px-2 py-1.5 hover:bg-white/5" data-panel-contact={c.name}>
              <button onClick={() => goClient(c.clientId)} className="min-w-0 flex-1 text-left">
                <p className="truncate text-xs">
                  {c.name}
                  {c.primary && <span className="text-acid"> ★</span>}
                </p>
                <p className="truncate text-[11px] text-white/50">
                  {c.role} · {clientName(c.clientId)}
                </p>
              </button>
              {phone && (
                <>
                  <a href={`tel:+55${phone}`} aria-label={`Ligar para ${c.name}`} className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-white/10 hover:bg-acid hover:text-ink">
                    <Phone className="h-3 w-3" />
                  </a>
                  <a href={`https://wa.me/55${phone}`} target="_blank" rel="noreferrer" aria-label={`WhatsApp de ${c.name}`} className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-white/10 hover:bg-acid hover:text-ink">
                    <MessageCircle className="h-3 w-3" />
                  </a>
                </>
              )}
            </li>
          );
        })}
      </Accordion>

      <Accordion title="Clientes e projetos" count={allClients.length} open={open === "clientes"} onToggle={() => toggle("clientes")} onAll={() => openTab("clientes")}>
        {allClients.map((c) => (
          <li key={c.id} className="flex items-center gap-2 rounded-xl px-2 py-1.5 hover:bg-white/5">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-[10px] font-semibold text-ink" style={{ background: c.color }}>
              {c.name.slice(0, 2).toUpperCase()}
            </span>
            <button onClick={() => goClient(c.id)} className="min-w-0 flex-1 text-left">
              <p className="truncate text-xs">{c.name}</p>
              <p className="truncate text-[11px] text-white/50">{c.segment}</p>
            </button>
            <button onClick={() => goClient(c.id, "tecnico")} title="Visão técnica" aria-label={`Visão técnica de ${c.name}`} className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-white/10 hover:bg-acid hover:text-ink">
              <Cpu className="h-3 w-3" />
            </button>
          </li>
        ))}
      </Accordion>

      <Accordion title="Próximos fechamentos" count={nextClose.length} open={open === "fechamentos"} onToggle={() => toggle("fechamentos")}>
        {nextClose.map((o) => (
          <li key={o.id}>
            <button onClick={() => goClient(o.clientId)} className="flex w-full items-center gap-2 rounded-xl px-2 py-1.5 text-left hover:bg-white/5">
              <span className="w-12 shrink-0 text-[11px] text-white/50">{fmtDate(o.closeDate).slice(0, 6)}</span>
              <span className="min-w-0 flex-1 truncate text-xs">{o.title}</span>
              <span className="shrink-0 text-[11px] text-acid">{o.probability}%</span>
            </button>
          </li>
        ))}
      </Accordion>

      <div className={cn(box, "grid grid-cols-4 gap-1 text-center")}>
        {OPP_STAGES.slice(0, 4).map((s) => {
          const n = opps.filter((o) => o.stage === s.id).length;
          return (
            <button key={s.id} onClick={() => openTab("oportunidades")} className="rounded-lg py-1 hover:bg-white/5">
              <p className="text-lg font-light">{n}</p>
              <p className="truncate text-[9px] text-white/50">{s.label}</p>
            </button>
          );
        })}
      </div>
    </>
  );
}

function Accordion({ title, count, open, onToggle, onAll, children }: { title: string; count: number; open: boolean; onToggle: () => void; onAll?: () => void; children: ReactNode }) {
  return (
    <div className={cn("rounded-[20px]", open ? "bg-ink-800" : "bg-white/[0.04]")}>
      <button onClick={onToggle} aria-expanded={open} className="flex w-full items-center gap-2 px-3.5 py-3 text-left text-sm">
        <span className="flex-1">{title}</span>
        <span className={cn("rounded-full px-2 py-0.5 text-[11px]", open ? "bg-acid text-ink" : "bg-white/10")}>{count}</span>
        <ChevronDown className={cn("h-4 w-4 text-white/50 transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="px-1.5 pb-2">
          <ul className="max-h-[320px] space-y-0.5 overflow-y-auto [scrollbar-width:thin]">{children}</ul>
          {onAll && (
            <button onClick={onAll} className="ml-2 mt-1 flex items-center gap-1 text-xs text-acid hover:underline">
              Abrir em tela cheia <ArrowUpRight className="h-3 w-3" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/* ======================= Tarefas ======================= */
function TarefasPanel({ tasks, go }: { tasks: Task[]; go: (m: PanelMenu) => void }) {
  return (
    <>
      {(["pessoal", "stefanini", "shark"] as const).map((g) => {
        const list = tasks.filter((t) => t.group === g);
        const done = list.filter((t) => t.done).length;
        const pending = list.filter((t) => !t.done);
        return (
          <div key={g} className={box}>
            <div className="flex items-center justify-between">
              <p className="flex items-center gap-2 text-sm">
                <i className={cn("h-2.5 w-2.5 rounded-full", TASK_GROUPS[g].dot)} />
                {TASK_GROUPS[g].label}
              </p>
              <span className="text-xs text-white/50">
                {done}/{list.length}
              </span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div className={cn("h-full rounded-full", TASK_GROUPS[g].dot)} style={{ width: `${list.length ? (done / list.length) * 100 : 0}%` }} />
            </div>
            <ul className="mt-2 space-y-1 text-xs text-white/70">
              {pending.slice(0, 3).map((t) => (
                <li key={t.id} className="truncate">
                  • {t.text}
                </li>
              ))}
            </ul>
            {g !== "pessoal" && <PanelLink onClick={() => go(g)}>Abrir {TASK_GROUPS[g].label}</PanelLink>}
          </div>
        );
      })}
    </>
  );
}

