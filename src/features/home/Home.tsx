/**
 * Home — centro de comando do Olimpo.
 * Lola (leitura do dia com dados reais), Meu Dia, prioridades, projetos Shark, comercial Stefanini, agenda e indicadores.
 * Não mostra informações financeiras pessoais (Cofrinho). Tudo vem dos módulos; nada é fictício.
 */
import { useMemo, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  Bell,
  CalendarClock,
  Check,
  ChevronDown,
  Eye,
  EyeOff,
  LayoutGrid,
  ListChecks,
  Plus,
  Rows3,
  Search,
  SlidersHorizontal,
  Sparkles,
  Undo2,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { usePersisted } from "@/lib/storage";
import type { UserAccount } from "@/features/auth/AuthCard";
import { RobotStage, isChristmasSeason, type RobotMessage } from "@/features/lola/RobotStage";
import type { SharkStore } from "@/features/shark/Shark";
import type { CrmStore } from "@/features/stefanini2/crm/store";
import { money } from "@/features/stefanini2/crm/model";
import type { Task, TaskGroup } from "@/features/tarefas/TaskBlocks";
import { daysUntil, longDue, relDue, toYmd, addDays } from "@/features/tarefas/logic";
import {
  AGENDA_KIND,
  DAY_FILTERS,
  buildAgenda,
  byPriority,
  dayStats,
  fmtShort,
  lolaBriefing,
  matchesDay,
  productivity,
  relDay,
  sharkCards,
  stefaniniSummary,
  taskTarget,
  actTarget,
  type DayFilter,
  type GoTarget,
} from "./homeData";
import { QUICK_ACTIONS, type QuickId } from "./nav";

/* ---------------- identidade (mesma da tela de Tarefas) ---------------- */
const AREA: Record<TaskGroup, { label: string; main: string; light: string }> = {
  stefanini: { label: "Stefanini", main: "#9b8cff", light: "#c6bdff" },
  shark: { label: "Shark", main: "#4be38d", light: "#a6f4c6" },
  pessoal: { label: "Pessoal", main: "#ffd84d", light: "#ffe99a" },
};
const ORANGE = "#ff4d17";
const LATE = "#ff6b5a";
const card = "rounded-[24px] border border-[#262626] bg-[#121212] text-[#f4f4f0]";
const eyebrow = "text-[11px] font-bold uppercase tracking-[0.14em] text-[#8a8a85]";
const PRIO_LABEL = { alta: "Alta", media: "Média", baixa: "Baixa" } as const;

/* ---------------- seções e personalização ---------------- */
type SectionId = "lola" | "dia" | "shark" | "stefanini" | "agenda" | "indicadores";
const SECTIONS: { id: SectionId; label: string; wide: boolean }[] = [
  { id: "lola", label: "Lola — assistente", wide: true },
  { id: "dia", label: "Meu Dia e prioridades", wide: true },
  { id: "agenda", label: "Agenda", wide: false },
  { id: "stefanini", label: "Gestão comercial Stefanini", wide: false },
  { id: "shark", label: "Projetos Shark", wide: false },
  { id: "indicadores", label: "Indicadores de produtividade", wide: false },
];
interface Prefs {
  order: SectionId[];
  hidden: SectionId[];
  compact: boolean;
}
const DEFAULT_PREFS: Prefs = { order: SECTIONS.map((s) => s.id), hidden: [], compact: false };

export function Home({
  user,
  tasks,
  setTasks,
  crm,
  shark,
  go,
  quick,
  onSearch,
  onNotifs,
  unread,
}: {
  user: UserAccount;
  /** tarefas + atividades do CRM, numa lista só (mesma ponte do menu Tarefas) */
  tasks: Task[];
  setTasks: Dispatch<SetStateAction<Task[]>>;
  crm: CrmStore;
  shark: SharkStore;
  go: (g: GoTarget) => void;
  quick: (id: QuickId) => void;
  onSearch: () => void;
  onNotifs: () => void;
  unread: number;
}) {
  const [prefsRaw, setPrefs] = usePersisted<Prefs>("home:prefs", DEFAULT_PREFS);
  const prefs: Prefs = {
    ...DEFAULT_PREFS,
    ...prefsRaw,
    order: [...(prefsRaw?.order ?? []).filter((id) => SECTIONS.some((s) => s.id === id)), ...DEFAULT_PREFS.order.filter((id) => !(prefsRaw?.order ?? []).includes(id))],
  };
  const [custom, setCustom] = useState(false);
  const [toast, setToast] = useState<{ text: string; undo?: () => void } | null>(null);

  const agenda = useMemo(() => buildAgenda(tasks, crm, shark, 14), [tasks, crm, shark]);
  const lola = useMemo(() => lolaBriefing(tasks, agenda, crm, shark), [tasks, agenda, crm, shark]);
  const messages: RobotMessage[] = useMemo(() => lola.lines.map((l) => ({ text: l.text })), [lola]);

  /* ações sobre uma tarefa (gravam no lugar de origem: Tarefas ou CRM) */
  const patch = (t: Task, p: Partial<Task>, msg?: string) => {
    const before = t;
    setTasks((l) => l.map((x) => (x === t || (x.id === t.id && x.crmId === t.crmId) ? { ...x, ...p } : x)));
    if (msg) {
      setToast({ text: msg, undo: () => setTasks((l) => l.map((x) => (x.id === before.id && x.crmId === before.crmId ? before : x))) });
      window.setTimeout(() => setToast((c) => (c?.text === msg ? null : c)), 5000);
    }
  };
  const complete = (t: Task) => patch(t, { done: true, doneAt: new Date().toISOString() }, `“${t.text}” concluída`);

  const visible = prefs.order.filter((id) => !prefs.hidden.includes(id));
  const sectionNode: Record<SectionId, ReactNode> = {
    lola: <LolaSection key="lola" lola={lola} messages={messages} compact={prefs.compact} user={user} go={go} tasks={tasks} complete={complete} />,
    dia: <MeuDia key="dia" tasks={tasks} crm={crm} patch={patch} complete={complete} go={go} compact={prefs.compact} quick={quick} />,
    agenda: <Agenda key="agenda" items={agenda} go={go} compact={prefs.compact} />,
    stefanini: <Stefanini key="stefanini" crm={crm} go={go} compact={prefs.compact} />,
    shark: <Shark key="shark" shark={shark} go={go} compact={prefs.compact} />,
    indicadores: <Indicadores key="indicadores" tasks={tasks} compact={prefs.compact} />,
  };

  return (
    <div data-testid="home" className="space-y-4 pb-6 md:space-y-5">
      {/* barra de comando: busca, ações rápidas, notificações (celular) e personalização */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={onSearch}
          className="flex h-11 min-w-0 flex-1 basis-full items-center gap-2.5 rounded-full border border-[#262626] bg-[#121212] px-4 text-left text-sm text-[#8a8a85] transition-colors hover:border-[#3a3a3a] sm:basis-0 sm:max-w-md"
        >
          <Search className="h-4 w-4 shrink-0" />
          <span className="flex-1 truncate">Buscar tarefas, projetos, clientes…</span>
          <kbd className="hidden shrink-0 whitespace-nowrap rounded-md border border-[#333] px-1.5 py-0.5 text-[10px] font-bold text-[#8a8a85] xl:inline">Ctrl K</kbd>
        </button>
        <QuickMenu quick={quick} />
        <button onClick={onNotifs} aria-label={`Notificações${unread ? ` (${unread} não lidas)` : ""}`} className="relative grid h-11 w-11 place-items-center rounded-full border border-[#262626] bg-[#121212] text-[#c9c9c4] md:hidden">
          <Bell className="h-4 w-4" />
          {unread > 0 && <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-[#ff4d17] px-1 text-[10px] font-black text-black">{unread > 9 ? "9+" : unread}</span>}
        </button>
        <button
          onClick={() => setCustom((c) => !c)}
          aria-expanded={custom}
          className={cn("flex h-11 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors", custom ? "border-[#f4f4f0] bg-[#ffffff] text-[#000000]" : "border-[#262626] bg-[#121212] text-[#c9c9c4] hover:text-white")}
        >
          <SlidersHorizontal className="h-4 w-4" /> <span className="max-sm:sr-only">Personalizar</span>
        </button>
      </div>

      {custom && <Personalize prefs={prefs} setPrefs={setPrefs} onClose={() => setCustom(false)} />}

      <div className="grid gap-4 lg:grid-cols-2 md:gap-5">
        {visible.map((id) => (
          <div key={id} className={cn("min-w-0", SECTIONS.find((s) => s.id === id)!.wide && "lg:col-span-2")}>
            {sectionNode[id]}
          </div>
        ))}
        {visible.length === 0 && (
          <div className={cn(card, "p-8 text-center text-sm text-[#8a8a85] lg:col-span-2")}>
            Todas as seções estão ocultas.{" "}
            <button className="font-bold text-[#f4f4f0] underline" onClick={() => setPrefs(DEFAULT_PREFS)}>
              Mostrar tudo
            </button>
          </div>
        )}
      </div>

      {toast && (
        <div role="status" className="fixed bottom-[calc(var(--safe-bottom,0px)+88px)] left-1/2 z-[70] flex -translate-x-1/2 items-center gap-3 rounded-full bg-[#ffffff] py-2 pl-5 pr-2 text-sm font-semibold text-[#000000] shadow-2xl md:bottom-8">
          <Check className="h-4 w-4 text-emerald-600" />
          <span className="max-w-[56vw] truncate">{toast.text}</span>
          {toast.undo && (
            <button
              onClick={() => {
                toast.undo!();
                setToast(null);
              }}
              className="inline-flex items-center gap-1 rounded-full bg-[#000000] px-3 py-1.5 text-xs font-bold text-[#ffffff]"
            >
              <Undo2 className="h-3.5 w-3.5" /> Desfazer
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/* =============================== peças comuns =============================== */
function SectionHead({ title, sub, action, dot = ORANGE }: { title: string; sub?: string; action?: ReactNode; dot?: string }) {
  return (
    <div className="mb-4 flex items-start gap-3">
      <div className="min-w-0 flex-1">
        <h2 className="flex items-center gap-2 text-lg font-black tracking-[-0.03em] md:text-xl">
          <span aria-hidden className="h-2.5 w-2.5 shrink-0" style={{ background: dot }} />
          {title}
        </h2>
        {sub && <p className="mt-0.5 text-xs text-[#8a8a85] md:text-sm">{sub}</p>}
      </div>
      {action}
    </div>
  );
}
function LinkBtn({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button onClick={onClick} className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#262626] px-3 py-1.5 text-xs font-bold text-[#c9c9c4] transition-colors hover:border-[#3a3a3a] hover:text-white">
      {children} <ArrowUpRight className="h-3.5 w-3.5" />
    </button>
  );
}
function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-2xl border border-dashed border-[#2a2a2a] px-4 py-6 text-center text-sm text-[#8a8a85]">{children}</p>;
}

function QuickMenu({ quick }: { quick: (id: QuickId) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="menu" className="flex h-11 items-center gap-2 rounded-full bg-[#ffffff] px-5 text-sm font-extrabold text-[#000000] transition-transform hover:-translate-y-0.5">
        <Plus className="h-4 w-4" /> Novo <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div role="menu" className="absolute left-0 top-[calc(100%+8px)] z-50 w-64 overflow-hidden rounded-[20px] border border-[#2a2a2a] bg-[#121212] p-1.5 shadow-2xl sm:left-auto sm:right-0">
            {QUICK_ACTIONS.map((a) => (
              <button
                key={a.id}
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  quick(a.id);
                }}
                className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left hover:bg-[#1f1f1f]"
              >
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#1f1f1f] text-[#ff6a2b]">
                  <a.icon className="h-4 w-4" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-bold text-[#f4f4f0]">{a.label}</span>
                  <span className="block truncate text-[11px] text-[#8a8a85]">{a.hint}</span>
                </span>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function Personalize({ prefs, setPrefs, onClose }: { prefs: Prefs; setPrefs: (p: Prefs) => void; onClose: () => void }) {
  const move = (id: SectionId, d: -1 | 1) => {
    const o = [...prefs.order];
    const i = o.indexOf(id);
    const j = i + d;
    if (j < 0 || j >= o.length) return;
    [o[i], o[j]] = [o[j], o[i]];
    setPrefs({ ...prefs, order: o });
  };
  return (
    <div className={cn(card, "p-4 md:p-5")}>
      <div className="mb-3 flex items-center gap-2">
        <p className="flex-1 text-sm font-extrabold">Personalizar a Home</p>
        <div className="flex rounded-full border border-[#262626] p-0.5">
          {([false, true] as const).map((c) => (
            <button key={String(c)} onClick={() => setPrefs({ ...prefs, compact: c })} className={cn("flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold", prefs.compact === c ? "bg-[#ffffff] text-[#000000]" : "text-[#8a8a85]")}>
              {c ? <Rows3 className="h-3.5 w-3.5" /> : <LayoutGrid className="h-3.5 w-3.5" />} {c ? "Compacta" : "Completa"}
            </button>
          ))}
        </div>
        <button onClick={onClose} aria-label="Fechar personalização" className="grid h-8 w-8 place-items-center rounded-full text-[#8a8a85] hover:bg-[#1f1f1f]">
          <X className="h-4 w-4" />
        </button>
      </div>
      <ul className="grid gap-1.5 sm:grid-cols-2">
        {prefs.order.map((id, i) => {
          const s = SECTIONS.find((x) => x.id === id)!;
          const hidden = prefs.hidden.includes(id);
          return (
            <li key={id} className="flex items-center gap-2 rounded-2xl bg-[#1a1a1a] px-3 py-2">
              <span className={cn("flex-1 truncate text-sm font-semibold", hidden && "text-[#6f6f6a] line-through")}>{s.label}</span>
              <button onClick={() => move(id, -1)} disabled={i === 0} aria-label={`Subir ${s.label}`} className="grid h-7 w-7 place-items-center rounded-full text-[#8a8a85] hover:bg-[#262626] disabled:opacity-30">
                <ArrowUp className="h-3.5 w-3.5" />
              </button>
              <button onClick={() => move(id, 1)} disabled={i === prefs.order.length - 1} aria-label={`Descer ${s.label}`} className="grid h-7 w-7 place-items-center rounded-full text-[#8a8a85] hover:bg-[#262626] disabled:opacity-30">
                <ArrowDown className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => setPrefs({ ...prefs, hidden: hidden ? prefs.hidden.filter((x) => x !== id) : [...prefs.hidden, id] })}
                aria-label={hidden ? `Mostrar ${s.label}` : `Ocultar ${s.label}`}
                className="grid h-7 w-7 place-items-center rounded-full text-[#8a8a85] hover:bg-[#262626]"
              >
                {hidden ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </li>
          );
        })}
      </ul>
      <button onClick={() => setPrefs(DEFAULT_PREFS)} className="mt-3 text-xs font-semibold text-[#8a8a85] underline hover:text-white">
        Voltar ao padrão
      </button>
    </div>
  );
}

/* =============================== Lola =============================== */
function LolaSection({
  lola,
  messages,
  compact,
  go,
  tasks,
  complete,
}: {
  lola: ReturnType<typeof lolaBriefing>;
  messages: RobotMessage[];
  compact: boolean;
  user: UserAccount;
  go: (g: GoTarget) => void;
  tasks: Task[];
  complete: (t: Task) => void;
}) {
  const [plan, setPlan] = useState(false);
  const toneCls = { alert: "text-[#ff8a7a]", info: "text-[#f4f4f0]", ok: "text-[#a6f4c6]" };
  const open = tasks.filter((t) => !t.done);
  return (
    <section id="lola" aria-label="Lola, assistente" className={cn(card, "relative overflow-hidden")}>
      <div className={cn("grid gap-0", !compact && "xl:grid-cols-[minmax(220px,300px)_1fr]")}>
        {!compact && (
          <div className="relative min-h-[210px] border-b border-[#262626] bg-[radial-gradient(circle_at_50%_70%,rgba(255,77,23,0.16),transparent_65%)] xl:border-b-0 xl:border-r">
            <RobotStage variant="home" messages={messages} christmas={isChristmasSeason(new Date())} stageClassName="relative h-full min-h-[210px] w-full" />
          </div>
        )}
        <div className="min-w-0 p-5 md:p-6">
          <p className={eyebrow}>
            <Sparkles className="mr-1 inline h-3.5 w-3.5 text-[#ff6a2b]" /> Lola · leitura do seu dia
          </p>
          <p className="mt-2 text-[clamp(22px,2.6vw,32px)] font-black leading-[1.05] tracking-[-0.04em]">{lola.headline}</p>
          <ul className="mt-3 space-y-1.5">
            {lola.lines.map((l, i) => (
              <li key={i} className={cn("flex gap-2 text-sm leading-snug", toneCls[l.tone])}>
                <span aria-hidden className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-current opacity-70" />
                {l.text}
              </li>
            ))}
          </ul>
          <div className="mt-4 flex flex-wrap gap-2">
            <button onClick={() => setPlan((p) => !p)} aria-expanded={plan} className="inline-flex items-center gap-1.5 rounded-full bg-[#ff4d17] px-4 py-2 text-sm font-extrabold text-black">
              <ListChecks className="h-4 w-4" /> {plan ? "Fechar plano" : "Organizar meu dia"}
            </button>
            <button onClick={() => document.getElementById("meu-dia")?.scrollIntoView({ behavior: "smooth", block: "start" })} className="rounded-full border border-[#262626] px-4 py-2 text-sm font-bold text-[#c9c9c4] hover:text-white">
              Ver prioridades
            </button>
          </div>
          {plan && (
            <div className="mt-4 rounded-2xl bg-[#1a1a1a] p-4">
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#8a8a85]">Sugestão de ordem para hoje</p>
              {lola.focus.length === 0 ? (
                <p className="mt-2 text-sm text-[#8a8a85]">Nenhuma tarefa pendente para organizar.</p>
              ) : (
                <ol className="mt-2 space-y-2">
                  {lola.focus.map((t, i) => (
                    <li key={`${t.crmId ?? t.id}`} className="flex items-center gap-3">
                      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-black text-black" style={{ background: AREA[t.group].main }}>
                        {i + 1}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{t.text}</span>
                        <span className="block text-xs text-[#8a8a85]">
                          {AREA[t.group].label} · {t.due ? relDue(t.due) : "sem prazo"} · prioridade {PRIO_LABEL[t.prio ?? "media"].toLowerCase()}
                        </span>
                      </span>
                      <button onClick={() => complete(t)} aria-label={`Concluir ${t.text}`} className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-[#333] text-[#c9c9c4] hover:bg-[#ffffff] hover:text-black">
                        <Check className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
                </ol>
              )}
              {open.length > lola.focus.length && (
                <button onClick={() => go({ t: "tarefas" })} className="mt-3 text-xs font-semibold text-[#8a8a85] underline hover:text-white">
                  Ver as outras {open.length - lola.focus.length} no menu Tarefas
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

/* =============================== Meu Dia =============================== */
function MeuDia({
  tasks,
  crm,
  patch,
  complete,
  go,
  compact,
  quick,
}: {
  tasks: Task[];
  crm: CrmStore;
  patch: (t: Task, p: Partial<Task>, msg?: string) => void;
  complete: (t: Task) => void;
  go: (g: GoTarget) => void;
  compact: boolean;
  quick: (id: QuickId) => void;
}) {
  const [filter, setFilter] = usePersisted<DayFilter>("home:filtro", "todas");
  const [openId, setOpenId] = useState<string | null>(null);
  const stats = dayStats(tasks);
  const keyOf = (t: Task) => (t.crmId ? `c${t.crmId}` : `t${t.id}`);
  const open = tasks.filter((t) => !t.done);
  const counts = Object.fromEntries(DAY_FILTERS.map((f) => [f.id, open.filter((t) => matchesDay(t, f.id)).length])) as Record<DayFilter, number>;
  const list = open.filter((t) => matchesDay(t, filter)).sort((a, b) => byPriority(a, b));
  const max = compact ? 5 : 8;
  const [all, setAll] = useState(false);
  const shown = all ? list : list.slice(0, max);

  const kpis = [
    { label: "Pendentes", value: stats.pendentes, f: "todas" as DayFilter, color: "#f4f4f0" },
    { label: "Vencem hoje", value: stats.hoje, f: "hoje" as DayFilter, color: "#ffd84d" },
    { label: "Atrasadas", value: stats.atrasadas, f: "atrasadas" as DayFilter, color: LATE },
    { label: "Concluídas hoje", value: stats.concluidasHoje, f: null, color: "#4be38d" },
  ];

  return (
    <section id="meu-dia" aria-label="Meu Dia" className={cn(card, "scroll-mt-24 p-4 md:p-6")}>
      <SectionHead
        title="Meu Dia"
        sub="Tarefas pessoais, do Shark e atividades do CRM do Stefanini, por ordem de execução."
        action={<LinkBtn onClick={() => go({ t: "tarefas" })}>Tarefas</LinkBtn>}
      />
      <div className="grid grid-cols-2 gap-2 xl:grid-cols-4 md:gap-3">
        {kpis.map((k) => (
          <button
            key={k.label}
            disabled={!k.f}
            onClick={() => k.f && setFilter(k.f)}
            className={cn("rounded-2xl border border-[#262626] bg-[#0d0d0d] px-4 text-left transition-colors enabled:hover:border-[#3a3a3a]", compact ? "py-2.5" : "py-3.5", k.f && filter === k.f && "border-[#f4f4f0]")}
          >
            <span className="block text-[11px] font-bold uppercase tracking-[0.12em] text-[#8a8a85]">{k.label}</span>
            <span className={cn("block font-black leading-none tracking-[-0.05em]", compact ? "mt-1 text-2xl" : "mt-2 text-[34px]")} style={{ color: k.value ? k.color : "#5a5a56" }}>
              {k.value}
            </span>
          </button>
        ))}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <p className="mr-1 text-sm font-extrabold">Prioridades</p>
        <div role="tablist" aria-label="Filtro de tarefas" className="flex max-w-full gap-1 overflow-x-auto rounded-full border border-[#262626] p-1 [scrollbar-width:none]">
          {DAY_FILTERS.map((f) => (
            <button key={f.id} role="tab" aria-selected={filter === f.id} onClick={() => setFilter(f.id)} className={cn("shrink-0 rounded-full px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.08em]", filter === f.id ? "bg-[#ffffff] text-[#000000]" : "text-[#8a8a85] hover:text-white")}>
              {f.label} <span className={cn("ml-0.5", filter === f.id ? "text-[#555]" : "text-[#5a5a56]")}>{counts[f.id]}</span>
            </button>
          ))}
        </div>
      </div>

      <ul className="mt-3 divide-y divide-[#1f1f1f]">
        {shown.length === 0 && (
          <li className="py-2">
            <Empty>
              {open.length === 0 ? (
                <>
                  Nenhuma tarefa pendente.{" "}
                  <button className="font-bold text-[#f4f4f0] underline" onClick={() => quick("tarefa")}>
                    Criar tarefa
                  </button>
                </>
              ) : (
                "Nada neste filtro."
              )}
            </Empty>
          </li>
        )}
        {shown.map((t) => {
          const k = keyOf(t);
          const d = daysUntil(t.due);
          const isOpen = openId === k;
          const area = AREA[t.group];
          return (
            <li key={k} className="py-1.5">
              <div className={cn("flex items-center gap-3 rounded-2xl px-2 py-2", isOpen && "bg-[#1a1a1a]")}>
                <button onClick={() => complete(t)} aria-label={`Concluir ${t.text}`} title="Concluir" className="grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 text-transparent transition-colors hover:text-black" style={{ borderColor: area.main }} onMouseEnter={(e) => (e.currentTarget.style.background = area.main)} onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}>
                  <Check className="h-3.5 w-3.5" />
                </button>
                <button onClick={() => setOpenId(isOpen ? null : k)} aria-expanded={isOpen} className="min-w-0 flex-1 text-left">
                  <span className="block truncate text-sm font-semibold">{t.text}</span>
                  <span className="flex flex-wrap items-center gap-x-2 text-xs text-[#8a8a85]">
                    <span style={{ color: area.light }}>{t.fonte ?? area.label}</span>
                    {t.prio === "alta" && <span className="font-bold text-[#ff8a7a]">Alta</span>}
                  </span>
                </button>
                <span className={cn("shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold", d === null ? "text-[#6f6f6a]" : d < 0 ? "bg-[#ff6b5a] text-black" : d === 0 ? "bg-[#ffd84d] text-black" : "text-[#c9c9c4]")}>{t.due ? relDue(t.due) : "Sem prazo"}</span>
                <ChevronDown className={cn("h-4 w-4 shrink-0 text-[#6f6f6a] transition-transform max-sm:hidden", isOpen && "rotate-180")} />
              </div>
              {isOpen && <TaskDetail t={t} crm={crm} patch={patch} complete={complete} go={go} />}
            </li>
          );
        })}
      </ul>
      {list.length > max && (
        <button onClick={() => setAll((a) => !a)} className="mt-2 w-full rounded-full border border-[#262626] py-2 text-xs font-bold text-[#c9c9c4] hover:text-white">
          {all ? "Mostrar menos" : `Mostrar mais ${list.length - max}`}
        </button>
      )}
    </section>
  );
}

function TaskDetail({ t, crm, patch, complete, go }: { t: Task; crm: CrmStore; patch: (t: Task, p: Partial<Task>, msg?: string) => void; complete: (t: Task) => void; go: (g: GoTarget) => void }) {
  const target = taskTarget(t, crm);
  const area = AREA[t.group];
  const today = new Date();
  return (
    <div className="mx-2 mb-2 mt-1 rounded-2xl border border-[#262626] bg-[#0d0d0d] p-4">
      {t.desc ? <p className="whitespace-pre-wrap text-sm text-[#c9c9c4]">{t.desc}</p> : <p className="text-sm text-[#6f6f6a]">Sem descrição.</p>}
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-xs sm:grid-cols-4">
        <div>
          <dt className="text-[#6f6f6a]">Área</dt>
          <dd className="font-semibold" style={{ color: area.light }}>
            {area.label}
          </dd>
        </div>
        <div>
          <dt className="text-[#6f6f6a]">Prazo</dt>
          <dd className="font-semibold">{t.due ? longDue(t.due) : "Sem prazo"}</dd>
        </div>
        <div>
          <dt className="text-[#6f6f6a]">Origem</dt>
          <dd className="truncate font-semibold">{t.crmId ? "CRM Stefanini" : "Tarefas"}</dd>
        </div>
        <div>
          <dt className="text-[#6f6f6a]">Criada</dt>
          <dd className="font-semibold">{t.createdAt ? fmtShort(toYmd(new Date(t.createdAt))) : "—"}</dd>
        </div>
      </dl>
      <div className="mt-4 flex flex-wrap items-end gap-2">
        <label className="text-xs text-[#8a8a85]">
          Prioridade
          <select
            value={t.prio ?? "media"}
            onChange={(e) => patch(t, { prio: e.target.value as Task["prio"] }, `Prioridade: ${PRIO_LABEL[e.target.value as keyof typeof PRIO_LABEL]}`)}
            className="mt-1 block h-9 rounded-full border border-[#262626] bg-[#121212] px-3 text-sm font-semibold text-[#f4f4f0]"
          >
            <option value="alta">Alta</option>
            <option value="media">Média</option>
            <option value="baixa">Baixa</option>
          </select>
        </label>
        <label className="text-xs text-[#8a8a85]">
          Prazo
          <input
            type="date"
            value={t.due ?? ""}
            onChange={(e) => e.target.value && patch(t, { due: e.target.value }, `Prazo: ${longDue(e.target.value)}`)}
            className="mt-1 block h-9 rounded-full border border-[#262626] bg-[#121212] px-3 text-sm font-semibold text-[#f4f4f0] [color-scheme:dark]"
          />
        </label>
        <button onClick={() => patch(t, { due: toYmd(addDays(today, 1)) }, "Prazo: amanhã")} className="h-9 rounded-full border border-[#262626] px-3 text-xs font-bold text-[#c9c9c4] hover:text-white">
          Amanhã
        </button>
        <div className="flex flex-1 justify-end gap-2">
          <button onClick={() => go(target)} className="inline-flex h-9 items-center gap-1 rounded-full border border-[#262626] px-3 text-xs font-bold text-[#c9c9c4] hover:text-white">
            Abrir no {t.crmId ? "Stefanini" : "Tarefas"} <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
          <button onClick={() => complete(t)} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#ffffff] px-4 text-xs font-extrabold text-[#000000]">
            <Check className="h-3.5 w-3.5" /> Concluir
          </button>
        </div>
      </div>
    </div>
  );
}

/* =============================== Agenda =============================== */
function Agenda({ items, go, compact }: { items: ReturnType<typeof buildAgenda>; go: (g: GoTarget) => void; compact: boolean }) {
  const [range, setRange] = usePersisted<0 | 7 | 14>("home:agenda", 7);
  const late = items.filter((i) => i.late);
  const upcoming = items.filter((i) => !i.late && (daysUntil(i.date) ?? 99) <= range);
  const groups = new Map<string, typeof items>();
  for (const i of upcoming) groups.set(i.date, [...(groups.get(i.date) ?? []), i]);
  const limit = compact ? 6 : 12;
  let n = 0;
  return (
    <section aria-label="Agenda" className={cn(card, "h-full p-4 md:p-6")}>
      <SectionHead
        title="Agenda"
        sub="Tarefas com prazo, compromissos, entregas e prazos de projetos."
        dot="#f4f4f0"
        action={
          <div role="tablist" aria-label="Período da agenda" className="flex shrink-0 gap-0.5 rounded-full border border-[#262626] p-0.5">
            {([0, 7, 14] as const).map((r) => (
              <button key={r} role="tab" aria-selected={range === r} onClick={() => setRange(r)} className={cn("rounded-full px-2.5 py-1 text-[11px] font-bold", range === r ? "bg-[#ffffff] text-[#000000]" : "text-[#8a8a85]")}>
                {r === 0 ? "Hoje" : `${r} dias`}
              </button>
            ))}
          </div>
        }
      />
      {late.length > 0 && (
        <div className="mb-3 rounded-2xl border border-[#ff6b5a]/40 bg-[#ff6b5a]/10 p-3">
          <p className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[#ff8a7a]">
            <AlertTriangle className="h-3.5 w-3.5" /> {late.length} atrasado{late.length > 1 ? "s" : ""}
          </p>
          <ul className="space-y-1">
            {late.slice(0, compact ? 3 : 5).map((i) => (
              <AgendaRow key={i.id} i={i} go={go} />
            ))}
          </ul>
          {late.length > (compact ? 3 : 5) && <p className="mt-1 text-[11px] text-[#ff8a7a]">+ {late.length - (compact ? 3 : 5)} atrasados</p>}
        </div>
      )}
      {upcoming.length === 0 ? (
        <Empty>{range === 0 ? "Nada marcado para hoje." : `Nada marcado nos próximos ${range} dias.`}</Empty>
      ) : (
        <div className="space-y-3">
          {[...groups.entries()].map(([date, list]) => {
            if (n >= limit) return null;
            const slice = list.slice(0, limit - n);
            n += slice.length;
            const d = daysUntil(date) ?? 0;
            return (
              <div key={date}>
                <p className={cn("mb-1 text-[11px] font-bold uppercase tracking-[0.12em]", d === 0 ? "text-[#ffd84d]" : d === 1 ? "text-[#f4f4f0]" : "text-[#6f6f6a]")}>
                  {relDay(date)}
                  {d > 1 ? "" : ` · ${fmtShort(date)}`}
                </p>
                <ul className="space-y-1">
                  {slice.map((i) => (
                    <AgendaRow key={i.id} i={i} go={go} />
                  ))}
                </ul>
              </div>
            );
          })}
          {upcoming.length > limit && <p className="text-xs text-[#6f6f6a]">+ {upcoming.length - limit} itens no período</p>}
        </div>
      )}
    </section>
  );
}
function AgendaRow({ i, go }: { i: ReturnType<typeof buildAgenda>[number]; go: (g: GoTarget) => void }) {
  return (
    <li>
      <button onClick={() => go(i.go)} className="flex w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left hover:bg-[#1a1a1a]">
        <span aria-hidden className="h-8 w-1 shrink-0 rounded-full" style={{ background: AREA[i.area].main }} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold">{i.title}</span>
          <span className="block truncate text-xs text-[#8a8a85]">
            {AGENDA_KIND[i.kind]}
            {i.sub && i.sub !== "Tarefa" ? ` · ${i.sub}` : ""}
            {i.late ? ` · ${fmtShort(i.date)}` : ""}
          </span>
        </span>
        {i.hora && <span className="shrink-0 text-xs font-bold text-[#c9c9c4]">{i.hora}</span>}
        <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[#5a5a56]" />
      </button>
    </li>
  );
}

/* =============================== Stefanini =============================== */
function Stefanini({ crm, go, compact }: { crm: CrmStore; go: (g: GoTarget) => void; compact: boolean }) {
  const s = stefaniniSummary(crm);
  const maxStage = Math.max(1, ...s.stages.map((x) => x.count));
  const pct = s.goal ? Math.min(100, Math.round((s.sold / s.goal) * 100)) : null;
  const pend = s.lateActs.length + s.prazos.length;
  return (
    <section aria-label="Gestão comercial Stefanini" className={cn(card, "h-full p-4 md:p-6")}>
      <SectionHead title="Comercial Stefanini" sub="Clientes, oportunidades, pipeline e próximas ações do CRM." dot={AREA.stefanini.main} action={<LinkBtn onClick={() => go({ t: "crm" })}>Abrir CRM</LinkBtn>} />
      <div className="grid grid-cols-3 gap-2">
        {[
          { label: "Clientes", value: s.clients },
          { label: "Oportunidades", value: s.openOpps },
          { label: "Em análise", value: s.emAnalise },
        ].map((k) => (
          <div key={k.label} className="rounded-2xl bg-[#0d0d0d] px-3 py-2.5">
            <p className="truncate text-[10px] font-bold uppercase tracking-[0.12em] text-[#8a8a85]">{k.label}</p>
            <p className="mt-1 text-2xl font-black tracking-[-0.05em]">{k.value}</p>
          </div>
        ))}
      </div>

      <div className="mt-4">
        <div className="mb-2 flex items-baseline justify-between gap-2">
          <p className="text-xs font-bold text-[#c9c9c4]">Pipeline</p>
          <p className="text-xs text-[#8a8a85]">{s.propostas} em proposta/negociação{s.pipeline ? ` · ${money(s.pipeline)}` : ""}</p>
        </div>
        {s.openOpps === 0 ? (
          <Empty>Nenhuma oportunidade aberta.</Empty>
        ) : (
          <ul className="space-y-1.5">
            {s.stages.map((st) => (
              <li key={st.id} className="flex items-center gap-2 text-xs">
                <span className="w-24 shrink-0 truncate text-[#8a8a85]">{st.label}</span>
                <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#1f1f1f]">
                  <span className="block h-full rounded-full" style={{ width: `${(st.count / maxStage) * 100}%`, background: AREA.stefanini.main }} />
                </span>
                <span className="w-6 shrink-0 text-right font-bold">{st.count}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-4 rounded-2xl bg-[#0d0d0d] p-3">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-xs font-bold text-[#c9c9c4]">Meta comercial {s.year}</p>
          <p className="text-xs text-[#8a8a85]">{s.goal ? `${money(s.sold)} de ${money(s.goal)}` : "sem meta definida"}</p>
        </div>
        <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-[#1f1f1f]">
          <div className="h-full rounded-full" style={{ width: `${pct ?? 0}%`, background: `linear-gradient(90deg, ${AREA.stefanini.main}, ${ORANGE})` }} />
        </div>
        {pct !== null ? (
          <p className="mt-1 text-right text-xs font-bold">{pct}%</p>
        ) : (
          <button onClick={() => go({ t: "crm" })} className="mt-1 text-xs font-semibold text-[#8a8a85] underline">
            Definir no Planejamento
          </button>
        )}
      </div>

      {pend > 0 && (
        <p className="mt-3 flex items-center gap-1.5 text-xs font-bold text-[#ff8a7a]">
          <AlertTriangle className="h-3.5 w-3.5" />
          {[s.lateActs.length && `${s.lateActs.length} atividade${s.lateActs.length > 1 ? "s" : ""} atrasada${s.lateActs.length > 1 ? "s" : ""}`, s.prazos.length && `${s.prazos.length} projeto${s.prazos.length > 1 ? "s" : ""} com prazo em 7 dias`].filter(Boolean).join(" · ")}
        </p>
      )}

      {!compact && (
        <div className="mt-4">
          <p className="mb-1.5 text-xs font-bold text-[#c9c9c4]">Próximas ações</p>
          {s.nextActs.length === 0 ? (
            <Empty>Nenhuma atividade aberta no CRM.</Empty>
          ) : (
            <ul className="space-y-1">
              {s.nextActs.map((a) => {
                const d = a.vencimento ? daysUntil(a.vencimento) : null;
                return (
                  <li key={a.id}>
                    <button onClick={() => go(actTarget(a))} className="flex w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left hover:bg-[#1a1a1a]">
                      <CalendarClock className="h-4 w-4 shrink-0 text-[#8a8a85]" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{a.titulo}</span>
                        <span className="block truncate text-xs text-[#8a8a85]">
                          {a.tipo} · {crm.clients.find((c) => c.id === a.clientId)?.fantasia || crm.clients.find((c) => c.id === a.clientId)?.nome || "—"}
                        </span>
                      </span>
                      <span className={cn("shrink-0 text-xs font-bold", d !== null && d < 0 ? "text-[#ff8a7a]" : "text-[#c9c9c4]")}>{a.vencimento ? relDay(a.vencimento) : "sem data"}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}

/* =============================== Shark =============================== */
function Shark({ shark, go, compact }: { shark: SharkStore; go: (g: GoTarget) => void; compact: boolean }) {
  const cards = sharkCards(shark);
  const shown = compact ? cards.slice(0, 3) : cards;
  return (
    <section aria-label="Projetos Shark" className={cn(card, "h-full p-4 md:p-6")}>
      <SectionHead title="Projetos Shark" sub="Etapa, artes, progresso e próxima entrega de cada projeto." dot={AREA.shark.main} action={<LinkBtn onClick={() => go({ t: "shark" })}>Abrir Shark</LinkBtn>} />
      {cards.length === 0 ? (
        <Empty>Nenhum projeto cadastrado no Shark.</Empty>
      ) : (
        <ul className="space-y-2">
          {shown.map((c) => (
            <li key={c.id}>
              <button onClick={() => go({ t: "shark", id: c.id })} className="w-full rounded-2xl border border-[#262626] bg-[#0d0d0d] p-3 text-left transition-colors hover:border-[#3a3a3a]">
                <div className="flex items-center gap-2.5">
                  <span aria-hidden className="h-3 w-3 shrink-0 rounded-full ring-2 ring-[#262626]" style={{ background: c.color }} />
                  <span className="min-w-0 flex-1 truncate text-sm font-extrabold">{c.name}</span>
                  <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.08em]", c.status.tone === "late" ? "bg-[#ff6b5a] text-black" : c.status.tone === "ok" ? "bg-[#4be38d] text-black" : "bg-[#1f1f1f] text-[#8a8a85]")}>{c.status.label}</span>
                </div>
                <p className="mt-1.5 truncate text-xs text-[#8a8a85]">
                  {c.stage} · {c.arts} arte{c.arts === 1 ? "" : "s"} · {c.open} pendente{c.open === 1 ? "" : "s"}
                  {c.review ? ` (${c.review} em revisão)` : ""}
                </p>
                {c.pct !== null && (
                  <div className="mt-2 flex items-center gap-2">
                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#1f1f1f]">
                      <span className="block h-full rounded-full" style={{ width: `${Math.round(c.pct * 100)}%`, background: AREA.shark.main }} />
                    </span>
                    <span className="text-[11px] font-bold">{Math.round(c.pct * 100)}%</span>
                  </div>
                )}
                <p className="mt-1.5 text-[11px] text-[#c9c9c4]">{c.next ? `Próxima entrega: ${c.next.label} · ${relDay(c.next.date)}` : "Sem entrega com prazo"}</p>
              </button>
            </li>
          ))}
        </ul>
      )}
      {compact && cards.length > shown.length && <p className="mt-2 text-xs text-[#6f6f6a]">+ {cards.length - shown.length} projetos</p>}
    </section>
  );
}

/* =============================== Indicadores =============================== */
function Indicadores({ tasks, compact }: { tasks: Task[]; compact: boolean }) {
  const p = productivity(tasks);
  const maxW = Math.max(1, ...p.weeks.map((w) => w.n));
  const maxA = Math.max(1, ...p.byArea.map((a) => a.n));
  return (
    <section aria-label="Indicadores de produtividade" className={cn(card, "h-full p-4 md:p-6")}>
      <SectionHead title="Produtividade" sub="Calculado a partir das tarefas e atividades concluídas." dot="#ffd84d" />
      <div className="grid grid-cols-3 gap-2">
        {[
          { label: "Feitas no mês", value: String(p.doneMonth) },
          { label: "Taxa de conclusão", value: p.rate === null ? "—" : `${p.rate}%` },
          { label: "Atrasadas", value: String(p.late), late: p.late > 0 },
        ].map((k) => (
          <div key={k.label} className="rounded-2xl bg-[#0d0d0d] px-3 py-2.5">
            <p className="truncate text-[10px] font-bold uppercase tracking-[0.12em] text-[#8a8a85]">{k.label}</p>
            <p className="mt-1 text-2xl font-black tracking-[-0.05em]" style={{ color: k.late ? LATE : undefined }}>
              {k.value}
            </p>
          </div>
        ))}
      </div>
      {!compact && (
        <div className="mt-4">
          <p className="mb-2 text-xs font-bold text-[#c9c9c4]">Concluídas por semana</p>
          <div className="flex h-28 items-end gap-2" role="img" aria-label={`Concluídas nas últimas 6 semanas: ${p.weeks.map((w) => `${w.label} ${w.n}`).join(", ")}`}>
            {p.weeks.map((w, i) => (
              <div key={w.label} className="flex flex-1 flex-col items-center gap-1">
                <span className="text-[11px] font-bold text-[#c9c9c4]">{w.n || ""}</span>
                <span className="w-full rounded-t-lg" style={{ height: `${Math.max(4, (w.n / maxW) * 72)}px`, background: i === p.weeks.length - 1 ? ORANGE : "#2a2a2a" }} />
                <span className="text-[10px] text-[#6f6f6a]">{w.label}</span>
              </div>
            ))}
          </div>
        </div>
      )}
      <div className="mt-4">
        <p className="mb-2 text-xs font-bold text-[#c9c9c4]">Pendentes por área</p>
        <ul className="space-y-1.5">
          {p.byArea.map((a) => (
            <li key={a.g} className="flex items-center gap-2 text-xs">
              <span className="w-20 shrink-0 text-[#8a8a85]">{AREA[a.g].label}</span>
              <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#1f1f1f]">
                <span className="block h-full rounded-full" style={{ width: `${(a.n / maxA) * 100}%`, background: AREA[a.g].main }} />
              </span>
              <span className="w-6 shrink-0 text-right font-bold">{a.n}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
