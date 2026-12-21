/**
 * Home — centro de comando do Olimpo, em bento grid (mesmo visual da aba Tarefas).
 * Pouco texto: números grandes, blocos de cor por área e listas curtas.
 * Lola (robozinho + leitura do dia), contadores do dia, áreas, próximas tarefas, agenda,
 * comercial Stefanini, projetos Shark e produtividade. Não mostra dados financeiros (Cofrinho).
 * Tudo vem dos módulos; nada é fictício.
 */
import { useMemo, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import { ArrowDown, ArrowUp, ArrowUpRight, Bell, Check, ChevronDown, Eye, EyeOff, LayoutGrid, ListChecks, Plus, Rows3, Search, SlidersHorizontal, Undo2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { save, usePersisted } from "@/lib/storage";
import { BN, Bento, Big, GradBar, Label, Tag, Tile } from "@/components/bento";
import type { UserAccount } from "@/features/auth/AuthCard";
import { RobotStage, isChristmasSeason, type RobotMessage } from "@/features/lola/RobotStage";
import type { SharkStore } from "@/features/shark/Shark";
import type { CrmStore } from "@/features/stefanini2/crm/store";
import { money } from "@/features/stefanini2/crm/model";
import type { Task, TaskGroup } from "@/features/tarefas/TaskBlocks";
import { daysUntil, isLate, longDue, relDue, toYmd, addDays } from "@/features/tarefas/logic";
import {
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
const AREA: Record<TaskGroup, { label: string; main: string; light: string; tone: "lav" | "mint" | "yellow" }> = {
  stefanini: { label: "Stefanini", main: BN.lav, light: BN.lavLight, tone: "lav" },
  shark: { label: "Shark", main: BN.mint, light: BN.mintLight, tone: "mint" },
  pessoal: { label: "Pessoal", main: BN.yellow, light: BN.yellowLight, tone: "yellow" },
};
const PRIO_LABEL = { alta: "Alta", media: "Média", baixa: "Baixa" } as const;

/* ---------------- seções e personalização (mesma chave de antes) ---------------- */
type SectionId = "lola" | "dia" | "shark" | "stefanini" | "agenda" | "indicadores";
const SECTIONS: { id: SectionId; label: string }[] = [
  { id: "lola", label: "Lola e contadores do dia" },
  { id: "dia", label: "Áreas e próximas tarefas" },
  { id: "agenda", label: "Agenda" },
  { id: "stefanini", label: "Comercial Stefanini" },
  { id: "shark", label: "Projetos Shark" },
  { id: "indicadores", label: "Produtividade" },
];
interface Prefs {
  order: SectionId[];
  hidden: SectionId[];
  compact: boolean;
}
const DEFAULT_PREFS: Prefs = { order: SECTIONS.map((s) => s.id), hidden: [], compact: false };

export function Home({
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
  /* abre o menu Tarefas já na área escolhida */
  const goArea = (g: TaskGroup) => {
    save("tarefas:area", g);
    go({ t: "tarefas" });
  };

  const visible = prefs.order.filter((id) => !prefs.hidden.includes(id));
  const c = prefs.compact;
  const sectionNode: Record<SectionId, ReactNode> = {
    lola: <LolaTiles key="lola" lola={lola} messages={messages} tasks={tasks} complete={complete} go={go} compact={c} />,
    dia: <DiaTiles key="dia" tasks={tasks} crm={crm} patch={patch} complete={complete} go={go} goArea={goArea} quick={quick} compact={c} />,
    agenda: <AgendaTile key="agenda" items={agenda} go={go} compact={c} />,
    stefanini: <StefaniniTiles key="stefanini" crm={crm} go={go} compact={c} />,
    shark: <SharkTiles key="shark" shark={shark} go={go} compact={c} />,
    indicadores: <ProdTiles key="indicadores" tasks={tasks} compact={c} />,
  };

  return (
    <div data-testid="home" className="space-y-3 pb-6 md:space-y-3.5">
      {/* barra de comando: busca, ações rápidas, notificações (celular) e personalização */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={onSearch}
          className="flex h-12 min-w-0 flex-1 basis-full items-center gap-2.5 rounded-full border border-[#222] bg-[#121212] px-5 text-left text-sm font-semibold text-[#8a8a85] transition-colors hover:border-[#333] sm:max-w-md sm:basis-0"
        >
          <Search className="h-4 w-4 shrink-0" />
          <span className="flex-1 truncate">Buscar…</span>
          <kbd className="hidden shrink-0 whitespace-nowrap rounded-md border border-[#333] px-1.5 py-0.5 text-[10px] font-bold text-[#8a8a85] xl:inline">Ctrl K</kbd>
        </button>
        <QuickMenu quick={quick} />
        <button onClick={onNotifs} aria-label={`Notificações${unread ? ` (${unread} não lidas)` : ""}`} className="relative grid h-12 w-12 place-items-center rounded-full border border-[#222] bg-[#121212] text-[#c9c9c4] md:hidden">
          <Bell className="h-4 w-4" />
          {unread > 0 && <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-[#FF4FA3] px-1 text-[10px] font-black text-black">{unread > 9 ? "9+" : unread}</span>}
        </button>
        <button
          onClick={() => setCustom((v) => !v)}
          aria-expanded={custom}
          aria-label="Personalizar"
          className={cn("grid h-12 w-12 place-items-center rounded-full border transition-colors", custom ? "border-transparent bg-[#F4F4F0] text-black" : "border-[#222] bg-[#121212] text-[#c9c9c4] hover:text-white")}
        >
          <SlidersHorizontal className="h-4 w-4" />
        </button>
      </div>

      {custom && <Personalize prefs={prefs} setPrefs={setPrefs} onClose={() => setCustom(false)} />}

      <Bento className="auto-rows-[minmax(112px,auto)] lg:auto-rows-[minmax(120px,auto)]">
        {visible.map((id) => sectionNode[id])}
        {visible.length === 0 && (
          <Tile span="col-span-4 lg:col-span-12" className="items-center justify-center text-sm text-[#8a8a85]">
            <span>
              Tudo oculto.{" "}
              <button className="font-bold text-[#f4f4f0] underline" onClick={() => setPrefs(DEFAULT_PREFS)}>
                Mostrar tudo
              </button>
            </span>
          </Tile>
        )}
      </Bento>

      {toast && (
        <div role="status" className="fixed bottom-[calc(var(--safe-bottom,0px)+88px)] left-1/2 z-[70] flex -translate-x-1/2 items-center gap-3 rounded-full bg-[#F4F4F0] py-2 pl-5 pr-2 text-sm font-bold text-black md:bottom-8">
          <Check className="h-4 w-4" />
          <span className="max-w-[56vw] truncate">{toast.text}</span>
          {toast.undo && (
            <button
              onClick={() => {
                toast.undo!();
                setToast(null);
              }}
              className="inline-flex items-center gap-1 rounded-full bg-black px-3 py-1.5 text-xs font-bold text-white"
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
function Arrow({ className }: { className?: string }) {
  return <ArrowUpRight aria-hidden className={cn("h-5 w-5 shrink-0 opacity-60", className)} />;
}
function Empty({ children }: { children: ReactNode }) {
  return <p className="grid flex-1 place-items-center rounded-[18px] border-2 border-dashed border-[#222] px-4 py-6 text-center text-sm font-bold text-[#6f6f6a]">{children}</p>;
}

function QuickMenu({ quick }: { quick: (id: QuickId) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="menu" className="flex h-12 items-center gap-2 rounded-full bg-[#F4F4F0] px-6 text-[15px] font-extrabold text-black transition-colors hover:bg-white">
        <Plus className="h-4 w-4" /> Novo <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div role="menu" className="absolute left-0 top-[calc(100%+8px)] z-50 w-64 overflow-hidden rounded-[22px] border border-[#222] bg-[#121212] p-1.5 shadow-2xl sm:left-auto sm:right-0">
            {QUICK_ACTIONS.map((a) => (
              <button
                key={a.id}
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  quick(a.id);
                }}
                className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left hover:bg-[#1b1b1b]"
              >
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#D6F35B] text-black">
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
    <div className="rounded-[24px] border border-[#222] bg-[#121212] p-4 md:p-5">
      <div className="mb-3 flex items-center gap-2">
        <Label className="flex-1 opacity-100">Personalizar</Label>
        <div className="flex rounded-full border border-[#222] p-0.5">
          {([false, true] as const).map((v) => (
            <button key={String(v)} onClick={() => setPrefs({ ...prefs, compact: v })} className={cn("flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold", prefs.compact === v ? "bg-[#F4F4F0] text-black" : "text-[#8a8a85]")}>
              {v ? <Rows3 className="h-3.5 w-3.5" /> : <LayoutGrid className="h-3.5 w-3.5" />} {v ? "Compacta" : "Completa"}
            </button>
          ))}
        </div>
        <button onClick={onClose} aria-label="Fechar personalização" className="grid h-8 w-8 place-items-center rounded-full text-[#8a8a85] hover:bg-[#1b1b1b]">
          <X className="h-4 w-4" />
        </button>
      </div>
      <ul className="grid gap-1.5 sm:grid-cols-2">
        {prefs.order.map((id, i) => {
          const s = SECTIONS.find((x) => x.id === id)!;
          const hidden = prefs.hidden.includes(id);
          return (
            <li key={id} className="flex items-center gap-2 rounded-2xl bg-[#1b1b1b] px-3 py-2">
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

/* =============================== Lola + contadores do dia =============================== */
function LolaTiles({
  lola,
  messages,
  tasks,
  complete,
  go,
  compact,
}: {
  lola: ReturnType<typeof lolaBriefing>;
  messages: RobotMessage[];
  tasks: Task[];
  complete: (t: Task) => void;
  go: (g: GoTarget) => void;
  compact: boolean;
}) {
  const [plan, setPlan] = useState(false);
  const st = dayStats(tasks);
  const p = productivity(tasks);
  const open = tasks.filter((t) => !t.done);
  return (
    <>
      {/* robozinho (o único elemento da Home antiga que ficou) */}
      <Tile as="section" span={cn("col-span-4 lg:col-span-4", compact ? "row-span-1" : "row-span-2")} className="!p-0" label="Lola, assistente">
        <div id="lola" className="flex h-full scroll-mt-24 items-stretch">
          {!compact && (
            <div className="relative w-[40%] shrink-0 bg-[radial-gradient(circle_at_50%_78%,rgba(214,243,91,0.18),transparent_62%)]">
              <RobotStage variant="home" messages={messages} christmas={isChristmasSeason(new Date())} stageClassName="relative h-full min-h-[200px] w-full" />
            </div>
          )}
          <div className="flex min-w-0 flex-1 flex-col p-4 md:p-5">
            <Label dot={BN.lime}>Lola</Label>
            <p className="mt-3 line-clamp-4 pb-3 text-[20px] font-black leading-[1] tracking-[-0.04em] md:text-[22px]">{lola.headline}</p>
            <button onClick={() => setPlan((v) => !v)} aria-expanded={plan} className="mt-auto inline-flex min-h-[44px] max-w-full items-center justify-center gap-2 self-start whitespace-nowrap rounded-full bg-[#D6F35B] px-4 text-sm font-extrabold text-black">
              <ListChecks className="h-4 w-4 shrink-0" /> {plan ? "Fechar" : "Organizar dia"}
            </button>
          </div>
        </div>
      </Tile>

      {/* pendentes: o número maior da tela */}
      <Tile tone="lime" span={cn("col-span-2 lg:col-span-4", compact ? "row-span-1" : "row-span-2")} onClick={() => go({ t: "tarefas" })} label={`${st.pendentes} pendentes — abrir Tarefas`}>
        <div className="flex items-start justify-between">
          <Label>Pendentes</Label>
          <Arrow />
        </div>
        <Big size="xl" className="mt-auto">{st.pendentes}</Big>
        <span className="mt-2 text-sm font-bold text-black/70">{st.hoje ? `${st.hoje} para hoje` : "nada vence hoje"}</span>
      </Tile>

      <CountTile label="Hoje" value={st.hoje} glow={BN.lav} span="col-span-2 lg:col-span-2" />
      <Tile tone={st.atrasadas ? "pink" : "dark"} span="col-span-2 lg:col-span-2" glow={st.atrasadas ? undefined : "#5a5a55"} onClick={() => go({ t: "tarefas" })} label={`${st.atrasadas} atrasadas`}>
        <Label dot={st.atrasadas ? "#000" : "#5a5a55"}>Atrasadas</Label>
        <Big size="md" className="mt-auto">{st.atrasadas}</Big>
      </Tile>
      <CountTile label="Feitas hoje" value={st.concluidasHoje} glow={BN.mint} span="col-span-2 lg:col-span-2" />
      <Tile span="col-span-2 lg:col-span-2" glow={BN.lav}>
        <Label>Mês</Label>
        <span className="mt-auto flex items-start text-[44px] font-black leading-[0.85] tracking-[-0.06em] md:text-[56px]">
          {p.rate ?? 0}
          <sup className="mt-1 text-[0.42em]">%</sup>
        </span>
      </Tile>

      {plan && (
        <Tile span="col-span-4 lg:col-span-12" tone="dark2">
          <Label>Ordem sugerida para hoje</Label>
          {lola.focus.length === 0 ? (
            <p className="mt-3 text-sm font-bold text-[#8a8a85]">Nada pendente.</p>
          ) : (
            <ol className="mt-3 grid gap-2 md:grid-cols-3">
              {lola.focus.map((t, i) => (
                <li key={`${t.crmId ?? t.id}`} className="flex items-center gap-3 rounded-[18px] p-3 text-black" style={{ background: AREA[t.group].main }}>
                  <span className="text-[34px] font-black leading-none tracking-[-0.06em]">{i + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-extrabold">{t.text}</span>
                    <span className="block text-xs font-semibold text-black/65">{t.due ? relDue(t.due) : "sem prazo"}</span>
                  </span>
                  <button onClick={() => complete(t)} aria-label={`Concluir ${t.text}`} className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-black text-white">
                    <Check className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ol>
          )}
          {open.length > lola.focus.length && (
            <button onClick={() => go({ t: "tarefas" })} className="mt-3 self-start text-xs font-bold text-[#8a8a85] underline hover:text-white">
              + {open.length - lola.focus.length} em Tarefas
            </button>
          )}
        </Tile>
      )}
    </>
  );
}

function CountTile({ label, value, glow, span }: { label: string; value: number; glow: string; span: string }) {
  return (
    <Tile span={span} glow={value ? glow : "#3a3a38"}>
      <Label dot={glow}>{label}</Label>
      <Big size="md" className="mt-auto">{value}</Big>
    </Tile>
  );
}

/* =============================== Áreas + próximas tarefas =============================== */
function DiaTiles({
  tasks,
  crm,
  patch,
  complete,
  go,
  goArea,
  quick,
  compact,
}: {
  tasks: Task[];
  crm: CrmStore;
  patch: (t: Task, p: Partial<Task>, msg?: string) => void;
  complete: (t: Task) => void;
  go: (g: GoTarget) => void;
  goArea: (g: TaskGroup) => void;
  quick: (id: QuickId) => void;
  compact: boolean;
}) {
  const [filter, setFilter] = usePersisted<DayFilter>("home:filtro", "todas");
  const [openId, setOpenId] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const keyOf = (t: Task) => (t.crmId ? `c${t.crmId}` : `t${t.id}`);
  const open = tasks.filter((t) => !t.done);
  const counts = Object.fromEntries(DAY_FILTERS.map((f) => [f.id, open.filter((t) => matchesDay(t, f.id)).length])) as Record<DayFilter, number>;
  const list = open.filter((t) => matchesDay(t, filter)).sort((a, b) => byPriority(a, b));
  const max = compact ? 4 : 6;
  const shown = all ? list : list.slice(0, max);
  const now = new Date();

  return (
    <>
      {(["stefanini", "shark", "pessoal"] as TaskGroup[]).map((g, gi) => {
        const a = AREA[g];
        const mine = open.filter((t) => t.group === g);
        const late = mine.filter((t) => isLate(t, now)).length;
        return (
          <Tile key={g} tone={a.tone} span={cn(gi === 2 ? "col-span-4" : "col-span-2", "lg:col-span-4")} onClick={() => goArea(g)} label={`${a.label}: ${mine.length} abertas${late ? `, ${late} atrasadas` : ""}`}>
            <div className="flex items-center gap-3">
              <span aria-hidden className="h-7 w-2.5 shrink-0 rounded-full bg-black" />
              <span className="min-w-0 flex-1 truncate text-[22px] font-black tracking-[-0.04em]">{a.label}</span>
              <Arrow />
            </div>
            <div className="mt-auto flex items-end justify-between gap-2 pt-3">
              <Big size="md">{mine.length}</Big>
              {late > 0 && <Tag className="mb-1" style={{ background: "#000", color: BN.pink }}>{late} atrasada{late > 1 ? "s" : ""}</Tag>}
            </div>
          </Tile>
        );
      })}

      <Tile as="section" span="col-span-4 lg:col-span-8 row-span-3" label="Meu Dia" className="scroll-mt-24">
        <div id="meu-dia" className="flex flex-wrap items-center gap-2">
          <Label className="mr-auto">Próximas</Label>
          <div role="tablist" aria-label="Filtro de tarefas" className="flex max-w-full gap-1 overflow-x-auto rounded-full border border-[#222] bg-[#0d0d0d] p-1 [scrollbar-width:none]">
            {DAY_FILTERS.map((f) => (
              <button key={f.id} role="tab" aria-selected={filter === f.id} onClick={() => setFilter(f.id)} className={cn("shrink-0 rounded-full px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.1em]", filter === f.id ? "bg-[#F4F4F0] text-black" : "text-[#8a8a85] hover:text-white")}>
                {f.label} <span className={filter === f.id ? "text-black/50" : "text-[#5a5a56]"}>{counts[f.id]}</span>
              </button>
            ))}
          </div>
        </div>

        <ul className="mt-3 flex flex-1 flex-col gap-2">
          {shown.length === 0 && (
            <li className="flex flex-1">
              <Empty>
                {open.length === 0 ? (
                  <>
                    Tudo feito 🎉{" "}
                    <button className="text-[#f4f4f0] underline" onClick={() => quick("tarefa")}>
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
            const late = d !== null && d < 0;
            return (
              <li key={k}>
                <div className={cn("flex items-center gap-3 rounded-[18px] border border-[#222] bg-[#161616] p-2 pl-3", isOpen && "border-[#333]")}>
                  <span aria-hidden className="h-8 w-1.5 shrink-0 rounded-full" style={{ background: late ? BN.pink : area.main }} />
                  <button onClick={() => setOpenId(isOpen ? null : k)} aria-expanded={isOpen} className="min-w-0 flex-1 text-left">
                    <span className="block truncate text-[15px] font-extrabold tracking-[-0.01em]">{t.text}</span>
                    <span className="block truncate text-xs font-semibold" style={{ color: area.light }}>
                      {t.fonte ?? area.label}
                      {t.prio === "alta" ? " · alta" : ""}
                    </span>
                  </button>
                  <span className={cn("shrink-0 rounded-full px-2.5 py-1 text-[11px] font-extrabold", d === null ? "text-[#6f6f6a]" : late ? "bg-black text-[#FF4FA3] ring-1 ring-[#FF4FA3]/40" : d === 0 ? "bg-[#D6F35B] text-black" : "text-[#c9c9c4]")}>{t.due ? relDue(t.due) : "Sem prazo"}</span>
                  <button onClick={() => complete(t)} aria-label={`Concluir ${t.text}`} title="Concluir" className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#F4F4F0] text-black transition-colors hover:bg-white">
                    <Check className="h-4 w-4" />
                  </button>
                </div>
                {isOpen && <TaskDetail t={t} crm={crm} patch={patch} complete={complete} go={go} />}
              </li>
            );
          })}
        </ul>
        {list.length > max && (
          <button onClick={() => setAll((v) => !v)} className="mt-2 w-full rounded-full border border-[#222] py-2 text-xs font-bold text-[#c9c9c4] hover:text-white">
            {all ? "Mostrar menos" : `+ ${list.length - max}`}
          </button>
        )}
      </Tile>
    </>
  );
}

function TaskDetail({ t, crm, patch, complete, go }: { t: Task; crm: CrmStore; patch: (t: Task, p: Partial<Task>, msg?: string) => void; complete: (t: Task) => void; go: (g: GoTarget) => void }) {
  const target = taskTarget(t, crm);
  const area = AREA[t.group];
  const today = new Date();
  return (
    <div className="mx-1 mb-1 mt-1.5 rounded-[18px] border border-[#222] bg-[#0d0d0d] p-4">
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
            className="mt-1 block h-9 rounded-full border border-[#222] bg-[#121212] px-3 text-sm font-semibold text-[#f4f4f0]"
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
            className="mt-1 block h-9 rounded-full border border-[#222] bg-[#121212] px-3 text-sm font-semibold text-[#f4f4f0] [color-scheme:dark]"
          />
        </label>
        <button onClick={() => patch(t, { due: toYmd(addDays(today, 1)) }, "Prazo: amanhã")} className="h-9 rounded-full border border-[#222] px-3 text-xs font-bold text-[#c9c9c4] hover:text-white">
          Amanhã
        </button>
        <div className="flex flex-1 justify-end gap-2">
          <button onClick={() => go(target)} className="inline-flex h-9 items-center gap-1 rounded-full border border-[#222] px-3 text-xs font-bold text-[#c9c9c4] hover:text-white">
            Abrir no {t.crmId ? "Stefanini" : "Tarefas"} <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
          <button onClick={() => complete(t)} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#F4F4F0] px-4 text-xs font-extrabold text-black">
            <Check className="h-3.5 w-3.5" /> Concluir
          </button>
        </div>
      </div>
    </div>
  );
}

/* =============================== Agenda =============================== */
function AgendaTile({ items, go, compact }: { items: ReturnType<typeof buildAgenda>; go: (g: GoTarget) => void; compact: boolean }) {
  const [range, setRange] = usePersisted<0 | 7 | 14>("home:agenda", 7);
  const late = items.filter((i) => i.late);
  const upcoming = items.filter((i) => !i.late && (daysUntil(i.date) ?? 99) <= range);
  const limit = compact ? 4 : 7;
  const list = [...late.slice(0, 3), ...upcoming].slice(0, limit);
  return (
    <Tile as="section" span="col-span-4 lg:col-span-4 row-span-3" label="Agenda">
      <div className="flex items-center gap-2">
        <Label className="mr-auto">Agenda</Label>
        <div role="tablist" aria-label="Período da agenda" className="flex shrink-0 gap-0.5 rounded-full border border-[#222] bg-[#0d0d0d] p-0.5">
          {([0, 7, 14] as const).map((r) => (
            <button key={r} role="tab" aria-selected={range === r} onClick={() => setRange(r)} className={cn("rounded-full px-2.5 py-1 text-[11px] font-extrabold", range === r ? "bg-[#F4F4F0] text-black" : "text-[#8a8a85]")}>
              {r === 0 ? "Hoje" : `${r}d`}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-3 flex items-end gap-3">
        <Big size="md">{upcoming.length}</Big>
        <span className="pb-1 text-sm font-bold text-[#8a8a85]">{range === 0 ? "hoje" : `em ${range} dias`}</span>
        {late.length > 0 && <Tag className="mb-1 ml-auto" style={{ background: BN.pink, color: "#000" }}>{late.length} atrasado{late.length > 1 ? "s" : ""}</Tag>}
      </div>
      {list.length === 0 ? (
        <div className="mt-3 flex flex-1">
          <Empty>Agenda livre.</Empty>
        </div>
      ) : (
        <ul className="mt-3 space-y-1">
          {list.map((i) => (
            <li key={i.id}>
              <button onClick={() => go(i.go)} className="flex w-full items-center gap-3 rounded-[14px] px-2 py-1.5 text-left hover:bg-[#1b1b1b]">
                <span aria-hidden className="h-8 w-1.5 shrink-0 rounded-full" style={{ background: i.late ? BN.pink : AREA[i.area].main }} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold">{i.title}</span>
                  <span className={cn("block truncate text-[11px] font-extrabold uppercase tracking-[0.1em]", i.late ? "text-[#FF4FA3]" : "text-[#6f6f6a]")}>
                    {i.late ? fmtShort(i.date) : relDay(i.date)}
                    {i.hora ? ` · ${i.hora}` : ""}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Tile>
  );
}

/* =============================== Stefanini =============================== */
function StefaniniTiles({ crm, go, compact }: { crm: CrmStore; go: (g: GoTarget) => void; compact: boolean }) {
  const s = stefaniniSummary(crm);
  const pct = s.goal ? Math.min(100, Math.round((s.sold / s.goal) * 100)) : null;
  const next = s.nextActs[0];
  return (
    <>
      <Tile tone="lav" span="col-span-2 lg:col-span-3" onClick={() => go({ t: "crm" })} label={`${s.openOpps} oportunidades — abrir Stefanini`}>
        <div className="flex items-start justify-between">
          <Label>Oportunidades</Label>
          <Arrow />
        </div>
        <Big size="md" className="mt-auto">{s.openOpps}</Big>
        <span className="mt-1 truncate text-xs font-bold text-black/65">{s.pipeline ? money(s.pipeline) : "Stefanini"}</span>
      </Tile>
      <Tile span="col-span-2 lg:col-span-2" glow={BN.lav}>
        <Label dot={BN.lav}>Clientes</Label>
        <Big size="md" className="mt-auto">{s.clients}</Big>
      </Tile>
      <Tile span="col-span-2 lg:col-span-4">
        <div className="flex items-start justify-between gap-2">
          <Label>Meta {s.year}</Label>
          {pct !== null && <span className="text-[28px] font-black leading-none tracking-[-0.05em]">{pct}%</span>}
        </div>
        <div className="mt-auto pt-4">
          {pct !== null ? (
            <GradBar pct={pct} label={money(s.sold)} />
          ) : (
            <button onClick={() => go({ t: "crm" })} className="text-sm font-bold text-[#8a8a85] underline">
              Definir meta
            </button>
          )}
        </div>
      </Tile>
      {!compact && (
        <Tile span="col-span-2 lg:col-span-3" onClick={next ? () => go(actTarget(next)) : () => go({ t: "crm" })} label={next ? `Próxima ação: ${next.titulo}` : "Abrir Stefanini"}>
          <div className="flex items-start justify-between">
            <Label dot={s.lateActs.length ? BN.pink : BN.lav}>Próxima ação</Label>
            {s.lateActs.length > 0 && <Tag style={{ background: "#000", color: BN.pink, border: `1px solid ${BN.pink}55` }}>{s.lateActs.length} atrasada{s.lateActs.length > 1 ? "s" : ""}</Tag>}
          </div>
          {next ? (
            <>
              <p className="mt-auto line-clamp-2 text-[18px] font-black leading-tight tracking-[-0.03em]">{next.titulo}</p>
              <span className="mt-1 text-xs font-bold text-[#8a8a85]">{next.vencimento ? relDay(next.vencimento) : "sem data"}</span>
            </>
          ) : (
            <p className="mt-auto text-sm font-bold text-[#6f6f6a]">Nada aberto.</p>
          )}
        </Tile>
      )}
    </>
  );
}

/* =============================== Shark =============================== */
function SharkTiles({ shark, go, compact }: { shark: SharkStore; go: (g: GoTarget) => void; compact: boolean }) {
  const cards = sharkCards(shark);
  const artsOpen = cards.reduce((a, c) => a + c.open, 0);
  const late = cards.reduce((a, c) => a + c.lateCount, 0);
  const shown = cards.slice(0, compact ? 2 : 3);
  return (
    <>
      <Tile tone="mint" span="col-span-2 lg:col-span-3" onClick={() => go({ t: "shark" })} label={`${artsOpen} artes em andamento — abrir Shark`}>
        <div className="flex items-start justify-between">
          <Label>Artes abertas</Label>
          <Arrow />
        </div>
        <Big size="md" className="mt-auto">{artsOpen}</Big>
        <span className="mt-1 text-xs font-bold text-black/65">{cards.length} projeto{cards.length === 1 ? "" : "s"}</span>
      </Tile>
      <Tile tone={late ? "pink" : "dark"} span="col-span-2 lg:col-span-2" glow={late ? undefined : BN.mint}>
        <Label dot={late ? "#000" : BN.mint}>Atrasadas</Label>
        <Big size="md" className="mt-auto">{late}</Big>
      </Tile>
      <Tile as="section" span="col-span-4 lg:col-span-7" label="Shark por cliente">
        <Label>Projetos Shark</Label>
        {cards.length === 0 ? (
          <div className="mt-3 flex flex-1">
            <Empty>Nenhum projeto.</Empty>
          </div>
        ) : (
          <ul className="mt-3 grid grid-cols-3 gap-2">
            {shown.map((c) => (
              <li key={c.id}>
                <button onClick={() => go({ t: "shark", id: c.id })} className="flex h-full w-full flex-col rounded-[18px] border border-[#222] bg-[#161616] p-3 text-left transition-colors hover:border-[#333]">
                  <span className="flex items-center gap-2">
                    <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: c.color }} />
                    <span className="min-w-0 flex-1 truncate text-sm font-extrabold">{c.name}</span>
                  </span>
                  <span className="mt-2 flex flex-wrap items-end justify-between gap-x-2 gap-y-1">
                    <span className="text-[30px] font-black leading-none tracking-[-0.05em]">{c.open}</span>
                    {c.lateCount > 0 ? (
                      <Tag style={{ background: "#000", color: BN.pink }}>{c.lateCount} atras.</Tag>
                    ) : (
                      <span className="truncate pb-0.5 text-[11px] font-bold text-[#6f6f6a]">{c.next ? relDay(c.next.date) : "sem prazo"}</span>
                    )}
                  </span>
                  {c.pct !== null && (
                    <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-[#262626]">
                      <span className="block h-full rounded-full" style={{ width: `${Math.round(c.pct * 100)}%`, background: BN.mint }} />
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}
      </Tile>
    </>
  );
}

/* =============================== Produtividade =============================== */
function ProdTiles({ tasks, compact }: { tasks: Task[]; compact: boolean }) {
  const p = productivity(tasks);
  const maxW = Math.max(1, ...p.weeks.map((w) => w.n));
  return (
    <>
      <Tile span="col-span-2 lg:col-span-3" glow={BN.mint}>
        <Label dot={BN.mint}>Feitas no mês</Label>
        <Big size="md" className="mt-auto">{p.doneMonth}</Big>
      </Tile>
      <Tile tone="lavLight" span="col-span-2 lg:col-span-3">
        <Label>Por área</Label>
        <ul className="mt-auto space-y-1.5 pt-3">
          {p.byArea.map((a) => (
            <li key={a.g} className="flex items-center gap-2 text-sm font-extrabold">
              <i aria-hidden className="h-2.5 w-2.5 rounded-full bg-black" style={{ outline: `2px solid ${AREA[a.g].main}` }} />
              <span className="flex-1">{AREA[a.g].label}</span>
              <span className="tabular-nums">{a.n}</span>
            </li>
          ))}
        </ul>
      </Tile>
      {!compact && (
        <Tile span="col-span-4 lg:col-span-6">
          <Label>Concluídas por semana</Label>
          <div className="mt-auto flex h-24 items-end gap-2 pt-3" role="img" aria-label={`Concluídas nas últimas 6 semanas: ${p.weeks.map((w) => `${w.label} ${w.n}`).join(", ")}`}>
            {p.weeks.map((w, i) => (
              <div key={w.label} className="flex flex-1 flex-col items-center gap-1">
                <span className="text-[11px] font-extrabold text-[#c9c9c4]">{w.n || ""}</span>
                <span className="w-full rounded-[10px]" style={{ height: `${Math.max(6, (w.n / maxW) * 64)}px`, background: i === p.weeks.length - 1 ? "linear-gradient(180deg,#F356AE,#B07FEB 45%,#AB9EFF)" : "#262626" }} />
                <span className="text-[10px] font-bold text-[#6f6f6a]">{w.label}</span>
              </div>
            ))}
          </div>
        </Tile>
      )}
    </>
  );
}
