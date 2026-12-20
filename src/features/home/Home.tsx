/** Home: a Lola (robô 3D) com mensagens sobre os menus + o painel geral. */
import { useCallback, useMemo, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import { AlertCircle, ArrowUpRight, CalendarClock, CalendarPlus, Check, ChevronDown, Clock3, Plus, Search, Sparkles, TrendingDown, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";
import type { MenuId } from "@/app/menus";
import type { UserAccount } from "@/features/auth/AuthCard";
import { RobotStage, isChristmasSeason, type RobotMessage } from "@/features/lola/RobotStage";
import type { CofrinhoStore } from "@/features/cofrinho/store";
import { brl, monthKey, monthName } from "@/features/cofrinho/data";
import { daysUntil as sharkDays, type SharkStore } from "@/features/shark/Shark";
import { brlShort, type StefaniniStore } from "@/features/stefanini/data";
import { TASK_GROUPS, type Task, type TaskGroup } from "@/features/tarefas/TaskBlocks";
import { addDays, daysUntil, isLate, relDue, sortByUrgency, toYmd, parseYmd } from "@/features/tarefas/logic";
import { HomePainel, buildAgenda, cofrinhoMonth } from "./HomePainel";

/* cores das áreas, iguais às da aba Tarefas */
const AREA_COR: Record<TaskGroup, { main: string; light: string }> = {
  stefanini: { main: "#9b8cff", light: "#c6bdff" },
  shark: { main: "#4be38d", light: "#a6f4c6" },
  pessoal: { main: "#ffd84d", light: "#ffe99a" },
};
const LAVANDA = "#9b8cff";
const LARANJA = "#ff6a2b";
const card = "rounded-[24px] border border-[#262626] bg-[#121212] p-[22px]";

/* ======================= 1. Home ======================= */
function useRobotMessages(user: UserAccount, tasks: Task[], shark: SharkStore, stef: StefaniniStore, cof: CofrinhoStore): RobotMessage[] {
  return useMemo(() => {
    const now = new Date();
    const hour = now.getHours();
    const greeting = hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite";
    const first = user.name.split(" ")[0];

    const pending = tasks.filter((t) => !t.done);
    const taskMsg =
      pending.length === 0
        ? "Todas as suas tarefas estão concluídas. Missão cumprida!"
        : `Você tem ${pending.length} ${pending.length === 1 ? "tarefa pendente" : "tarefas pendentes"}. A próxima (${TASK_GROUPS[pending[0].group].label}) é: “${pending[0].text}”.`;

    /* Cofrinho */
    const fin = cofrinhoMonth(cof);
    const cofMsg = fin.late.length
      ? `Atenção: ${fin.late.length} conta(s) atrasada(s) no Cofrinho, somando ${brl.format(fin.late.reduce((t, b) => t + b.amount, 0))}.`
      : fin.soon.length
        ? `No Cofrinho, ${fin.soon.length} conta(s) vence(m) nos próximos 3 dias: ${fin.soon.map((b) => b.name).slice(0, 2).join(", ")}.`
        : `No Cofrinho está tudo em dia. Saldo do mês: ${brl.format(fin.balance)}.`;
    const agenda = buildAgenda(cof, shark, stef, 7);
    const agendaMsg = agenda.length ? `Nos próximos 7 dias você tem ${agenda.length} item(ns) na agenda. O primeiro: ${agenda[0].title}.` : "Sua agenda dos próximos 7 dias está livre.";
    const today = now.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });

    /* Shark: a Lola dá uma cambalhota e fica roxa */
    const sharkOpen = shark.arts.filter((a) => a.status !== "entregue");
    const inReview = sharkOpen.filter((a) => a.status === "revisao");
    const sharkMonth = shark.arts.filter((a) => a.status === "entregue" && a.doneAt?.slice(0, 7) === now.toISOString().slice(0, 7)).length;
    const nextDelivery = sharkOpen.filter((a) => a.deadline).sort((a, b) => (a.deadline! < b.deadline! ? -1 : 1))[0];
    const sharkClient = (id: number) => shark.clients.find((c) => c.id === id)?.name ?? "";
    const sharkMsg = sharkOpen.length
      ? `No Shark você tem ${sharkOpen.length} ${sharkOpen.length === 1 ? "arte em andamento" : "artes em andamento"}${inReview.length ? `, ${inReview.length} em revisão` : ""}.${
          nextDelivery
            ? ` A próxima é a Arte ${nextDelivery.no} de ${sharkClient(nextDelivery.clientId)}, ${
                sharkDays(nextDelivery.deadline!) < 0 ? "que está atrasada!" : sharkDays(nextDelivery.deadline!) === 0 ? "para hoje!" : `em ${sharkDays(nextDelivery.deadline!)} dia(s).`
              }`
            : ""
        }`
      : sharkMonth
        ? `No Shark você já entregou ${sharkMonth} arte(s) este mês. Quadro limpo!`
        : "No Shark o quadro está vazio. Bora criar a próxima arte?";

    /* Stefanini: a Lola fica azul */
    const goal = stef.plan.goal;
    const stefMsg = goal
      ? `Na Stefanini você já vendeu ${brlShort(stef.sold)}, ${Math.round((stef.sold / goal) * 100)}% da meta de ${brlShort(goal)}. Faltam ${brlShort(Math.max(0, goal - stef.sold))}.`
      : `Na Stefanini você acompanha ${stef.clients.length} cliente(s). Que tal definir a meta do ano?`;

    const xmasDays = Math.round((new Date(now.getFullYear(), 11, 25).getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / 86_400_000);
    const xmasMsg = isChristmasSeason(now)
      ? xmasDays > 0
        ? `Ho ho ho! Faltam ${xmasDays} dia(s) para o Natal. 🎄`
        : xmasDays === 0
          ? "Feliz Natal! 🎅 Hoje é dia de descansar."
          : "Ainda estou no clima de Natal. Até amanhã com o gorro! 🎄"
      : null;

    const list: RobotMessage[] = [
      { text: `${greeting}, ${first}! Eu sou a Lola, sua assistente pessoal.` },
      { text: cofMsg },
      { text: sharkMsg, theme: "shark" },
      { text: stefMsg, theme: "stefanini" },
      ...(xmasMsg ? [{ text: xmasMsg }] : []),
      { text: taskMsg },
    ];
    const rest: RobotMessage[] = [agendaMsg, `Hoje é ${today}.`].map((t) => ({ text: t }));
    return [...list, ...rest];
  }, [user, tasks, shark.arts, shark.clients, shark.payments, cof, stef.plan.goal, stef.sold, stef.clients.length, stef.opps, stef.events]);
}


/* ======================= peças do layout ======================= */
/** últimos 6 meses (chave AAAA-MM), do mais antigo ao atual */
function lastMonths(n = 6) {
  const d = new Date();
  return Array.from({ length: n }, (_, i) => monthKey(toYmd(new Date(d.getFullYear(), d.getMonth() - (n - 1 - i), 1))));
}

function Trend({ now, before, label = "desde o mês passado" }: { now: number; before: number; label?: string }) {
  if (!before) return <p className="mt-1 text-[13px] font-semibold text-[#8a8a85]">sem comparação com o mês passado</p>;
  const pct = ((now - before) / Math.abs(before)) * 100;
  const up = pct >= 0;
  return (
    <p className="mt-1 flex items-center gap-1 text-[13px] font-semibold text-[#8a8a85]">
      {up ? <TrendingUp className="h-3.5 w-3.5 text-[#4be38d]" /> : <TrendingDown className="h-3.5 w-3.5 text-[#ff4fa3]" />}
      <span className={cn("font-bold", up ? "text-[#4be38d]" : "text-[#ff4fa3]")}>{Math.abs(pct).toFixed(1).replace(".", ",")}%</span> {label}
    </p>
  );
}

function CardHead({ title, icon, tone = "roxo", onClick }: { title: string; icon: ReactNode; tone?: "roxo" | "laranja"; onClick?: () => void }) {
  return (
    <div className="flex items-start justify-between gap-2">
      <p className="flex items-center gap-2 text-sm font-semibold text-[#c9c9c4]">
        <i className="inline-block h-2 w-2 rounded-full" style={{ background: tone === "laranja" ? LARANJA : LAVANDA }} />
        {title}
      </p>
      <button
        onClick={onClick}
        tabIndex={onClick ? 0 : -1}
        aria-label={onClick ? `Abrir ${title}` : undefined}
        aria-hidden={onClick ? undefined : true}
        className={cn(
          "grid h-8 w-8 shrink-0 place-items-center rounded-full border [&_svg]:h-4 [&_svg]:w-4",
          "border-[#262626] bg-[#1b1b1b] text-[#c9c9c4]",
          onClick && "transition-colors hover:bg-[#242424] hover:text-white"
        )}
      >
        {icon}
      </button>
    </div>
  );
}

/** barras dos meses (a do mês atual em destaque) */
function Bars({ values, labels }: { values: number[]; labels: string[] }) {
  const max = Math.max(1, ...values.map((v) => Math.abs(v)));
  return (
    <div className="mt-auto flex h-[92px] items-end gap-2 pt-3">
      {values.map((v, i) => {
        const last = i === values.length - 1;
        return (
          <div key={labels[i]} className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
            <div
              className="w-full rounded-[8px]"
              style={{ height: `${Math.max(6, (Math.abs(v) / max) * 70)}px`, background: last ? LAVANDA : "#262626" }}
              title={`${labels[i]}: ${brl.format(v)}`}
            />
            <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#8a8a85]">{labels[i]}</span>
          </div>
        );
      })}
    </div>
  );
}

/** linha com pontos e área em degradê */
function Line({ values }: { values: number[] }) {
  const W = 240;
  const H = 84;
  const max = Math.max(1, ...values);
  const pts = values.map((v, i) => [values.length === 1 ? W / 2 : (i / (values.length - 1)) * (W - 12) + 6, H - 8 - (v / max) * (H - 22)] as const);
  const line = pts.map(([x, y]) => `${x},${y}`).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mt-auto h-[92px] w-full" preserveAspectRatio="none" aria-hidden>
      <defs>
        <linearGradient id="home-line" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#4be38d" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#4be38d" stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={`${pts[0][0]},${H} ${line} ${pts[pts.length - 1][0]},${H}`} fill="url(#home-line)" />
      <polyline points={line} fill="none" stroke="#4be38d" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      {pts.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={i === pts.length - 1 ? 4 : 2.8} fill={i === pts.length - 1 ? "#f4f4f0" : "#4be38d"} stroke="#121212" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
      ))}
    </svg>
  );
}

type Aba = "todas" | "hoje" | "atrasadas";
type Prazo = "todos" | "semana" | "sem";

function dueLabel(t: Task) {
  const n = daysUntil(t.due);
  if (n === null) return "Sem prazo";
  if (n < 0) return n === -1 ? "Atrasada desde ontem" : `Atrasada há ${-n} dias`;
  if (n === 0) return "Vence hoje";
  if (n === 1) return "Amanhã";
  return `Em ${n} dias`;
}
const PRIO: Record<"alta" | "media" | "baixa", string> = { alta: "Alta", media: "Média", baixa: "Baixa" };

/* ======================= 1. Home ======================= */
export function Home({
  user,
  tasks,
  setTasks,
  onNavigate,
  shark,
  stefanini,
  cofrinho,
}: {
  cofrinho: CofrinhoStore;
  shark: SharkStore;
  stefanini: StefaniniStore;
  user: UserAccount;
  tasks: Task[];
  setTasks: Dispatch<SetStateAction<Task[]>>;
  onNavigate: (id: MenuId) => void;
}) {
  const messages = useRobotMessages(user, tasks, shark, stefanini, cofrinho);
  const [fala, setFala] = useState("");
  const onMessage = useCallback((t: string) => setFala(t), []);

  /* ---------- números ---------- */
  const fin = cofrinhoMonth(cofrinho);
  const months = lastMonths(6);
  const monthLabels = months.map((m) => monthName(m, "short").replace(".", "").slice(0, 3));
  const balanceOf = (m: string) =>
    cofrinho.incomes.filter((x) => monthKey(x.date) === m).reduce((t, x) => t + x.amount, 0) - cofrinho.bills.filter((b) => monthKey(b.due) === m).reduce((t, b) => t + b.amount, 0);
  const balances = months.map(balanceOf);
  const sharkByMonth = months.map((m) => shark.payments.filter((p) => p.date.slice(0, 7) === m).reduce((t, p) => t + p.amount, 0));
  const sharkOpen = shark.arts.filter((a) => a.status !== "entregue").length;
  const goal = stefanini.plan.goal;
  const pct = goal ? stefanini.sold / goal : 0;
  const next = buildAgenda(cofrinho, shark, stefanini, 60)[0];

  /* ---------- filtros e lista ---------- */
  const [area, setArea] = useState<TaskGroup | "todas">("todas");
  const [prazo, setPrazo] = useState<Prazo>("todos");
  const [busca, setBusca] = useState("");
  const [aba, setAba] = useState<Aba>("todas");
  const [sel, setSel] = useState<number | null>(null);

  const pending = useMemo(() => sortByUrgency(tasks.filter((t) => !t.done)), [tasks]);
  const doneCount = tasks.length - pending.length;
  const lateCount = pending.filter((t) => isLate(t)).length;
  const todayCount = pending.filter((t) => daysUntil(t.due) === 0).length;
  const filtered = pending.filter((t) => {
    const n = daysUntil(t.due);
    if (area !== "todas" && t.group !== area) return false;
    if (prazo === "semana" && (n === null || n > 7)) return false;
    if (prazo === "sem" && n !== null) return false;
    if (busca.trim() && !t.text.toLowerCase().includes(busca.trim().toLowerCase())) return false;
    if (aba === "hoje" && n !== 0) return false;
    if (aba === "atrasadas" && !(n !== null && n < 0)) return false;
    return true;
  });
  const activeFilters = (area !== "todas" ? 1 : 0) + (prazo !== "todos" ? 1 : 0) + (busca.trim() ? 1 : 0);
  const selected = filtered.find((t) => t.id === sel) ?? filtered[0];

  const update = (id: number, patch: Partial<Task>) => setTasks((list) => list.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  const adiar = (t: Task) => update(t.id, { due: toYmd(addDays(parseYmd(t.due) ?? new Date(), 1)) });

  const selectCls = "h-[46px] w-full appearance-none rounded-full border border-[#262626] bg-[#121212] pl-[18px] pr-10 text-[15px] font-semibold text-[#f4f4f0] outline-none transition-colors hover:border-[#333] focus:border-[#f4f4f0]";

  return (
    <div className="space-y-5" data-testid="home">
      {/* ---------- indicadores ---------- */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* Lola */}
        <section className={cn(card, "relative flex min-h-[270px] flex-col overflow-hidden p-0 sm:min-h-[290px]")} aria-label="Lola">
          <div className="relative z-10 p-5 pb-0">
            <CardHead title="Lola" icon={<Sparkles />} tone="laranja" />
            <p className="mt-1 flex items-center gap-1.5 text-[13px] font-semibold text-[#8a8a85]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#4be38d]" /> sua assistente está online
            </p>
            <p className="mt-2 line-clamp-2 min-h-[2.5rem] text-[14px] font-semibold leading-snug text-[#f4f4f0]" aria-hidden>
              {fala}
            </p>
          </div>
          <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3 bg-[radial-gradient(ellipse_at_50%_100%,rgba(255,106,43,0.16),transparent_70%)]" />
          <RobotStage variant="home" messages={messages} christmas={isChristmasSeason(new Date())} stageClassName="relative -mt-1 min-h-[170px] w-full flex-1" onMessage={onMessage} />
        </section>

        {/* Saldo */}
        <section className={cn(card, "flex min-h-[220px] flex-col sm:min-h-[290px]")} aria-label="Saldo do mês">
          <CardHead title={`Saldo de ${monthName(fin.m).toLowerCase()}`} icon={<CalendarClock />} onClick={() => onNavigate("cofrinho")} />
          <p className="mt-3 truncate text-[clamp(30px,2.6vw,40px)] font-black leading-none tracking-[-0.05em] tabular-nums">{brl.format(fin.balance)}</p>
          <Trend now={balances[5]} before={balances[4]} />
          <Bars values={balances} labels={monthLabels} />
        </section>

        {/* Shark */}
        <section className={cn(card, "flex min-h-[220px] flex-col sm:min-h-[290px]")} aria-label="Shark no mês">
          <CardHead title="Shark no mês" icon={<Clock3 />} onClick={() => onNavigate("shark")} />
          <p className="mt-3 truncate text-[clamp(30px,2.6vw,40px)] font-black leading-none tracking-[-0.05em] tabular-nums">{brl.format(sharkByMonth[5])}</p>
          <p className="mt-1 text-[13px] font-semibold text-[#8a8a85]">
            <span className="font-bold text-[#4be38d]">{sharkOpen}</span> arte(s) em andamento
          </p>
          <Line values={sharkByMonth} />
        </section>

        {/* Stefanini */}
        <section className={cn(card, "flex min-h-[220px] flex-col sm:min-h-[290px]")} aria-label="Meta Stefanini">
          <div className="flex items-start justify-between gap-2">
            <p className="flex items-center gap-2 text-sm font-semibold text-[#c9c9c4]">
              <i className="inline-block h-2 w-2 rounded-full" style={{ background: LAVANDA }} />
              Meta Stefanini {stefanini.plan.year}
            </p>
            <button onClick={() => onNavigate("stefanini")} aria-label="Abrir Stefanini" className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#f4f4f0] text-black transition-colors hover:bg-white">
              <ArrowUpRight className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1.5">
            <p className="min-w-0 max-w-full truncate text-[clamp(26px,2.4vw,40px)] font-black leading-none tracking-[-0.05em] tabular-nums">{brlShort(stefanini.sold)}</p>
            <span className="shrink-0 rounded-full bg-[#242424] px-2.5 py-0.5 text-[11px] font-extrabold text-[#c9c9c4]">{goal ? `${Math.round(pct * 100)}% da meta` : "sem meta"}</span>
          </div>
          <div className="mt-auto grid grid-cols-3 items-end gap-2 pt-4">
            {[
              { k: "Vendido", v: brlShort(stefanini.sold), h: "h-[78px]", on: false },
              { k: "Meta", v: goal ? brlShort(goal) : "—", h: "h-[112px]", on: true },
              { k: "Falta", v: goal ? brlShort(Math.max(0, goal - stefanini.sold)) : "—", h: "h-[78px]", on: false },
            ].map((x) => (
              <div key={x.k} className={cn("flex flex-col justify-between rounded-[18px] p-2.5", x.h, x.on ? "text-black" : "border border-[#262626] bg-[#1b1b1b]")} style={x.on ? { background: LAVANDA } : undefined}>
                <p className="truncate text-[13px] font-extrabold tabular-nums">{x.v}</p>
                <p className={cn("truncate text-[10px] font-bold uppercase tracking-[0.04em]", x.on ? "text-black/70" : "text-[#8a8a85]")}>{x.k}</p>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* ---------- filtros ---------- */}
      <div className="flex flex-wrap items-center gap-3" aria-label="Filtros das tarefas">
        <p className="flex shrink-0 items-center gap-2 pl-1 text-[15px] font-bold">
          Filtros ativos <span className="grid h-6 min-w-6 place-items-center rounded-full bg-[#f4f4f0] px-1.5 text-[11px] font-extrabold text-black">{activeFilters}</span>
        </p>
        <label className="relative min-w-[170px] flex-1">
          <span className="sr-only">Área</span>
          <select value={area} onChange={(e) => setArea(e.target.value as TaskGroup | "todas")} className={selectCls}>
            <option value="todas">Todas as áreas</option>
            {(Object.keys(TASK_GROUPS) as TaskGroup[]).map((g) => (
              <option key={g} value={g}>
                {TASK_GROUPS[g].label}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8a8a85]" />
        </label>
        <label className="relative min-w-[170px] flex-1">
          <span className="sr-only">Prazo</span>
          <select value={prazo} onChange={(e) => setPrazo(e.target.value as Prazo)} className={selectCls}>
            <option value="todos">Todos os prazos</option>
            <option value="semana">Até 7 dias</option>
            <option value="sem">Sem prazo</option>
          </select>
          <ChevronDown className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8a8a85]" />
        </label>
        <div className="flex h-[46px] min-w-[170px] flex-1 items-center rounded-full border border-[#262626] bg-[#121212] px-[18px] text-[15px] font-semibold text-[#8a8a85]">
          <CalendarClock className="mr-2 h-4 w-4 shrink-0" />
          <span className="truncate">{next ? `Próximo: ${next.title} · ${next.date.slice(8, 10)}/${next.date.slice(5, 7)}` : "Nada marcado na agenda"}</span>
        </div>
        <label className="relative min-w-[200px] flex-1">
          <span className="sr-only">Buscar tarefa</span>
          <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar tarefa" className="h-[46px] w-full rounded-full border border-[#262626] bg-[#121212] pl-[18px] pr-10 text-[15px] font-semibold text-[#f4f4f0] outline-none placeholder:text-[#6f6f6b] focus:border-[#f4f4f0]" />
          <Search className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8a8a85]" />
        </label>
      </div>

      {/* ---------- painel escuro: lista + detalhe ---------- */}
      <section className="relative rounded-[28px] border border-[#262626] bg-[#121212] p-3 pt-[72px] sm:p-4 sm:pt-[76px]" aria-label="Tarefas pendentes">
        <h2 className="absolute left-5 top-6 text-[20px] font-extrabold tracking-[-0.02em] sm:left-6"><span className="max-sm:sr-only">Tarefas pendentes</span><span className="sm:hidden" aria-hidden>Tarefas</span></h2>
        {/* abas no recorte do painel */}
        <div className="absolute right-3 top-3 flex items-center gap-1 rounded-full border border-[#262626] bg-[#080808] p-[5px] sm:left-1/2 sm:right-auto sm:-translate-x-1/2" role="tablist" aria-label="Filtrar lista">
          {([
            ["todas", "Todas", pending.length],
            ["hoje", "Hoje", todayCount],
            ["atrasadas", "Atrasadas", lateCount],
          ] as const).map(([id, label, n]) => (
            <button
              key={id}
              role="tab"
              aria-selected={aba === id}
              onClick={() => setAba(id)}
              className={cn("flex h-10 items-center gap-2 rounded-full px-3 text-[12px] font-extrabold uppercase tracking-[0.1em] transition-colors sm:px-4", aba === id ? "bg-[#f4f4f0] text-black" : "text-[#8a8a85] hover:text-[#f4f4f0]")}
            >
              {label}
              <span className={cn("grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-[11px] tracking-normal", aba === id ? "bg-black text-white" : "bg-[#242424] text-[#f4f4f0]")}>{n}</span>
            </button>
          ))}
        </div>

        <div className="grid gap-4 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)]">
          <ul className="max-h-[420px] space-y-1.5 overflow-y-auto pr-1 [scrollbar-width:thin]">
            {filtered.length === 0 && <li className="rounded-[24px] border-2 border-dashed border-[#262626] px-4 py-10 text-center text-[22px] font-black tracking-[-0.03em] text-[#8a8a85]">{pending.length ? "Nenhuma tarefa com esses filtros." : "Tudo feito por hoje!"}</li>}
            {filtered.map((t) => {
              const on = selected?.id === t.id;
              const late = isLate(t);
              return (
                <li key={t.id}>
                  <button
                    onClick={() => setSel(t.id)}
                    aria-pressed={on}
                    className={cn("flex w-full items-center gap-3 rounded-[20px] px-3 py-2.5 text-left transition-colors", on ? "text-black" : "hover:bg-[#1b1b1b]")}
                    style={on ? { background: AREA_COR[t.group].main } : undefined}
                  >
                    <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-full", on ? "bg-black/15" : "bg-[#1b1b1b]")}>
                      <span className="h-3 w-3 rounded-full" style={{ background: on ? "#000" : AREA_COR[t.group].main }} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-extrabold tracking-[-0.02em]">{t.text}</span>
                      <span className={cn("block truncate text-[13px] font-bold", on ? "text-black/70" : late ? "text-[#ff4fa3]" : "text-[#8a8a85]")}>{dueLabel(t)}</span>
                    </span>
                    <span className={cn("shrink-0 rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.12em]", on ? "bg-black/15 text-black" : "bg-[#242424] text-[#a5a5a0]")}>{TASK_GROUPS[t.group].label}</span>
                  </button>
                </li>
              );
            })}
          </ul>

          {/* detalhe roxo */}
          {selected ? (
            <div className="relative overflow-hidden rounded-[28px] p-5 text-black sm:p-6" style={{ background: AREA_COR[selected.group].main }} aria-label="Detalhes da tarefa">
              <div className="relative grid gap-4 sm:grid-cols-[minmax(0,1.3fr)_minmax(0,0.8fr)_minmax(0,0.9fr)]">
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-black/65">Detalhes da tarefa</p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <p className="line-clamp-2 min-w-0 break-words text-[28px] font-black leading-[0.95] tracking-[-0.05em] sm:text-[32px]">{selected.text}</p>
                    <span className={cn("rounded-full px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-[0.12em]", isLate(selected) ? "bg-[#ff4fa3] text-black" : "bg-black/15")}>{isLate(selected) ? "Atrasada" : "Pendente"}</span>
                  </div>
                </div>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-black/65">Área</p>
                  <p className="mt-2 flex items-center gap-2 text-lg font-extrabold">
                    <span className="h-3 w-3 rounded-full bg-black" />
                    {TASK_GROUPS[selected.group].label}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-black/65">Prazo</p>
                  <p className="mt-2 text-sm font-extrabold">{selected.due ? `${selected.due.slice(8, 10)}/${selected.due.slice(5, 7)}/${selected.due.slice(0, 4)}` : "Sem prazo"}</p>
                  <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-black/65">{relDue(selected.due)}</p>
                </div>
              </div>

              <div className="relative mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">
                {[
                  { v: PRIO[selected.prio ?? "media"], k: "Prioridade" },
                  { v: dueLabel(selected), k: "Prazo" },
                  { v: selected.createdAt ? `${selected.createdAt.slice(8, 10)}/${selected.createdAt.slice(5, 7)}` : "—", k: "Criada em" },
                ].map((x) => (
                  <div key={x.k} className="flex min-h-[96px] flex-col justify-between rounded-[20px] bg-black/[0.12] p-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <p className="line-clamp-2 text-[15px] font-extrabold leading-snug tracking-[-0.02em]">{x.v}</p>
                      <ArrowUpRight className="h-4 w-4 shrink-0 text-black/50" />
                    </div>
                    <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-black/65">{x.k}</p>
                  </div>
                ))}
                <button onClick={() => onNavigate("diario")} className="flex min-h-[96px] flex-col items-center justify-center gap-1.5 rounded-[20px] border-2 border-dashed border-black/30 text-sm font-extrabold transition-colors hover:bg-black/[0.08]">
                  <span className="grid h-8 w-8 place-items-center rounded-full bg-black text-white">
                    <Plus className="h-4 w-4" />
                  </span>
                  Nova tarefa
                </button>
              </div>
              {selected.desc && <p className="relative mt-4 line-clamp-2 text-sm font-semibold text-black/75">{selected.desc}</p>}

              <div className="relative mt-5 flex flex-wrap items-end gap-x-8 gap-y-3 border-t border-black/15 pt-4">
                {[
                  ["Pendentes", pending.length],
                  ["Concluídas", doneCount],
                  ["Atrasadas", lateCount],
                ].map(([k, v]) => (
                  <div key={k}>
                    <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-black/65">{k}</p>
                    <p className="text-[30px] font-black leading-none tracking-[-0.05em] tabular-nums">{v}</p>
                  </div>
                ))}
                <div className="ml-auto flex items-center gap-2">
                  <button onClick={() => adiar(selected)} aria-label="Adiar 1 dia" title="Adiar 1 dia" className="grid h-11 w-11 place-items-center rounded-full bg-black/[0.12] transition-colors hover:bg-black/20">
                    <CalendarPlus className="h-4 w-4" />
                  </button>
                  <button onClick={() => onNavigate("diario")} aria-label="Abrir tarefas" title="Abrir tarefas" className="grid h-11 w-11 place-items-center rounded-full bg-black/[0.12] transition-colors hover:bg-black/20">
                    <AlertCircle className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => update(selected.id, { done: true, doneAt: new Date().toISOString() })}
                    className="flex h-11 items-center gap-2 rounded-full bg-[#000000] px-5 text-sm font-extrabold text-[#ffffff] transition-transform hover:-translate-y-0.5"
                  >
                    <Check className="h-4 w-4" /> Concluir
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="grid min-h-[260px] place-items-center rounded-[28px] border-2 border-dashed border-[#262626] p-6 text-center text-[22px] font-black tracking-[-0.03em] text-[#8a8a85]">
              <div>
                <p>Nenhuma tarefa selecionada.</p>
                <button onClick={() => onNavigate("diario")} className="mt-4 inline-flex h-12 items-center gap-2 rounded-full bg-[#f4f4f0] px-6 text-[15px] font-extrabold tracking-normal text-black">
                  <Plus className="h-4 w-4" /> Nova tarefa
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ---------- resto do painel geral (agenda, financeiro, Shark, Stefanini) ---------- */}
      <HomePainel cofrinho={cofrinho} shark={shark} stefanini={stefanini} tasks={tasks} go={onNavigate} semKpis />
    </div>
  );
}
