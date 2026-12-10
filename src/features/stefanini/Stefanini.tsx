/**
 * Stefanini — mini CRM pessoal. O foco é o cliente: contatos, histórico,
 * projeto e oportunidades, mais a meta de vendas e o planejamento do ano.
 */
import { useState, type Dispatch, type FormEvent, type ReactNode, type SetStateAction } from "react";
import { AlertTriangle, ArrowUpRight, Building2, CalendarCheck, CalendarRange, Check, ChevronDown, ChevronsDownUp, ChevronsUpDown, Clock, Cpu, Home, Inbox, Lightbulb, ListChecks, Pencil, Plus, Search, Target, Thermometer, Trash2, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { field, whiteCard } from "@/features/cofrinho/ui";
import { TaskBlock, type Task } from "@/features/tarefas/TaskBlocks";
import {
  EVENT_TYPES,
  MONTHS,
  STAGES,
  brl,
  brlShort,
  fmtDate,
  ACTIVITY_PRIORITY,
  activityOrder,
  toIso,
  fromIso,
  isActivityLate,
  isOpen,
  parseBRL,
  PROJECT_HEALTH,
  PROJECT_STATUS,
  emptyProject,
  type Project,
  type StefaniniStore,
  type StefTab,
} from "./data";
import { ProjectPanel } from "./Projeto";
import { Fechamento } from "./Fechamento";
import { ClienteDetalhe, HeaderEditor, SectionTitle } from "./ClienteDetalhe";
import { Atividades, activityGroup, dueText } from "./Atividades";
import { brandOf, brandVars } from "./marca";
import { ProjectEditor } from "./Projeto";
import { ProjetoPagina } from "./ProjetoPagina";
import { ClientAvatar, ContactActions, ContactCard, ContactEditor, OppCard, OppEditor } from "./parts";
import { ClientBrandCard, ClientMiniCard, type ClientStats } from "./ClienteCard";
import { Mascote, NivelDots, Termometro, contactInsight, tempInfo } from "./perfil";

export { useStefaniniStore } from "./data";

type Tab = StefTab;
const TABS: { id: Tab; label: string; icon: ReactNode }[] = [
  { id: "inicio", label: "Início", icon: <Home /> },
  { id: "clientes", label: "Clientes", icon: <Building2 /> },
  { id: "atividades", label: "Atividades", icon: <ListChecks /> },
  { id: "projetos", label: "Projetos", icon: <Cpu /> },
  { id: "contatos", label: "Contatos", icon: <Users /> },
  { id: "oportunidades", label: "Oportunidades", icon: <Lightbulb /> },
  { id: "planejamento", label: "Planejamento do ano", icon: <CalendarRange /> },
  { id: "fechamento", label: "Fechamento do ano", icon: <CalendarCheck /> },
];

export function Stefanini({ store, tasks, setTasks }: { store: StefaniniStore; tasks: Task[]; setTasks: Dispatch<SetStateAction<Task[]>> }) {
  const { tab, setTab, openClient, setOpenClient, goClient } = store;

  const counts: Partial<Record<Tab, number>> = {
    clientes: store.clients.length,
    atividades: store.activities.filter((a) => a.status !== "feita").length,
    projetos: store.projects.length,
    contatos: store.contacts.length,
    oportunidades: store.opps.filter(isOpen).length,
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <div role="tablist" aria-label="Submenu da Stefanini" className="inline-flex min-w-0 max-w-full overflow-x-auto rounded-full bg-white p-1 [scrollbar-width:none]">
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => {
                setTab(t.id);
                setOpenClient(null);
              }}
              className={cn(
                "flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm transition-colors [&_svg]:h-4 [&_svg]:w-4",
                tab === t.id ? "bg-ink text-white" : "text-neutral-600 hover:text-ink"
              )}
            >
              <span className={tab === t.id ? "text-acid" : ""}>{t.icon}</span>
              {t.label}
              {counts[t.id] !== undefined && <span className={cn("text-xs", tab === t.id ? "text-acid" : "text-neutral-400")}>{counts[t.id]}</span>}
            </button>
          ))}
        </div>
        {(store.clients.length > 0 || store.opps.length > 0 || store.plan.goal > 0 || store.plan.actions.length > 0) && (
          <Button
            variant="light"
            size="sm"
            className="ml-auto h-9 px-4"
            onClick={() => window.confirm("Apagar TODOS os dados da Stefanini (clientes, contatos, histórico, oportunidades e planejamento)? Não dá para desfazer.") && store.clearAll()}
          >
            Apagar tudo
          </Button>
        )}
      </div>

      {tab === "inicio" && <Inicio store={store} tasks={tasks} setTasks={setTasks} goClient={goClient} goTab={setTab} />}
      {tab === "clientes" &&
        (store.openProject ? (
          <ProjetoPagina store={store} projectId={store.openProject} onBack={() => store.setOpenProject(null)} />
        ) : openClient ? (
          <ClienteDetalhe store={store} clientId={openClient} onBack={() => setOpenClient(null)} />
        ) : (
          <Clientes store={store} onOpen={setOpenClient} />
        ))}
      {tab === "atividades" && <Atividades store={store} />}
      {tab === "projetos" && <Projetos store={store} />}
      {tab === "contatos" && <Contatos store={store} goClient={goClient} />}
      {tab === "oportunidades" && <Oportunidades store={store} goClient={goClient} />}
      {tab === "planejamento" && <Planejamento store={store} />}
      {tab === "fechamento" && <Fechamento store={store} />}
    </div>
  );
}

/* ======================= Início ======================= */
function Inicio({
  store,
  tasks,
  setTasks,
  goClient,
  goTab,
}: {
  store: StefaniniStore;
  tasks: Task[];
  setTasks: Dispatch<SetStateAction<Task[]>>;
  goClient: (id: number) => void;
  goTab: (t: Tab) => void;
}) {
  const { plan, setPlan, sold, opps, clients, contacts, events } = store;
  const [editGoal, setEditGoal] = useState(false);
  const [goalText, setGoalText] = useState("");

  const left = Math.max(0, plan.goal - sold);
  const pct = plan.goal ? Math.min(100, Math.round((sold / plan.goal) * 100)) : 0;
  const now = new Date();
  const monthsLeft = plan.year === now.getFullYear() ? 12 - now.getMonth() : plan.year > now.getFullYear() ? 12 : 0;
  const startY = new Date(now.getFullYear(), 0, 1);
  const pace = plan.year === now.getFullYear() ? Math.round(((+now - +startY) / (365.25 * 86_400_000)) * 100) : plan.year < now.getFullYear() ? 100 : 0; // onde deveria estar hoje
  const open = opps.filter(isOpen);
  const pipeline = open.reduce((a, o) => a + o.value, 0);
  const weighted = open.reduce((a, o) => a + (o.value * o.probability) / 100, 0);
  const recent = [...events].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 5);
  const monthActions = plan.actions.filter((a) => a.month === now.getMonth());

  const saveGoal = () => {
    const v = parseBRL(goalText);
    if (v !== null) setPlan((p) => ({ ...p, goal: v, monthly: Array.from({ length: 12 }, () => v / 12) }));
    setEditGoal(false);
  };

  return (
    <div className="space-y-5">
      {/* ---------- atividades em primeiro plano ---------- */}
      <AtividadesPainel store={store} goClient={goClient} goTab={goTab} />

      {/* ---------- meta ---------- */}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="min-w-0 rounded-[26px] bg-ink p-5 text-white sm:p-7" data-testid="meta">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-sm text-white/60">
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
                <p className="mt-1 flex items-center gap-2 text-3xl font-light tracking-tight sm:text-5xl" data-testid="meta-valor">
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
            <span className="rounded-full bg-acid px-3 py-1 text-sm font-medium text-ink">{pct}%</span>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-2 sm:gap-3">
            <div className="min-w-0 rounded-2xl bg-acid p-3 text-ink sm:p-4">
              <p className="text-xs text-ink/60">Já vendi</p>
              <p className="mt-1 text-lg font-medium tabular-nums sm:text-3xl" data-testid="vendido">
                {brl.format(sold)}
              </p>
              <p className="text-xs text-ink/60">{store.wonInYear.length} oportunidade(s) ganha(s)</p>
            </div>
            <div className="min-w-0 rounded-2xl bg-white/[0.07] p-3 sm:p-4">
              <p className="text-xs text-white/60">Falta vender</p>
              <p className="mt-1 text-lg font-medium tabular-nums sm:text-3xl" data-testid="falta">
                {brl.format(left)}
              </p>
              <p className="text-xs text-white/60">{plan.goal <= 0 ? "Defina a meta do ano no lápis." : monthsLeft > 0 && left > 0 ? monthsLeft === 1 ? `${brl.format(left)} para fechar este mês` : `${brl.format(left / monthsLeft)} por mês nos próximos ${monthsLeft} meses` : left === 0 ? "Meta batida! 🎉" : "—"}</p>
            </div>
          </div>

          <div className="mt-5">
            <div className="relative h-3 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-acid transition-[width] duration-700" style={{ width: `${pct}%` }} />
            </div>
            <div className="relative mt-1 h-4 text-[11px] text-white/55">
              <span className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: `${Math.min(78, Math.max(22, pace))}%` }}>
                ▲ ritmo esperado hoje: {pace}%
              </span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:gap-5">
          <MiniStat label="Pipeline em aberto" value={brlShort(pipeline)} note={`${open.length} oportunidades`} onClick={() => goTab("oportunidades")} />
          <MiniStat label="Previsão ponderada" value={brlShort(weighted)} note="pela chance de cada uma" lime />
          <MiniStat label="Clientes ativos" value={String(clients.filter((c) => c.status === "ativo").length)} note={`${clients.length} no total`} onClick={() => goTab("clientes")} />
          <MiniStat label="Contatos" value={String(contacts.length)} note="com telefone e e-mail" onClick={() => goTab("contatos")} />
        </div>
      </div>

      {/* ---------- clientes: visão rápida com as cores de cada um ---------- */}
      <section className={whiteCard} data-testid="inicio-clientes">
        <div className="flex items-end justify-between gap-3">
          <SectionTitle icon={<Building2 />} title="Meus clientes" subtitle="Os mais movimentados primeiro · clique para abrir" />
          <button onClick={() => goTab("clientes")} className="text-sm text-neutral-500 hover:text-ink">
            Ver todos →
          </button>
        </div>
        <div className="-mx-5 mt-4 flex snap-x gap-3 overflow-x-auto px-5 pb-2 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-3 2xl:grid-cols-4">
          {clients.length === 0 && <p className="text-sm text-neutral-500">Nenhum cliente cadastrado.</p>}
          {clients
            .map((c) => ({ c, st: clientStats(store, c.id) }))
            .sort((x, y) => y.st.open + y.st.acts - (x.st.open + x.st.acts) || (y.st.temp ?? 0) - (x.st.temp ?? 0))
            .map(({ c, st }) => (
              <ClientMiniCard key={c.id} client={c} stats={st} onOpen={() => goClient(c.id)} />
            ))}
        </div>
      </section>

      <div className="grid items-start gap-5 md:grid-cols-2 xl:grid-cols-3">
        {/* ações do mês (do planejamento) */}
        <section className={whiteCard}>
          <SectionTitle icon={<CalendarRange />} title={`Ações de ${MONTHS[now.getMonth()].toLowerCase()}`} subtitle="Do planejamento do ano" />
          <ul className="mt-4 space-y-2">
            {monthActions.length === 0 && <li className="text-sm text-neutral-500">Nada planejado para este mês.</li>}
            {monthActions.map((a) => (
              <ActionItem key={a.id} store={store} id={a.id} />
            ))}
          </ul>
          <button onClick={() => goTab("planejamento")} className="mt-1 py-2 text-sm text-neutral-500 hover:text-ink md:mt-3 md:py-0">
            Abrir planejamento →
          </button>
        </section>

        {/* últimos acontecimentos */}
        <section className={whiteCard}>
          <SectionTitle icon={<ArrowUpRight />} title="Últimos acontecimentos" />
          <ol className="mt-4 space-y-3">
            {recent.length === 0 && <li className="text-sm text-neutral-500">Nada registrado ainda.</li>}
            {recent.map((e) => {
              const c = clients.find((x) => x.id === e.clientId);
              return (
                <li key={e.id} className="flex gap-3">
                  <span className={cn("mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full", EVENT_TYPES[e.type].dot)} />
                  <div className="min-w-0">
                    <p className="text-sm font-medium">{e.title}</p>
                    <p className="text-xs text-neutral-500">
                      {fmtDate(e.date)} ·{" "}
                      {c && (
                        <button onClick={() => goClient(c.id)} className="text-[#2147c9] hover:underline">
                          {c.name}
                        </button>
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

      {/* ---------- contatos (recolhido) ---------- */}
      <ContatosColapso store={store} goTab={goTab} goClient={goClient} />
    </div>
  );
}

/* ---------- Início: painel de atividades por prazo ---------- */
const DUE_COLS = [
  { id: "atrasadas", label: "Atrasadas", icon: <AlertTriangle />, tone: "text-red-600", bg: "bg-red-50" },
  { id: "hoje", label: "Hoje", icon: <Clock />, tone: "text-ink", bg: "bg-acid-soft" },
  { id: "semana", label: "Próximos 7 dias", icon: <CalendarRange />, tone: "text-[#2147c9]", bg: "bg-[#eef2ff]" },
  { id: "depois", label: "Mais para frente", icon: <Inbox />, tone: "text-neutral-600", bg: "bg-[#f6f6f3]" },
] as const;

function AtividadesPainel({ store, goClient, goTab }: { store: StefaniniStore; goClient: (id: number) => void; goTab: (t: Tab) => void }) {
  const [title, setTitle] = useState("");
  const [clientId, setClientId] = useState(0);
  const open = store.activities.filter((a) => a.status !== "feita").sort(activityOrder);
  const groups = Object.fromEntries(DUE_COLS.map((c) => [c.id, [] as typeof open])) as Record<(typeof DUE_COLS)[number]["id"], typeof open>;
  for (const a of open) {
    const g = activityGroup(a);
    (g === "sem_prazo" ? groups.depois : groups[g as keyof typeof groups])?.push(a);
  }
  const doneWeek = store.activities.filter((a) => a.status === "feita" && a.doneAt && Date.now() - +fromIso(a.doneAt) < 7 * 86_400_000).length;

  const add = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const today = toIso(new Date());
    store.saveActivity({ id: Date.now(), title: title.trim(), notes: "", status: "a_fazer", priority: "media", due: today, clientId: clientId || undefined, createdAt: today });
    setTitle("");
  };

  return (
    <section className={cn(whiteCard, "p-4 sm:p-6")} data-testid="inicio-atividades">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <SectionTitle
          icon={<ListChecks />}
          title="Minhas atividades"
          subtitle={open.length ? `${open.length} em aberto${groups.atrasadas.length ? ` · ${groups.atrasadas.length} atrasada${groups.atrasadas.length > 1 ? "s" : ""}` : ""} · ${doneWeek} feita${doneWeek === 1 ? "" : "s"} na semana` : "Nada pendente 🎉"}
        />
        <button onClick={() => goTab("atividades")} className="text-sm text-neutral-500 hover:text-ink">
          Abrir atividades →
        </button>
      </div>

      <form onSubmit={add} className="mt-4 flex flex-col gap-2 sm:flex-row">
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Nova atividade para hoje…" aria-label="Nova atividade" className={cn(field, "h-11 flex-1")} />
        <div className="flex gap-2">
          <select value={clientId} onChange={(e) => setClientId(Number(e.target.value))} aria-label="Cliente da atividade" className={cn(field, "h-11 min-w-0 flex-1 pr-8 sm:w-48 sm:flex-none")}>
            <option value={0}>Sem cliente</option>
            {store.clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <Button type="submit" variant="lime" className="h-11 shrink-0 px-4" disabled={!title.trim()}>
            <Plus /> Adicionar
          </Button>
        </div>
      </form>

      <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {DUE_COLS.map((col) => {
          const items = groups[col.id];
          return (
            <div key={col.id} className={cn("flex min-w-0 flex-col rounded-[22px] p-3", col.bg)}>
              <p className={cn("flex items-center gap-1.5 px-1 text-sm font-medium [&_svg]:h-4 [&_svg]:w-4", col.tone)}>
                {col.icon} {col.label}
                <span className="ml-auto rounded-full bg-white px-2 text-xs text-neutral-600">{items.length}</span>
              </p>
              <ul className="mt-2 space-y-1.5">
                {items.length === 0 && <li className="px-1 py-2 text-xs text-neutral-500">Nada aqui.</li>}
                {items.slice(0, 5).map((a) => {
                  const c = store.clients.find((x) => x.id === a.clientId);
                  const b = c ? brandOf(c) : null;
                  return (
                    <li key={a.id} className="flex items-start gap-2.5 rounded-2xl bg-white p-2.5 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
                      <button
                        onClick={() => store.setActivityStatus(a.id, "feita")}
                        aria-label={`Concluir ${a.title}`}
                        className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 border-neutral-300 text-transparent hover:border-ink hover:text-ink"
                      >
                        <Check className="h-3 w-3" />
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium leading-snug">
                          <span className={cn("mr-1.5 inline-block h-2 w-2 rounded-full align-middle", ACTIVITY_PRIORITY[a.priority].dot)} title={`Prioridade ${ACTIVITY_PRIORITY[a.priority].label}`} />
                          {a.title}
                        </p>
                        <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-neutral-500">
                          <span className={cn(isActivityLate(a) && "font-medium text-red-600")}>{dueText(a)}</span>
                          {c && b && (
                            <button onClick={() => goClient(c.id)} className="max-w-full truncate rounded-full px-2 py-0.5 text-[10px] font-semibold" style={{ background: b.primary, color: b.ink }}>
                              {c.name}
                            </button>
                          )}
                        </p>
                      </div>
                    </li>
                  );
                })}
                {items.length > 5 && (
                  <li>
                    <button onClick={() => goTab("atividades")} className="px-1 text-xs text-neutral-500 hover:text-ink">
                      + {items.length - 5} outras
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

/* ---------- Início: contatos recolhidos, com o termômetro de cada um ---------- */
function ContatosColapso({ store, goTab, goClient }: { store: StefaniniStore; goTab: (t: Tab) => void; goClient: (id: number) => void }) {
  const [open, setOpen] = useState(false);
  const list = store.contacts
    .map((c) => ({ c, i: contactInsight(c, store.events, store.opps, store.activities) }))
    .sort((a, b) => b.i.temp - a.i.temp);
  const cold = list.filter(({ i }) => i.temp < 25).length;
  return (
    <section className={whiteCard} data-testid="inicio-contatos">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center gap-3 text-left">
        <SectionTitle icon={<Users />} title="Contatos" subtitle={`${list.length} pessoas${cold ? ` · ${cold} esfriando` : ""}`} />
        <span className="ml-auto hidden -space-x-3 sm:flex">
          {list.slice(0, 6).map(({ c, i }) => (
            <Mascote key={c.id} contact={c} mood={i.temp} ring className="h-10 w-10" />
          ))}
        </span>
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-ink text-white">
          <ChevronDown className={cn("h-4 w-4 transition-transform", open && "rotate-180")} />
        </span>
      </button>
      {open && (
        <>
          <ul className="mt-4 grid gap-2 lg:grid-cols-2 2xl:grid-cols-3">
            {list.map(({ c, i }) => {
              const cl = store.clients.find((x) => x.id === c.clientId);
              return (
                <li key={c.id} className="flex items-center gap-3 rounded-2xl bg-[#f6f6f3] p-2.5">
                  <Mascote contact={c} mood={i.temp} className="h-11 w-11" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{c.name}</p>
                    <button onClick={() => goClient(c.clientId)} className="block max-w-full truncate text-xs text-neutral-500 hover:text-ink">
                      {[c.role, cl?.name].filter(Boolean).join(" · ")}
                    </button>
                    <div className="mt-1.5 flex items-center gap-2">
                      <div className="flex-1">
                        <Termometro value={i.temp} compact />
                      </div>
                      <NivelDots level={i.level} />
                    </div>
                  </div>
                  <ContactActions contact={c} />
                </li>
              );
            })}
          </ul>
          <button onClick={() => goTab("contatos")} className="mt-3 text-sm text-neutral-500 hover:text-ink">
            Ver perfis completos →
          </button>
        </>
      )}
    </section>
  );
}

function MiniStat({ label, value, note, lime, onClick }: { label: string; value: string; note: string; lime?: boolean; onClick?: () => void }) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag onClick={onClick} className={cn("flex flex-col rounded-[26px] p-4 text-left sm:p-5", lime ? "bg-acid" : "bg-white", onClick && "transition-shadow hover:shadow-md")}>
      <p className={cn("text-sm", lime ? "text-ink/60" : "text-neutral-500")}>{label}</p>
      <p className="mt-auto whitespace-nowrap pt-3 text-2xl font-light tracking-tight">{value}</p>
      <p className={cn("text-xs", lime ? "text-ink/60" : "text-neutral-500")}>{note}</p>
    </Tag>
  );
}

function ActionItem({ store, id }: { store: StefaniniStore; id: number }) {
  const a = store.plan.actions.find((x) => x.id === id)!;
  const client = store.clients.find((c) => c.id === a.clientId);
  const toggle = () => store.setPlan((p) => ({ ...p, actions: p.actions.map((x) => (x.id === id ? { ...x, done: !x.done } : x)) }));
  return (
    <li className="flex items-start gap-2.5 rounded-xl bg-[#f6f6f3] px-3 py-2">
      <button role="checkbox" aria-checked={a.done} aria-label={a.text} onClick={toggle} className={cn("mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border-[1.5px] border-ink", a.done && "bg-ink text-acid")}>
        {a.done && <Check className="h-3 w-3" />}
      </button>
      <span className="min-w-0 flex-1 text-sm">
        <span className={cn(a.done && "text-neutral-400 line-through")}>{a.text}</span>
        {client && <span className="ml-1.5 rounded-full bg-white px-2 py-0.5 text-[11px] text-neutral-600">{client.name}</span>}
      </span>
      <button
        onClick={() => store.setPlan((p) => ({ ...p, actions: p.actions.filter((x) => x.id !== id) }))}
        aria-label={`Excluir ação ${a.text}`}
        className="text-neutral-300 hover:text-red-600"
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    </li>
  );
}

/* ======================= Clientes ======================= */
function Clientes({ store, onOpen }: { store: StefaniniStore; onOpen: (id: number) => void }) {
  const { clients, setClients } = store;
  const [q, setQ] = useState("");
  const [creating, setCreating] = useState(false);
  const list = clients.filter((c) => `${c.name} ${c.segment} ${c.city}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[200px] flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar cliente" aria-label="Buscar cliente" className={cn(field, "h-11 bg-white pl-10")} />
        </div>
        <Button variant="lime" className="ml-auto h-10 px-4" onClick={() => setCreating(true)}>
          <Plus /> Novo cliente
        </Button>
      </div>
      {creating && (
        <HeaderEditor
          onCancel={() => setCreating(false)}
          onSave={(c) => {
            setClients((l) => [...l, c]);
            setCreating(false);
            onOpen(c.id);
          }}
        />
      )}
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {list.length === 0 && <p className="text-sm text-neutral-500">Nenhum cliente encontrado.</p>}
        {list.map((c) => (
          <ClientBrandCard key={c.id} client={c} stats={clientStats(store, c.id)} onOpen={() => onOpen(c.id)} />
        ))}
      </div>
    </div>
  );
}

/** números de um cliente para os cards (contatos, oportunidades, atividades, temperatura) */
function clientStats(store: StefaniniStore, id: number): ClientStats {
  const people = store.contacts.filter((p) => p.clientId === id);
  const temps = people.map((p) => contactInsight(p, store.events, store.opps, store.activities).temp);
  const last = store.events.filter((e) => e.clientId === id).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
  return {
    people: people.length,
    projects: store.projects.filter((p) => p.clientId === id && p.status !== "encerrado").length,
    open: store.opps.filter((o) => o.clientId === id && isOpen(o)).length,
    acts: store.activities.filter((a) => a.clientId === id && a.status !== "feita").length,
    last: last?.date,
    temp: temps.length ? Math.max(...temps) : undefined,
    primary: people.find((p) => p.primary) ?? people[0],
  };
}

/* ======================= Contatos (todos os clientes) ======================= */
const TEMP_BANDS = [
  { id: "fervendo", label: "Fervendo", min: 75, max: 101 },
  { id: "quente", label: "Quente", min: 50, max: 75 },
  { id: "morno", label: "Morno", min: 25, max: 50 },
  { id: "frio", label: "Frio", min: 0, max: 25 },
] as const;

function Contatos({ store, goClient }: { store: StefaniniStore; goClient: (id: number) => void }) {
  const { contacts, setContacts, clients, events, opps, activities } = store;
  const [clientFilter, setClientFilter] = useState<number | 0>(0);
  const [band, setBand] = useState<string>("");
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<number | "new" | null>(null);
  const [allOpen, setAllOpen] = useState(false);
  const [order, setOrder] = useState<"temp" | "nome" | "cliente">("temp");
  const withInsight = contacts.map((c) => ({ c, i: contactInsight(c, events, opps, activities) }));
  const bandOf = (t: number) => TEMP_BANDS.find((b) => t >= b.min && t < b.max)!.id;
  const list = withInsight
    .filter(
      ({ c, i }) =>
        (!clientFilter || c.clientId === clientFilter) &&
        (!band || bandOf(i.temp) === band) &&
        `${c.name} ${c.role} ${c.does} ${c.phone} ${c.email}`.toLowerCase().includes(q.toLowerCase())
    )
    .sort((a, b) =>
      order === "temp"
        ? b.i.temp - a.i.temp
        : order === "nome"
          ? a.c.name.localeCompare(b.c.name)
          : (clients.find((x) => x.id === a.c.clientId)?.name ?? "").localeCompare(clients.find((x) => x.id === b.c.clientId)?.name ?? "")
    );

  const save = (c: (typeof contacts)[number]) => {
    setContacts((l) => {
      let next = l.some((x) => x.id === c.id) ? l.map((x) => (x.id === c.id ? c : x)) : [...l, c];
      if (c.primary) next = next.map((x) => (x.clientId === c.clientId && x.id !== c.id ? { ...x, primary: false } : x));
      return next;
    });
    setEditing(null);
  };

  return (
    <div className="space-y-5">
      {/* termômetro geral: quantas pessoas em cada faixa */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
        {TEMP_BANDS.map((b) => {
          const n = withInsight.filter(({ i }) => bandOf(i.temp) === b.id).length;
          const t = tempInfo(b.min);
          return (
            <button
              key={b.id}
              onClick={() => setBand((x) => (x === b.id ? "" : b.id))}
              aria-pressed={band === b.id}
              className={cn("flex items-center gap-3 rounded-[22px] bg-white p-3 text-left transition-shadow hover:shadow-md sm:p-4", band === b.id && "ring-2 ring-ink")}
            >
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-lg" style={{ background: `${t.color}22`, color: t.color }}>
                <Thermometer className="h-5 w-5" />
              </span>
              <span>
                <span className="block text-2xl font-light leading-none">{n}</span>
                <span className="text-xs text-neutral-500">{b.label}</span>
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[200px] flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar nome, cargo, telefone..." aria-label="Buscar contato" className={cn(field, "h-11 bg-white pl-10")} />
        </div>
        <ClientFilter clients={clients} value={clientFilter} onChange={setClientFilter} />
        <select value={order} onChange={(e) => setOrder(e.target.value as typeof order)} aria-label="Ordenar contatos" className={cn(field, "h-11 w-auto bg-white pr-8")}>
          <option value="temp">Mais quentes primeiro</option>
          <option value="nome">Nome</option>
          <option value="cliente">Cliente</option>
        </select>
        <Button variant="light" className="h-10 px-4" onClick={() => setAllOpen((o) => !o)}>
          {allOpen ? <ChevronsDownUp /> : <ChevronsUpDown />} {allOpen ? "Recolher todos" : "Expandir todos"}
        </Button>
        <Button variant="lime" className="ml-auto h-10 px-4" onClick={() => setEditing("new")} disabled={!clients.length}>
          <Plus /> Novo contato
        </Button>
      </div>
      {editing === "new" && <ContactEditor clients={clients} clientId={clientFilter || undefined} onCancel={() => setEditing(null)} onSave={save} />}
      <div className="grid items-start gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {list.length === 0 && <p className="text-sm text-neutral-500">Nenhum contato encontrado.</p>}
        {list.map(({ c, i }) =>
          editing === c.id ? (
            <div key={c.id} className="sm:col-span-2">
              <ContactEditor
                contact={c}
                clients={clients}
                onCancel={() => setEditing(null)}
                onDelete={() => {
                  setContacts((l) => l.filter((x) => x.id !== c.id));
                  setEditing(null);
                }}
                onSave={save}
              />
            </div>
          ) : (
            <ContactCard
              key={`${c.id}-${allOpen}`}
              defaultOpen={allOpen}
              contact={c}
              insight={i}
              client={clients.find((x) => x.id === c.clientId)}
              onOpenClient={() => goClient(c.clientId)}
              onEdit={() => setEditing(c.id)}
            />
          )
        )}
      </div>
    </div>
  );
}

function ClientFilter({ clients, value, onChange }: { clients: StefaniniStore["clients"]; value: number; onChange: (v: number) => void }) {
  return (
    <select value={value} onChange={(e) => onChange(Number(e.target.value))} aria-label="Filtrar por cliente" className={cn(field, "h-11 w-auto bg-white pr-8")}>
      <option value={0}>Todos os clientes</option>
      {clients.map((c) => (
        <option key={c.id} value={c.id}>
          {c.name}
        </option>
      ))}
    </select>
  );
}

/* ======================= Oportunidades (todos os clientes) ======================= */
function Oportunidades({ store, goClient }: { store: StefaniniStore; goClient: (id: number) => void }) {
  const { opps, setOpps, clients } = store;
  const [clientFilter, setClientFilter] = useState(0);
  const [editing, setEditing] = useState<number | "new" | null>(null);
  const list = opps.filter((o) => !clientFilter || o.clientId === clientFilter);
  const openStages = STAGES.filter((s) => s.id !== "ganha" && s.id !== "perdida");
  const closed = list.filter((o) => !isOpen(o)).sort((a, b) => (a.closeDate < b.closeDate ? 1 : -1));

  const card = (o: (typeof opps)[number]) =>
    editing === o.id ? (
      <OppEditor
        key={o.id}
        opp={o}
        clients={clients}
        onCancel={() => setEditing(null)}
        onDelete={() => {
          setOpps((l) => l.filter((x) => x.id !== o.id));
          setEditing(null);
        }}
        onSave={(n) => {
          setOpps((l) => l.map((x) => (x.id === n.id ? n : x)));
          setEditing(null);
        }}
      />
    ) : (
      <OppCard
        key={o.id}
        opp={o}
        client={clients.find((c) => c.id === o.clientId)}
        onOpenClient={() => goClient(o.clientId)}
        onEdit={() => setEditing(o.id)}
        onStage={(s) => setOpps((l) => l.map((x) => (x.id === o.id ? { ...x, stage: s, probability: STAGES.find((st) => st.id === s)!.prob } : x)))}
      />
    );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <ClientFilter clients={clients} value={clientFilter} onChange={setClientFilter} />
        <p className="text-sm text-neutral-500">
          Em aberto: {brl.format(list.filter(isOpen).reduce((a, o) => a + o.value, 0))}
        </p>
        <Button variant="lime" className="ml-auto h-10 px-4" onClick={() => setEditing("new")} disabled={!clients.length}>
          <Plus /> Nova oportunidade
        </Button>
      </div>
      {editing === "new" && (
        <OppEditor
          clients={clients}
          clientId={clientFilter || undefined}
          onCancel={() => setEditing(null)}
          onSave={(o) => {
            setOpps((l) => [...l, o]);
            setEditing(null);
          }}
        />
      )}
      <div className="-mx-3 flex snap-x gap-4 overflow-x-auto px-3 pb-2 xl:mx-0 xl:grid xl:grid-cols-4 xl:overflow-visible xl:px-0">
        {openStages.map((s) => {
          const items = list.filter((o) => o.stage === s.id);
          return (
            <section key={s.id} className="w-[82vw] max-w-[320px] shrink-0 snap-start rounded-[26px] bg-[#ecece7] p-3 xl:w-auto xl:max-w-none" data-stage={s.id}>
              <header className="flex items-center justify-between px-2 pb-3 pt-1">
                <span className="flex items-center gap-2 font-medium">
                  {s.label} <span className="text-neutral-400">{items.length}</span>
                </span>
                <span className="rounded-full bg-white px-2 py-0.5 text-[11px] tabular-nums text-neutral-600">{brlShort(items.reduce((a, o) => a + o.value, 0))}</span>
              </header>
              <div className="space-y-3">
                {items.length === 0 && <p className="rounded-2xl border-2 border-dashed border-neutral-300 py-6 text-center text-xs text-neutral-500">Vazio</p>}
                {items.map(card)}
              </div>
            </section>
          );
        })}
      </div>
      <section className={whiteCard}>
        <SectionTitle icon={<Check />} title="Fechadas" subtitle="Ganhas contam na meta do ano" />
        <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {closed.length === 0 && <p className="text-sm text-neutral-500">Nenhuma ainda.</p>}
          {closed.map(card)}
        </div>
      </section>
    </div>
  );
}

/* ======================= Planejamento do ano ======================= */
function Planejamento({ store }: { store: StefaniniStore }) {
  const { plan, setPlan, wonInYear, sold, clients } = store;
  const [text, setText] = useState<Record<number, string>>({});
  const [client, setClient] = useState<Record<number, string>>({});
  const now = new Date();
  const curMonth = plan.year === now.getFullYear() ? now.getMonth() : -1;

  const realized = MONTHS.map((_, m) => wonInYear.filter((o) => fromIso(o.closeDate).getMonth() === m).reduce((a, o) => a + o.value, 0));
  const forecast = MONTHS.map((_, m) =>
    store.opps.filter((o) => isOpen(o) && fromIso(o.closeDate).getFullYear() === plan.year && fromIso(o.closeDate).getMonth() === m).reduce((a, o) => a + (o.value * o.probability) / 100, 0)
  );
  const max = Math.max(1, ...plan.monthly, ...realized.map((r, i) => r + forecast[i]));
  const monthlySum = plan.monthly.reduce((a, b) => a + b, 0);

  const setMonthly = (m: number, raw: string) => {
    const v = parseBRL(raw);
    if (v === null) return;
    setPlan((p) => ({ ...p, monthly: p.monthly.map((x, i) => (i === m ? v : x)), goal: p.monthly.reduce((a, x, i) => a + (i === m ? v : x), 0) }));
  };

  const addAction = (m: number) => {
    const t = (text[m] ?? "").trim();
    if (!t) return;
    setPlan((p) => ({ ...p, actions: [...p.actions, { id: Date.now(), month: m, text: t, done: false, clientId: client[m] ? Number(client[m]) : undefined }] }));
    setText((x) => ({ ...x, [m]: "" }));
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-4 sm:gap-5">
        <div className="rounded-[26px] bg-ink p-5 text-white">
          <p className="text-sm text-white/60">Meta {plan.year}</p>
          <p className="mt-1 text-3xl font-light">{brlShort(plan.goal)}</p>
          <p className="text-xs text-white/55">soma das metas mensais</p>
        </div>
        <div className="rounded-[26px] bg-acid p-5">
          <p className="text-sm text-ink/60">Vendido</p>
          <p className="mt-1 text-3xl font-light">{brlShort(sold)}</p>
          <p className="text-xs text-ink/60">{plan.goal ? Math.round((sold / plan.goal) * 100) : 0}% da meta</p>
        </div>
        <div className="rounded-[26px] bg-white p-5">
          <p className="text-sm text-neutral-500">Falta</p>
          <p className="mt-1 text-3xl font-light">{brlShort(Math.max(0, plan.goal - sold))}</p>
          <p className="text-xs text-neutral-500">até dezembro</p>
        </div>
        <div className="rounded-[26px] bg-white p-5">
          <p className="text-sm text-neutral-500">Ações planejadas</p>
          <p className="mt-1 text-3xl font-light">
            {plan.actions.filter((a) => a.done).length}/{plan.actions.length}
          </p>
          <p className="text-xs text-neutral-500">concluídas</p>
        </div>
      </div>

      {/* gráfico meta x realizado x previsão */}
      <section className={whiteCard}>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <SectionTitle icon={<CalendarRange />} title={`Planejamento de ${plan.year}`} subtitle="Meta x vendido x previsão (oportunidades abertas pela chance)" />
          <div className="flex flex-wrap items-center gap-3 text-xs text-neutral-600">
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-sm bg-[#e4e4de]" /> Meta
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-sm bg-ink" /> Vendido
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-sm bg-[#3b6cf6]" /> Previsão
            </span>
            <Button
              variant="light"
              size="sm"
              className="h-8 px-3"
              onClick={() => setPlan((p) => ({ ...p, monthly: Array.from({ length: 12 }, () => p.goal / 12) }))}
            >
              Distribuir meta igualmente
            </Button>
          </div>
        </div>
        <div className="mt-6 overflow-x-auto">
          <div className="flex h-56 min-w-[640px] items-end gap-2">
            {MONTHS.map((m, i) => (
              <div key={m} className="flex h-full flex-1 flex-col items-center gap-1.5">
                <div className="flex w-full flex-1 items-end justify-center gap-1">
                  <div className="w-1/3 self-end rounded-t-md bg-[#e4e4de]" style={{ height: `${(plan.monthly[i] / max) * 100}%` }} title={`Meta ${brl.format(plan.monthly[i])}`} />
                  <div className="flex h-full w-1/3 flex-col justify-end">
                    <div className="w-full rounded-t-md bg-[#3b6cf6]" style={{ height: `${(forecast[i] / max) * 100}%` }} title={`Previsão ${brl.format(forecast[i])}`} />
                    <div className={cn("w-full bg-ink", !forecast[i] && "rounded-t-md")} style={{ height: `${(realized[i] / max) * 100}%` }} title={`Vendido ${brl.format(realized[i])}`} />
                  </div>
                </div>
                <span className={cn("rounded-full px-2 text-xs", i === curMonth ? "bg-acid font-medium" : "text-neutral-500")}>{m}</span>
              </div>
            ))}
          </div>
        </div>
        {Math.abs(monthlySum - plan.goal) > 1 && <p className="mt-2 text-xs text-amber-700">A soma das metas mensais é {brl.format(monthlySum)}.</p>}
      </section>

      {/* meses com meta e ações */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {MONTHS.map((m, i) => {
          const actions = plan.actions.filter((a) => a.month === i);
          const pct = plan.monthly[i] ? Math.min(100, Math.round((realized[i] / plan.monthly[i]) * 100)) : 0;
          const quarterStart = i % 3 === 0;
          return (
            <section key={m} data-month={i} className={cn(whiteCard, "flex flex-col p-4 sm:p-5", i === curMonth && "ring-2 ring-acid", i < curMonth && "opacity-80")}>
              <div className="flex items-center justify-between">
                <p className="text-lg font-medium">
                  {m}
                  {quarterStart && <span className="ml-2 text-xs font-normal text-neutral-400">T{i / 3 + 1}</span>}
                </p>
                {i === curMonth && <span className="rounded-full bg-acid px-2 py-0.5 text-[11px]">mês atual</span>}
              </div>
              <label className="mt-2 flex items-center gap-2 text-xs text-neutral-500">
                Meta
                <input
                  key={plan.monthly[i]}
                  defaultValue={Math.round(plan.monthly[i]).toLocaleString("pt-BR")}
                  onBlur={(e) => setMonthly(i, e.target.value)}
                  aria-label={`Meta de ${m}`}
                  className="h-8 min-w-0 flex-1 rounded-full bg-[#f2f2ee] px-3 text-sm text-ink outline-none focus-visible:ring-2 focus-visible:ring-acid"
                />
              </label>
              <div className="mt-2 flex justify-between text-xs text-neutral-600">
                <span>Vendido {brlShort(realized[i])}</span>
                <span>{pct}%</span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#f2f2ee]">
                <div className="h-full rounded-full bg-ink" style={{ width: `${pct}%` }} />
              </div>
              <ul className="mt-3 space-y-1.5">
                {actions.map((a) => (
                  <ActionItem key={a.id} store={store} id={a.id} />
                ))}
              </ul>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  addAction(i);
                }}
                className="mt-auto pt-3"
              >
                <div className="flex gap-1.5">
                  <input
                    value={text[i] ?? ""}
                    onChange={(e) => setText((x) => ({ ...x, [i]: e.target.value }))}
                    placeholder="Nova ação..."
                    aria-label={`Nova ação em ${m}`}
                    className="h-9 min-w-0 flex-1 rounded-full bg-[#f2f2ee] px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-acid"
                  />
                  <button type="submit" aria-label={`Adicionar ação em ${m}`} className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-ink text-acid">
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
                {(text[i] ?? "").trim() && (
                  <select
                    value={client[i] ?? ""}
                    onChange={(e) => setClient((x) => ({ ...x, [i]: e.target.value }))}
                    aria-label="Cliente da ação"
                    className="mt-1.5 h-8 w-full rounded-full bg-[#f2f2ee] px-3 text-xs outline-none"
                  >
                    <option value="">Sem cliente</option>
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                )}
              </form>
            </section>
          );
        })}
      </div>
    </div>
  );
}

/* ======================= Projetos (todos os clientes) ======================= */
function Projetos({ store }: { store: StefaniniStore }) {
  const { clients, projects, goClient, saveProject } = store;
  const [sel, setSel] = useState<number | null>(null);
  const [draft, setDraft] = useState<Project | null>(null);
  const [q, setQ] = useState("");
  const project = projects.find((p) => p.id === sel) ?? projects[0];
  const client = project && clients.find((c) => c.id === project.clientId);
  if (!clients.length) return <p className="text-sm text-neutral-500">Cadastre um cliente para descrever os projetos.</p>;
  const query = q.trim().toLowerCase();
  const groups = clients
    .map((c) => ({ c, items: projects.filter((p) => p.clientId === c.id && (!query || `${p.name} ${c.name}`.toLowerCase().includes(query))) }))
    .filter((g) => g.items.length);
  return (
    <div className="grid items-start gap-5 xl:grid-cols-[300px_minmax(0,1fr)]">
      <nav aria-label="Projetos por cliente" className="space-y-3">
        <div className="flex gap-2">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar projeto" aria-label="Buscar projeto" className={cn(field, "h-11 bg-white pl-10")} />
          </div>
          <select
            value=""
            onChange={(e) => e.target.value && setDraft(emptyProject(Number(e.target.value)))}
            aria-label="Novo projeto para o cliente"
            className="h-11 w-[120px] shrink-0 rounded-full bg-acid px-3 text-sm font-medium text-ink outline-none"
          >
            <option value="">+ Projeto</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        {groups.length === 0 && <p className="px-1 text-sm text-neutral-500">{projects.length ? "Nada encontrado." : "Nenhum projeto ainda. Use + Projeto e escolha o cliente."}</p>}
        <div className="flex gap-3 overflow-x-auto pb-1 xl:flex-col xl:overflow-visible">
          {groups.map(({ c, items }) => {
            const b = brandOf(c);
            return (
              <div key={c.id} className="w-[260px] shrink-0 overflow-hidden rounded-[20px] bg-white xl:w-auto">
                <button onClick={() => goClient(c.id)} className="grain flex w-full items-center gap-2.5 px-3 py-2.5 text-left" style={{ background: b.primary, color: b.ink }} aria-label={`Abrir cliente ${c.name}`}>
                  <ClientAvatar client={c} size="sm" />
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold">{c.name}</span>
                  <span className="text-xs opacity-75">{items.length}</span>
                </button>
                <ul className="p-1.5">
                  {items.map((p) => (
                    <li key={p.id}>
                      <button
                        onClick={() => setSel(p.id)}
                        aria-pressed={p.id === project?.id}
                        className={cn("flex w-full items-center gap-2 rounded-2xl px-3 py-2 text-left text-sm", p.id === project?.id ? "bg-ink text-white" : "hover:bg-[#f2f2ee]")}
                      >
                        <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: PROJECT_HEALTH[p.health].color }} />
                        <span className="min-w-0 flex-1 truncate">{p.name}</span>
                        <span className={cn("shrink-0 text-[11px]", p.id === project?.id ? "text-white/60" : "text-neutral-400")}>{PROJECT_STATUS[p.status].label}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </nav>
      <div className="space-y-5">
        {draft && (
          <section className={cn(whiteCard, "border-2 border-dashed border-neutral-300")}>
            <p className="text-sm font-medium">Novo projeto · {clients.find((c) => c.id === draft.clientId)?.name}</p>
            <ProjectEditor
              store={store}
              project={draft}
              onCancel={() => setDraft(null)}
              onSave={(p) => {
                saveProject(p);
                setDraft(null);
                setSel(p.id);
              }}
            />
          </section>
        )}
        {project && client && (
          <div style={brandVars(client) as React.CSSProperties}>
            <ProjectPanel
              key={project.id}
              store={store}
              project={project}
              title={`${project.name}`}
              headerExtra={
                <span className="flex shrink-0 gap-1.5">
                  <button onClick={() => goClient(client.id, store.aboutView)} className="rounded-full px-2.5 py-1 text-xs font-semibold" style={{ background: brandOf(client).primary, color: brandOf(client).ink }}>
                    {client.name}
                  </button>
                  <button onClick={() => store.goProject(project.id)} className="rounded-full bg-ink px-2.5 py-1 text-xs font-semibold text-white">
                    Abrir tela do projeto →
                  </button>
                </span>
              }
            />
          </div>
        )}
      </div>
    </div>
  );
}
