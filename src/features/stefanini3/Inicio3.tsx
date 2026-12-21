/** Início do Stefanini 3: atividades por prazo, meta de vendas, clientes com a marca, ações do mês e tarefas. */
import { useState, type Dispatch, type FormEvent, type ReactNode, type SetStateAction } from "react";
import { AlertTriangle, ArrowUpRight, Building2, CalendarRange, Check, Clock, Inbox, ListChecks, Pencil, Plus, Target, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { field, whiteCard } from "@/features/cofrinho/ui";
import { TaskBlock, type Task } from "@/features/tarefas/TaskBlocks";
import { SectionTitle } from "@/features/stefanini/ClienteDetalhe";
import { MONTHS, brl, brlShort, parseBRL } from "@/features/stefanini/data";
import { actOrder, clientName, daysFromToday, fmtDay, isActOpen, nowIso, today, uid, type Activity } from "@/features/stefanini2/crm/model";
import { useCrm } from "@/features/stefanini2/crm/ui";
import { BrandClientMini, clientStatsOf } from "@/features/stefanini2/crm/marca";
import { openOpps, probOf, soldIn, wonIn } from "./vendas";

/* colunas no padrão bento da aba Tarefas: atrasada = rosa-choque, hoje = lavanda, 7 dias = lavanda clara, depois = escuro */
const COLS = [
  { id: "atrasadas", label: "Atrasadas", icon: <AlertTriangle />, bg: "#FF4FA3", dark: false },
  { id: "hoje", label: "Hoje", icon: <Clock />, bg: "#9B8CFF", dark: false },
  { id: "semana", label: "Próximos 7 dias", icon: <CalendarRange />, bg: "#C6BDFF", dark: false },
  { id: "depois", label: "Mais para frente", icon: <Inbox />, bg: "#161616", dark: true },
] as const;
type Col = (typeof COLS)[number]["id"];
const groupOf = (a: Activity): Col => {
  const d = daysFromToday(a.vencimento);
  if (d === null) return "depois";
  if (d < 0) return "atrasadas";
  if (d === 0) return "hoje";
  if (d <= 7) return "semana";
  return "depois";
};

export function Inicio3({ tasks, setTasks }: { tasks: Task[]; setTasks: Dispatch<SetStateAction<Task[]>> }) {
  const { store, setTab, go } = useCrm();
  const { plan, setPlan } = store;
  const [editGoal, setEditGoal] = useState(false);
  const [goalText, setGoalText] = useState("");
  const sold = soldIn(store, plan.year);
  const left = Math.max(0, plan.goal - sold);
  const pct = plan.goal ? Math.min(100, Math.round((sold / plan.goal) * 100)) : 0;
  const now = new Date();
  const monthsLeft = plan.year === now.getFullYear() ? 12 - now.getMonth() : plan.year > now.getFullYear() ? 12 : 0;
  const pace = plan.year === now.getFullYear() ? Math.round(((+now - +new Date(now.getFullYear(), 0, 1)) / (365.25 * 86_400_000)) * 100) : plan.year < now.getFullYear() ? 100 : 0;
  const open = openOpps(store);
  const pipeline = open.reduce((a, d) => a + (d.opp!.valor ?? 0), 0);
  const weighted = open.reduce((a, d) => a + ((d.opp!.valor ?? 0) * probOf(store, d)) / 100, 0);
  const recent = [...store.log].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 6);
  const monthActions = plan.actions.filter((a) => a.month === now.getMonth());

  const saveGoal = () => {
    const v = parseBRL(goalText);
    if (v !== null) setPlan((p) => ({ ...p, goal: v, monthly: Array.from({ length: 12 }, () => v / 12) }));
    setEditGoal(false);
  };

  return (
    <div className="space-y-3">
      <Atividades />

      <div className="grid gap-3 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="min-w-0 rounded-[24px] border border-[#222] p-5 text-white sm:p-7" style={{ background: "radial-gradient(80% 60% at 20% 120%, #9B8CFF44, transparent 70%), #121212" }}>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.16em] text-white/55">
                <Target className="h-4 w-4 text-acid" /> Meta de vendas {plan.year}
              </p>
              {editGoal ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    saveGoal();
                  }}
                  className="mt-2 flex gap-2"
                >
                  <input autoFocus value={goalText} onChange={(e) => setGoalText(e.target.value)} aria-label="Valor da meta" className="h-11 w-48 rounded-full bg-white/10 px-4 text-lg text-white outline-none focus-visible:ring-2 focus-visible:ring-acid" />
                  <Button type="submit" variant="lime" className="h-11 px-4">
                    <Check /> Salvar
                  </Button>
                </form>
              ) : (
                <p className="mt-2 flex items-center gap-2 text-[40px] font-black leading-[0.9] tracking-[-0.05em] sm:text-[64px]">
                  {brl.format(plan.goal)}
                  <button
                    onClick={() => {
                      setGoalText(String(plan.goal).replace(".", ","));
                      setEditGoal(true);
                    }}
                    aria-label="Editar meta"
                    className="grid h-8 w-8 place-items-center rounded-full bg-white/10 hover:bg-white/20"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                </p>
              )}
            </div>
            <span className="text-[44px] font-black leading-none tracking-[-0.06em] sm:text-[64px]">
              {pct}
              <sup className="text-[0.42em]">%</sup>
            </span>
          </div>
          <div className="mt-6 grid grid-cols-2 gap-2 sm:gap-3">
            <div className="min-w-0 rounded-[20px] bg-acid p-3 text-ink sm:p-4">
              <p className="text-[10.5px] font-extrabold uppercase tracking-[0.14em] text-ink/65">Já vendi</p>
              <p className="mt-2 text-xl font-black tabular-nums tracking-[-0.04em] sm:text-3xl">{brl.format(sold)}</p>
              <p className="text-xs font-semibold text-ink/65">{wonIn(store, plan.year).length} oportunidade(s) ganha(s)</p>
            </div>
            <div className="min-w-0 rounded-[20px] border border-[#222] bg-[#161616] p-3 sm:p-4">
              <p className="text-[10.5px] font-extrabold uppercase tracking-[0.14em] text-white/55">Falta vender</p>
              <p className="mt-2 text-xl font-black tabular-nums tracking-[-0.04em] sm:text-3xl">{brl.format(left)}</p>
              <p className="text-xs font-semibold text-white/55">
                {plan.goal <= 0 ? "Defina a meta do ano no lápis." : monthsLeft > 0 && left > 0 ? (monthsLeft === 1 ? `${brl.format(left)} para fechar este mês` : `${brl.format(left / monthsLeft)} por mês nos próximos ${monthsLeft} meses`) : left === 0 ? "Meta batida! 🎉" : "—"}
              </p>
            </div>
          </div>
          <div className="mt-5">
            <div className="relative h-10 overflow-hidden rounded-full bg-[#1e1e1e]" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Progresso da meta">
              <div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${pct ? Math.max(pct, 8) : 0}%`, background: "linear-gradient(90deg, #C2B9FF, #AB9EFF 35%, #B07FEB 65%, #F356AE)", boxShadow: "0 0 28px #AB9EFF66" }} />
            </div>
            <div className="relative mt-1 h-4 text-[11px] text-white/55">
              <span className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: `${Math.min(78, Math.max(22, pace))}%` }}>
                ▲ ritmo esperado hoje: {pace}%
              </span>
            </div>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <MiniStat label="Pipeline em aberto" value={brlShort(pipeline)} note={`${open.length} oportunidades`} onClick={() => setTab("oportunidades")} />
          <MiniStat label="Previsão ponderada" value={brlShort(weighted)} note="pela chance de cada estágio" lime />
          <MiniStat label="Clientes ativos" value={String(store.clients.filter((c) => c.status === "ativo").length)} note={`${store.clients.length} no total`} onClick={() => setTab("clientes")} />
          <MiniStat label="Contatos" value={String(store.contacts.length)} note="com organograma" onClick={() => setTab("contatos")} />
        </div>
      </div>

      <section className={whiteCard}>
        <div className="flex items-end justify-between gap-3">
          <SectionTitle icon={<Building2 />} title="Meus clientes" subtitle="Os mais movimentados primeiro · clique para abrir" />
          <button onClick={() => setTab("clientes")} className="text-sm text-neutral-500 hover:text-ink">
            Ver todos →
          </button>
        </div>
        <div className="-mx-5 mt-4 flex snap-x gap-3 overflow-x-auto px-5 pb-2 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-3 2xl:grid-cols-4">
          {!store.clients.length && <p className="text-sm text-neutral-500">Nenhum cliente cadastrado.</p>}
          {store.clients
            .map((c) => ({ c, st: clientStatsOf(store, c) }))
            .sort((x, y) => y.st.open + y.st.acts + y.st.projects - (x.st.open + x.st.acts + x.st.projects) || (y.st.temp ?? 0) - (x.st.temp ?? 0))
            .slice(0, 12)
            .map(({ c }) => (
              <BrandClientMini key={c.id} c={c} onOpen={() => go({ k: "cliente", id: c.id })} />
            ))}
        </div>
      </section>

      <div className="grid items-start gap-3 md:grid-cols-2 xl:grid-cols-3">
        <section className={whiteCard}>
          <SectionTitle icon={<CalendarRange />} title={`Ações de ${MONTHS[now.getMonth()].toLowerCase()}`} subtitle="Do planejamento do ano" />
          <ul className="mt-4 space-y-2">
            {!monthActions.length && <li className="text-sm text-neutral-500">Nada planejado para este mês.</li>}
            {monthActions.map((a) => (
              <ActionItem key={a.id} id={a.id} />
            ))}
          </ul>
          <button onClick={() => setTab("planejamento")} className="mt-1 py-2 text-sm text-neutral-500 hover:text-ink md:mt-3 md:py-0">
            Abrir planejamento →
          </button>
        </section>
        <section className={whiteCard}>
          <SectionTitle icon={<ArrowUpRight />} title="Últimos acontecimentos" />
          <ol className="mt-4 space-y-3">
            {!recent.length && <li className="text-sm text-neutral-500">Nada registrado ainda.</li>}
            {recent.map((e) => {
              const c = store.clients.find((x) => x.id === e.clientId);
              return (
                <li key={e.id} className="flex gap-3">
                  <span className={cn("mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full", e.tipo === "decisao" || e.tipo === "conversao" ? "bg-emerald-500" : e.tipo === "encerramento" ? "bg-ink" : "bg-[#9B8CFF]")} />
                  <div className="min-w-0">
                    <p className="text-sm font-medium">{e.texto}</p>
                    <p className="text-xs text-neutral-500">
                      {fmtDay(e.at)}
                      {c && (
                        <>
                          {" · "}
                          <button onClick={() => go({ k: "cliente", id: c.id })} className="text-[#9B8CFF] hover:underline">
                            {clientName(c)}
                          </button>
                        </>
                      )}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
        <TaskBlock group="stefanini" tasks={tasks} setTasks={setTasks} />
      </div>
    </div>
  );
}

function Atividades() {
  const { store, setTab, go } = useCrm();
  const [title, setTitle] = useState("");
  const [clientId, setClientId] = useState("");
  const open = store.activities.filter(isActOpen).sort(actOrder);
  const groups: Record<Col, Activity[]> = { atrasadas: [], hoje: [], semana: [], depois: [] };
  for (const a of open) groups[groupOf(a)].push(a);
  const doneWeek = store.activities.filter((a) => a.status === "concluida" && (daysFromToday(a.concluidaEm) ?? -99) >= -7).length;
  const [err, setErr] = useState<string | null>(null);
  const add = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const r = store.saveActivity({
      id: uid(),
      titulo: title.trim(),
      descricao: "",
      tipo: "Tarefa",
      responsavel: store.me,
      criadoEm: nowIso(),
      vencimento: today(),
      hora: "",
      status: "pendente",
      prioridade: "media",
      clientId,
      origem: "cliente",
    });
    setErr(r);
    if (!r) setTitle("");
  };
  const openAct = (a: Activity) => (a.dealId ? go({ k: "negocio", id: a.dealId, sub: "atividades" }) : a.clientId ? go({ k: "cliente", id: a.clientId, sub: "atividades" }) : setTab("atividades"));
  return (
    <section className={cn(whiteCard, "p-4 sm:p-6")}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <SectionTitle
          icon={<ListChecks />}
          title="Minhas atividades"
          subtitle={open.length ? `${open.length} em aberto${groups.atrasadas.length ? ` · ${groups.atrasadas.length} atrasada${groups.atrasadas.length > 1 ? "s" : ""}` : ""} · ${doneWeek} feita${doneWeek === 1 ? "" : "s"} na semana` : "Nada pendente 🎉"}
        />
        <button onClick={() => setTab("atividades")} className="text-sm text-neutral-500 hover:text-ink">
          Abrir atividades →
        </button>
      </div>
      <form onSubmit={add} className="mt-4 flex flex-col gap-2 sm:flex-row">
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Nova atividade para hoje…" aria-label="Nova atividade" className={cn(field, "h-11 shrink-0 sm:flex-1")} />
        <div className="flex gap-2">
          <select value={clientId} onChange={(e) => setClientId(e.target.value)} aria-label="Cliente da atividade" className={cn(field, "h-11 min-w-0 flex-1 pr-8 sm:w-48 sm:flex-none")}>
            <option value="">Sem cliente</option>
            {store.clients.map((c) => (
              <option key={c.id} value={c.id}>
                {clientName(c)}
              </option>
            ))}
          </select>
          <Button type="submit" variant="lime" className="h-11 shrink-0 px-4" disabled={!title.trim()}>
            <Plus /> Adicionar
          </Button>
        </div>
      </form>
      {err && <p className="mt-2 text-sm text-rose-600">{err}</p>}
      <div className="mt-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
        {COLS.map((col) => {
          const items = groups[col.id];
          /* sem atrasadas, a coluna fica escura (o rosa só aparece quando há atraso) */
          const dark = col.dark || (col.id === "atrasadas" && !items.length);
          const bg = dark ? "#161616" : col.bg;
          const ink = dark ? "#f4f4f0" : "#000";
          return (
            <div key={col.id} data-col={col.id} className={cn("flex min-h-[150px] min-w-0 flex-col rounded-[22px] p-3 sm:p-4", dark && "border border-[#222]")} style={{ background: bg, color: ink }}>
              <div className="flex items-start justify-between gap-2 px-1">
                <p className="flex items-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-[0.14em] opacity-75 [&_svg]:h-3.5 [&_svg]:w-3.5">
                  {col.icon} {col.label}
                </p>
                <span className="text-[34px] font-black leading-[0.8] tracking-[-0.06em] tabular-nums sm:text-[44px]">{items.length}</span>
              </div>
              <ul className="mt-3 space-y-1.5">
                {!items.length && <li className="px-1 py-1 text-xs font-bold opacity-55">Nada aqui.</li>}
                {items.slice(0, 5).map((a) => {
                  const c = store.clients.find((x) => x.id === a.clientId);
                  return (
                    <li key={a.id} className="flex items-start gap-2 rounded-[16px] px-2.5 py-2" style={{ background: dark ? "#1e1e1e" : "rgba(0,0,0,.12)" }}>
                      <button
                        role="checkbox"
                        aria-checked={false}
                        aria-label={`Concluir ${a.titulo}`}
                        onClick={() => store.setActStatus(a.id, "concluida")}
                        className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border-[1.5px] transition-colors hover:bg-black"
                        style={{ borderColor: ink }}
                      />
                      <button onClick={() => openAct(a)} className="min-w-0 flex-1 text-left">
                        <span className="block text-sm font-bold leading-snug">{a.titulo}</span>
                        <span className="block truncate text-[11px] font-semibold opacity-65">
                          {c ? clientName(c) : "Geral"}
                          {a.vencimento && ` · ${fmtDay(a.vencimento).slice(0, 6)}`}
                          {a.prioridade === "alta" && " · alta"}
                        </span>
                      </button>
                    </li>
                  );
                })}
                {items.length > 5 && (
                  <li>
                    <button onClick={() => setTab("atividades")} className="px-1 text-xs font-bold underline opacity-70 hover:opacity-100">
                      + {items.length - 5} na central
                    </button>
                  </li>
                )}
              </ul>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function MiniStat({ label, value, note, lime, onClick }: { label: string; value: ReactNode; note: string; lime?: boolean; onClick?: () => void }) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag onClick={onClick} className={cn("flex min-h-[132px] flex-col rounded-[24px] p-4 text-left sm:p-5", lime ? "bg-acid text-black" : "border border-[#222] bg-[#121212] text-[#f4f4f0]", onClick && "transition-[filter] hover:brightness-110")}>
      <p className={cn("text-[10.5px] font-extrabold uppercase tracking-[0.14em]", lime ? "text-black/65" : "text-[#8a8a85]")}>{label}</p>
      <p className="mt-auto whitespace-nowrap pt-3 text-[28px] font-black leading-[0.9] tracking-[-0.05em] sm:text-[34px]">{value}</p>
      <p className={cn("mt-1 truncate text-xs font-semibold", lime ? "text-black/65" : "text-[#8a8a85]")}>{note}</p>
    </Tag>
  );
}

export function ActionItem({ id }: { id: string }) {
  const { store, go } = useCrm();
  const a = store.plan.actions.find((x) => x.id === id);
  if (!a) return null;
  const client = store.clients.find((c) => c.id === a.clientId);
  const toggle = () => store.setPlan((p) => ({ ...p, actions: p.actions.map((x) => (x.id === id ? { ...x, done: !x.done } : x)) }));
  return (
    <li className="flex items-start gap-2.5 rounded-xl bg-[#161616] px-3 py-2">
      <button role="checkbox" aria-checked={a.done} aria-label={a.text} onClick={toggle} className={cn("mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border-[1.5px] border-ink", a.done && "bg-ink text-acid")}>
        {a.done && <Check className="h-3 w-3" />}
      </button>
      <span className="min-w-0 flex-1 text-sm">
        <span className={cn(a.done && "text-neutral-400 line-through")}>{a.text}</span>
        {client && (
          <button onClick={() => go({ k: "cliente", id: client.id })} className="ml-1.5 rounded-full bg-white px-2 py-0.5 text-[11px] text-neutral-600 hover:text-ink">
            {clientName(client)}
          </button>
        )}
      </span>
      <button onClick={() => store.setPlan((p) => ({ ...p, actions: p.actions.filter((x) => x.id !== id) }))} aria-label={`Excluir ação ${a.text}`} className="text-neutral-300 hover:text-red-600">
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    </li>
  );
}
