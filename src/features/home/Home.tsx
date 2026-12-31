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
import type { RobotMessage } from "@/features/lola/RobotStage";
import { LolaMaga } from "@/features/lola/LolaMaga";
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
import { BN, BentoTitle, GRADIENTE, PillTabs, ProgressCard, Stat } from "@/components/bento";

/* ---------------- identidade (mesma da tela de Tarefas) ---------------- */
const AREA: Record<TaskGroup, { label: string; main: string; light: string }> = {
  stefanini: { label: "Stefanini", main: "#9b8cff", light: "#c6bdff" },
  shark: { label: "Shark", main: "#4be38d", light: "#a6f4c6" },
  pessoal: { label: "Pessoal", main: "#ff9ccf", light: "#ffc6e3" },
};

const card = "rounded-[24px] border border-[#262626] bg-[#121212] text-[#f4f4f0]";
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
  personagem,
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
  /** resumo do personagem RPG (mesmo XP das Metas) */
  personagem?: ReactNode;
}) {
  const [prefsRaw, setPrefs] = usePersisted<Prefs>("home:prefs", DEFAULT_PREFS);
  const prefs: Prefs = {
    ...DEFAULT_PREFS,
    ...prefsRaw,
    order: [...(prefsRaw?.order ?? []).filter((id) => SECTIONS.some((s) => s.id === id)), ...DEFAULT_PREFS.order.filter((id) => !(prefsRaw?.order ?? []).includes(id))],
  };
  const [custom, setCustom] = useState(false);
  const [filter, setFilter] = usePersisted<DayFilter>("home:filtro", "todas");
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
    lola: <LolaSection key="lola" personagem={personagem} lola={lola} messages={messages} compact={prefs.compact} user={user} go={go} tasks={tasks} complete={complete} filter={filter} setFilter={setFilter} />,
    dia: <MeuDia key="dia" tasks={tasks} crm={crm} shark={shark} patch={patch} complete={complete} go={go} compact={prefs.compact} quick={quick} filter={filter} setFilter={setFilter} />,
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
          {unread > 0 && <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-[#ff4fa3] px-1 text-[10px] font-black text-black">{unread > 9 ? "9+" : unread}</span>}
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

      <div className="grid gap-3 md:gap-3.5 lg:grid-cols-2 2xl:grid-cols-4">
        {visible.map((id) => (
          <div key={id} className={cn("min-w-0", SECTIONS.find((s) => s.id === id)!.wide && "col-span-full")}>
            {sectionNode[id]}
          </div>
        ))}
        {visible.length === 0 && (
          <div className={cn(card, "col-span-full p-8 text-center text-sm text-[#8a8a85]")}>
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
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#1f1f1f] text-[#ff4fa3]">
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
  personagem,
  lola,
  compact,
  go,
  tasks,
  complete,
  filter,
  setFilter,
}: {
  personagem?: ReactNode;
  lola: ReturnType<typeof lolaBriefing>;
  messages: RobotMessage[];
  compact: boolean;
  user: UserAccount;
  go: (g: GoTarget) => void;
  tasks: Task[];
  complete: (t: Task) => void;
  filter: DayFilter;
  setFilter: (f: DayFilter) => void;
}) {
  const [plan, setPlan] = useState(false);
  const open = tasks.filter((t) => !t.done);
  const st = dayStats(tasks);
  const doDia = st.concluidasHoje + st.hoje + st.atrasadas;
  const pct = doDia ? (st.concluidasHoje / doDia) * 100 : 0;
  const pick = (f: DayFilter) => {
    setFilter(f);
    document.getElementById("meu-dia")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  return (
    <section id="lola" aria-label="Lola, assistente" className="grid gap-3 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-3.5">
      {/* a Lola em destaque, com uma frase só */}
      <div className="bn-card flex min-h-[340px] flex-col bg-[radial-gradient(circle_at_50%_62%,rgba(155,140,255,0.28),transparent_62%)]">
        {!compact && (
          <LolaMaga className="m-2 mb-3 aspect-[3/2] rounded-[20px] ring-2 ring-[#ff4fa3]/40 sm:m-3" />
        )}
        <div className="relative p-4 pt-0 sm:p-5 sm:pt-0">
          <p className="bn-label flex items-center gap-1.5 text-[#c6bdff]">
            <Sparkles className="h-3.5 w-3.5" /> Lola
          </p>
          <p className="bn-title mt-1.5 text-[clamp(24px,2.6vw,34px)]">{lola.headline}</p>
          <ul className="sr-only">
            {lola.lines.map((l, i) => (
              <li key={i}>{l.text}</li>
            ))}
          </ul>
          <button
            onClick={() => setPlan((p) => !p)}
            aria-expanded={plan}
            className="mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-full px-5 text-sm font-extrabold text-[#000000]"
            style={{ background: GRADIENTE }}
          >
            <ListChecks className="h-4 w-4" /> {plan ? "Fechar plano" : "Organizar meu dia"}
          </button>
          {plan && (
            <div className="mt-3 rounded-[20px] bg-[#0d0d0d] p-3">
              {lola.focus.length === 0 ? (
                <p className="text-sm text-[#8a8a85]">Nada pendente para organizar.</p>
              ) : (
                <ol className="space-y-2">
                  {lola.focus.map((t, i) => (
                    <li key={`${t.crmId ?? t.id}`} className="flex items-center gap-3">
                      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-black text-black" style={{ background: AREA[t.group].main }}>
                        {i + 1}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-bold">{t.text}</span>
                        <span className="block text-xs text-[#8a8a85]">{t.due ? relDue(t.due) : "sem prazo"}</span>
                      </span>
                      <button onClick={() => complete(t)} aria-label={`Concluir ${t.text}`} className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#f4f4f0] text-black">
                        <Check className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
                </ol>
              )}
              {open.length > lola.focus.length && (
                <button onClick={() => go({ t: "tarefas" })} className="mt-2 text-xs font-bold text-[#8a8a85] underline hover:text-white">
                  Mais {open.length - lola.focus.length} no menu Tarefas
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* o dia em números grandes */}
      <div className="grid grid-cols-2 gap-3 md:gap-3.5">
        <Stat label="Pendentes" value={st.pendentes} color={BN.lilas} onClick={() => pick("todas")} className={cn(filter === "todas" && "ring-2 ring-[#f4f4f0]")} />
        <Stat label="Vencem hoje" value={st.hoje} color={BN.amarelo} fill={st.hoje > 0} onClick={() => pick("hoje")} className={cn(filter === "hoje" && "ring-2 ring-[#f4f4f0]")} />
        <Stat label="Atrasadas" value={st.atrasadas} color={BN.rosa} fill={st.atrasadas > 0} onClick={() => pick("atrasadas")} className={cn(filter === "atrasadas" && "ring-2 ring-[#f4f4f0]")} />
        <ProgressCard label="Hoje" pct={pct} caption={`${st.concluidasHoje} feita${st.concluidasHoje === 1 ? "" : "s"}`} inside={st.concluidasHoje ? `${st.concluidasHoje}/${doDia}` : undefined} />
        {personagem && <div className="col-span-2">{personagem}</div>}
      </div>
    </section>
  );
}

/** "SÁB · DEZ", como nos blocos da aba Tarefas */
const weekMonth = (ymd: string) => {
  const d = new Date(`${ymd}T12:00:00`);
  const w = d.toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", "").slice(0, 3);
  const m = d.toLocaleDateString("pt-BR", { month: "short" }).replace(".", "").slice(0, 3);
  return `${w} · ${m}`;
};

/* =============================== Meu Dia: prioridades em blocos =============================== */
function MeuDia({
  tasks,
  crm,
  shark,
  patch,
  complete,
  go,
  compact,
  quick,
  filter,
  setFilter,
}: {
  tasks: Task[];
  crm: CrmStore;
  shark: SharkStore;
  patch: (t: Task, p: Partial<Task>, msg?: string) => void;
  complete: (t: Task) => void;
  go: (g: GoTarget) => void;
  compact: boolean;
  quick: (id: QuickId) => void;
  filter: DayFilter;
  setFilter: (f: DayFilter) => void;
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  const keyOf = (t: Task) => (t.crmId ? `c${t.crmId}` : `t${t.id}`);
  const open = tasks.filter((t) => !t.done);
  const counts = Object.fromEntries(DAY_FILTERS.map((f) => [f.id, open.filter((t) => matchesDay(t, f.id)).length])) as Record<DayFilter, number>;
  const list = open.filter((t) => matchesDay(t, filter)).sort((a, b) => byPriority(a, b));
  const max = compact ? 4 : 6;
  const [all, setAll] = useState(false);
  const shown = all ? list : list.slice(0, max);
  const opened = shown.find((t) => keyOf(t) === openId);

  return (
    <section id="meu-dia" aria-label="Meu Dia" className="scroll-mt-24 space-y-3">
      <BentoTitle color={BN.rosa} action={<PillTabs label="Filtro de tarefas" value={filter} onChange={setFilter} options={DAY_FILTERS.map((f) => ({ value: f.id, label: f.label, count: counts[f.id] }))} />}>
        Prioridades
      </BentoTitle>
      {shown.length === 0 ? (
        <div className="grid min-h-[140px] place-items-center rounded-[28px] border-2 border-dashed border-[#262626] p-5 text-center">
          {open.length === 0 ? (
            <button className="bn-title text-[clamp(22px,3vw,32px)] text-[#8a8a85] hover:text-[#f4f4f0]" onClick={() => quick("tarefa")}>
              Tudo feito. + Nova tarefa
            </button>
          ) : (
            <p className="bn-title text-[clamp(22px,3vw,32px)] text-[#8a8a85]">Nada neste filtro.</p>
          )}
        </div>
      ) : (
        <div className="bn-prio-wrap"><ul className="bn-prio">
          {shown.map((t, i) => {
            const k = keyOf(t);
            const d = daysUntil(t.due);
            const late = d !== null && d < 0;
            const area = AREA[t.group];
            const bg = late ? BN.rosa : area.main;
            return (
              <li key={k} className={cn("flex min-h-[200px] flex-col rounded-[28px] p-4 text-[#000000] sm:p-5", i === 0 && !compact && "bn-first")} style={{ background: bg }}>
                <div className="flex items-start justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#000000] px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#ffffff]">
                    {late ? (
                      <>
                        <AlertTriangle className="h-3 w-3" /> Atrasada
                      </>
                    ) : (
                      t.fonte ?? area.label
                    )}
                  </span>
                  {t.due && (
                    <span className="text-right">
                      <span className="bn-title block text-[30px] leading-[0.85]">{Number(t.due.slice(8, 10))}</span>
                      <span className="block whitespace-nowrap text-[10px] font-extrabold uppercase tracking-[0.14em] opacity-70">{weekMonth(t.due)}</span>
                    </span>
                  )}
                </div>
                <p className={cn("bn-title mt-3 line-clamp-3 break-words", i === 0 && !compact ? "text-[clamp(28px,3.2vw,44px)]" : "text-[clamp(22px,2vw,28px)]")}>{t.text}</p>
                <p className="mt-auto pt-3 text-[13px] font-bold opacity-75">{t.due ? relDue(t.due) : "Sem prazo"}{t.prio === "alta" ? " · Alta" : ""}</p>
                <div className="mt-2 flex gap-1.5">
                  <button onClick={() => complete(t)} aria-label={`Concluir ${t.text}`} className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-full bg-[#000000] px-4 text-sm font-extrabold text-[#ffffff] sm:flex-none">
                    <Check className="h-4 w-4" /> Concluir
                  </button>
                  <button onClick={() => setOpenId(openId === k ? null : k)} aria-expanded={openId === k} aria-label={`Detalhes de ${t.text}`} className="inline-flex min-h-[40px] items-center gap-1 rounded-full bg-[#000000]/[0.12] px-4 text-sm font-bold">
                    <span className="max-sm:hidden">Detalhes</span> <ChevronDown className={cn("h-4 w-4 transition-transform", openId === k && "rotate-180")} />
                  </button>
                </div>
              </li>
            );
          })}
        </ul></div>
      )}
      {opened && (
        <div className="rounded-[24px] border border-[#262626] bg-[#121212] p-1">
          <p className="bn-title px-4 pt-3 text-xl">{opened.text}</p>
          <TaskDetail t={opened} crm={crm} shark={shark} patch={patch} complete={complete} go={go} />
        </div>
      )}
      {list.length > max && (
        <button onClick={() => setAll((a) => !a)} className="w-full rounded-full border border-[#262626] bg-[#121212] py-3 text-xs font-extrabold uppercase tracking-[0.1em] text-[#c9c9c4] hover:text-white">
          {all ? "Mostrar menos" : `Mostrar mais ${list.length - max}`}
        </button>
      )}
    </section>
  );
}


function TaskDetail({ t, crm, shark, patch, complete, go }: { t: Task; crm: CrmStore; shark: SharkStore; patch: (t: Task, p: Partial<Task>, msg?: string) => void; complete: (t: Task) => void; go: (g: GoTarget) => void }) {
  const target = taskTarget(t, crm, shark);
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
          <dd className="truncate font-semibold">{t.crmId ? "CRM Stefanini" : t.artId != null ? "Quadro do Shark" : "Tarefas"}</dd>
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
            Abrir no {t.crmId ? "Stefanini" : t.artId != null ? "Shark" : "Tarefas"} <ArrowUpRight className="h-3.5 w-3.5" />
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
  const limit = compact ? 4 : 6;
  const shown = [...late.slice(0, 2), ...upcoming].slice(0, limit);
  return (
    <section aria-label="Agenda" className="bn-card flex h-full flex-col p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="bn-title text-[26px]">
          Agenda<span aria-hidden className="ml-[0.06em] inline-block h-[0.22em] w-[0.22em] bg-[#f4f4f0]" />
        </h2>
        <PillTabs label="Período da agenda" value={String(range) as "0" | "7" | "14"} onChange={(v) => setRange(Number(v) as 0 | 7 | 14)} options={[{ value: "0", label: "Hoje" }, { value: "7", label: "7d" }, { value: "14", label: "14d" }]} />
      </div>
      {late.length > 0 && <p className="mt-3 text-[13px] font-extrabold text-[#ff4fa3]">{late.length} atrasado{late.length > 1 ? "s" : ""}</p>}
      {shown.length === 0 ? (
        <p className="bn-title mt-auto pt-6 text-[22px] text-[#5a5a56]">{range === 0 ? "Nada hoje." : `Livre nos próximos ${range} dias.`}</p>
      ) : (
        <ul className="mt-3 space-y-1.5">
          {shown.map((i) => (
            <AgendaRow key={i.id} i={i} go={go} />
          ))}
        </ul>
      )}
      {late.length + upcoming.length > shown.length && <p className="mt-2 text-xs font-semibold text-[#6f6f6a]">+ {late.length + upcoming.length - shown.length}</p>}
    </section>
  );
}
function AgendaRow({ i, go }: { i: ReturnType<typeof buildAgenda>[number]; go: (g: GoTarget) => void }) {
  const d = Number(i.date.slice(8, 10));
  return (
    <li>
      <button onClick={() => go(i.go)} className="flex w-full items-center gap-3 rounded-[18px] bg-[#1b1b1b] px-3 py-2 text-left hover:bg-[#222]">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[14px] text-[18px] font-black text-[#000000]" style={{ background: i.late ? BN.rosa : AREA[i.area].main }}>
          {d}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-bold">{i.title}</span>
          <span className="block truncate text-xs text-[#8a8a85]">
            {relDay(i.date)}
            {i.hora ? ` · ${i.hora}` : ""} · {AGENDA_KIND[i.kind]}
          </span>
        </span>
      </button>
    </li>
  );
}

/* =============================== Stefanini =============================== */
function Stefanini({ crm, go, compact }: { crm: CrmStore; go: (g: GoTarget) => void; compact: boolean }) {
  const s = stefaniniSummary(crm);
  const pct = s.goal ? Math.min(100, Math.round((s.sold / s.goal) * 100)) : null;
  const pend = s.lateActs.length + s.prazos.length;
  return (
    <section aria-label="Gestão comercial Stefanini" className="flex h-full min-h-[300px] flex-col rounded-[28px] p-4 text-[#000000] sm:p-5" style={{ background: BN.lilas }}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <span className="inline-flex items-center rounded-full bg-[#000000] px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#ffffff]">Stefanini</span>
        <button onClick={() => go({ t: "crm" })} className="inline-flex min-h-[36px] items-center gap-1 rounded-full bg-[#000000]/[0.12] px-3 text-xs font-extrabold">
          Abrir CRM <ArrowUpRight className="h-3.5 w-3.5" />
        </button>
      </div>
      <p className="bn-big mt-4" style={{ fontSize: "clamp(64px,7vw,104px)" }}>
        {s.openOpps}
      </p>
      <p className="bn-title mt-1 text-[22px]">oportunidade{s.openOpps === 1 ? "" : "s"} abertas</p>
      <div className="mt-3 flex flex-wrap gap-1.5 text-[12px] font-extrabold">
        <span className="rounded-full bg-[#000000]/[0.12] px-3 py-1.5">{s.clients} clientes</span>
        <span className="rounded-full bg-[#000000]/[0.12] px-3 py-1.5">{s.emAnalise} em análise</span>
        {s.propostas > 0 && <span className="rounded-full bg-[#000000]/[0.12] px-3 py-1.5">{s.propostas} em proposta</span>}
        {pend > 0 && <span className="rounded-full bg-[#000000] px-3 py-1.5 text-[#ffffff]">{pend} pendência{pend > 1 ? "s" : ""}</span>}
      </div>
      {!compact && s.nextActs[0] && (
        <button onClick={() => go(actTarget(s.nextActs[0]))} className="mt-3 truncate rounded-[16px] bg-[#000000]/[0.1] px-3 py-2 text-left text-[13px] font-bold">
          Próxima: {s.nextActs[0].titulo}
        </button>
      )}
      <div className="mt-auto pt-4">
        <div className="mb-1.5 flex items-baseline justify-between text-[12px] font-extrabold">
          <span>Meta {s.year}</span>
          {pct !== null ? <span>{pct}%</span> : <button onClick={() => go({ t: "crm" })} className="underline">Definir meta</button>}
        </div>
        <div className="h-4 overflow-hidden rounded-full bg-[#000000]/[0.15]" role="progressbar" aria-valuenow={pct ?? 0} aria-valuemin={0} aria-valuemax={100} aria-label={s.goal ? `${money(s.sold)} de ${money(s.goal)}` : "Sem meta"}>
          <div className="h-full rounded-full bg-[#000000]" style={{ width: `${pct ?? 0}%` }} />
        </div>
      </div>
    </section>
  );
}

/* =============================== Shark =============================== */
function Shark({ shark, go, compact }: { shark: SharkStore; go: (g: GoTarget) => void; compact: boolean }) {
  const cards = sharkCards(shark);
  const shown = cards.slice(0, compact ? 2 : 3);
  const open = cards.reduce((n, c) => n + c.open, 0);
  return (
    <section aria-label="Projetos Shark" className="flex h-full min-h-[300px] flex-col rounded-[28px] p-4 text-[#000000] sm:p-5" style={{ background: BN.verde }}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <span className="inline-flex items-center rounded-full bg-[#000000] px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#ffffff]">Shark</span>
        <button onClick={() => go({ t: "shark" })} className="inline-flex min-h-[36px] items-center gap-1 rounded-full bg-[#000000]/[0.12] px-3 text-xs font-extrabold">
          Abrir Shark <ArrowUpRight className="h-3.5 w-3.5" />
        </button>
      </div>
      <p className="bn-big mt-4" style={{ fontSize: "clamp(64px,7vw,104px)" }}>
        {open}
      </p>
      <p className="bn-title mt-1 text-[22px]">arte{open === 1 ? "" : "s"} em andamento</p>
      {cards.length === 0 ? (
        <p className="mt-auto pt-4 text-[13px] font-bold opacity-70">Nenhum projeto cadastrado.</p>
      ) : (
        <ul className="mt-auto space-y-1.5 pt-4">
          {shown.map((c) => (
            <li key={c.id}>
              <button onClick={() => go({ t: "shark", id: c.id })} className="flex w-full items-center gap-2.5 rounded-[16px] bg-[#000000]/[0.1] px-3 py-2 text-left hover:bg-[#000000]/[0.16]">
                <span className="min-w-0 flex-1 truncate text-[14px] font-extrabold">{c.name}</span>
                {c.status.tone === "late" && <span className="rounded-full bg-[#000000] px-2 py-0.5 text-[10px] font-extrabold uppercase text-[#ff4fa3]">{c.status.label}</span>}
                <span className="shrink-0 text-[13px] font-black">{c.pct !== null ? `${Math.round(c.pct * 100)}%` : `${c.open}`}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/* =============================== Indicadores =============================== */
function Indicadores({ tasks, compact }: { tasks: Task[]; compact: boolean }) {
  const p = productivity(tasks);
  const maxW = Math.max(1, ...p.weeks.map((w) => w.n));
  return (
    <section aria-label="Indicadores de produtividade" className="bn-card flex h-full min-h-[300px] flex-col p-4 sm:p-5">
      <span aria-hidden className="bn-glow" style={{ background: BN.amarelo, opacity: 0.25 }} />
      <h2 className="bn-title relative text-[26px]">
        Ritmo<span aria-hidden className="ml-[0.06em] inline-block h-[0.22em] w-[0.22em]" style={{ background: BN.amarelo }} />
      </h2>
      <div className="relative mt-4 flex flex-wrap items-end gap-x-6 gap-y-3">
        <div>
          <p className="bn-big" style={{ fontSize: "clamp(56px,6vw,88px)" }}>{p.doneMonth}</p>
          <p className="mt-1 text-[13px] font-bold text-[#c9c9c4]">feitas no mês</p>
        </div>
        <div>
          <p className="bn-big text-[#ff9ccf]" style={{ fontSize: "clamp(36px,3.6vw,52px)" }}>{p.rate === null ? "—" : `${p.rate}%`}</p>
          <p className="mt-1 text-[13px] font-bold text-[#c9c9c4]">conclusão</p>
        </div>
        {p.late > 0 && (
          <div>
            <p className="bn-big text-[#ff4fa3]" style={{ fontSize: "clamp(36px,3.6vw,52px)" }}>{p.late}</p>
            <p className="mt-1 text-[13px] font-bold text-[#c9c9c4]">atrasadas</p>
          </div>
        )}
      </div>
      {!compact && (
        <div className="relative mt-auto flex h-24 items-end gap-2 pt-4" role="img" aria-label={`Concluídas nas últimas 6 semanas: ${p.weeks.map((w) => `${w.label} ${w.n}`).join(", ")}`}>
          {p.weeks.map((w, i) => (
            <div key={w.label} className="flex flex-1 flex-col items-center gap-1">
              <span className="w-full rounded-[10px]" style={{ height: `${Math.max(6, (w.n / maxW) * 64)}px`, background: i === p.weeks.length - 1 ? GRADIENTE : "#262626" }} />
              <span className="text-[10px] font-bold text-[#6f6f6a]">{w.label}</span>
            </div>
          ))}
        </div>
      )}
      <ul className="relative mt-3 flex flex-wrap gap-1.5">
        {p.byArea.map((a) => (
          <li key={a.g} className="rounded-full px-3 py-1 text-[12px] font-extrabold text-[#000000]" style={{ background: AREA[a.g].main }}>
            {AREA[a.g].label} {a.n}
          </li>
        ))}
      </ul>
    </section>
  );
}
