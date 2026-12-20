/**
 * Atividades: UM registro por atividade, visto na central e nas fichas de cliente, projeto e oportunidade.
 */
import { takeIntent } from "@/lib/intent";
import { useMemo, useState } from "react";
import { CalendarDays, Check, ChevronLeft, ChevronRight, List, ListChecks, Plus, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  ACT_STATUS, ACT_SUGGESTIONS, ACT_TYPES, PRIORITY, actOrder, clientName, daysFromToday, dealName, fmtDay, fmtDayShort, isActLate, isActOpen, isOpportunity, nowIso, toIso, today, uid,
  type Activity, type ActStatus, type Deal, type Id, type Priority,
} from "./model";
import { Btn, Chip, Empty, ErrorLine, Field, Modal, PeopleList, SearchBox, Select, Tabs, card, inp, useCrm } from "./ui";

type Ctx = { clientId?: Id; dealId?: Id; contatoId?: Id };
const originOf = (ctx: Ctx, deal?: Deal): Activity["origem"] => (ctx.dealId ? (deal && isOpportunity(deal) ? "oportunidade" : "projeto") : "cliente");
const ORIGEM_CHIP = { cliente: "bg-neutral-100 text-neutral-700", projeto: "bg-violet-100 text-violet-800", oportunidade: "bg-emerald-100 text-emerald-800" };

/* ---------------- formulário ---------------- */
export function ActivityForm({ initial, ctx, onClose }: { initial?: Activity; ctx: Ctx; onClose: () => void }) {
  const { store } = useCrm();
  const deal0 = ctx.dealId ? store.deals.find((d) => d.id === ctx.dealId) : undefined;
  const [a, setA] = useState<Activity>(
    () =>
      initial ?? {
        id: uid(),
        titulo: "",
        descricao: "",
        tipo: deal0 ? "Tarefa" : "Reunião",
        responsavel: store.me,
        criadoEm: nowIso(),
        vencimento: today(),
        hora: "",
        status: "pendente",
        prioridade: "media",
        clientId: ctx.clientId ?? deal0?.clientId ?? store.clients[0]?.id ?? "",
        dealId: ctx.dealId,
        contatoId: ctx.contatoId,
        origem: originOf(ctx, deal0),
      }
  );
  const [err, setErr] = useState<string | null>(null);
  const set = <K extends keyof Activity>(k: K, v: Activity[K]) => setA((x) => ({ ...x, [k]: v }));
  const fixed = !!(ctx.clientId || ctx.dealId);
  const deals = store.deals.filter((d) => d.clientId === a.clientId);
  const contacts = store.contacts.filter((c) => c.clientId === a.clientId);
  const deal = store.deals.find((d) => d.id === a.dealId);
  const sugg = ACT_SUGGESTIONS[deal ? (isOpportunity(deal) ? "oportunidade" : "projeto") : "cliente"];
  const save = () => {
    const e = store.saveActivity(initial ? a : { ...a, origem: originOf({ dealId: a.dealId }, deal) });
    if (e) return setErr(e);
    onClose();
  };
  return (
    <Modal
      title={initial ? "Editar atividade" : "Nova atividade"}
      onClose={onClose}
      footer={
        <>
          {initial && (
            <Btn kind="ghost" className="text-rose-600" onClick={() => window.confirm("Apagar esta atividade?") && (store.removeActivity(a.id), onClose())}>
              <Trash2 /> Apagar
            </Btn>
          )}
          <span className="flex-1" />
          <Btn onClick={onClose}>Cancelar</Btn>
          <Btn kind="dark" onClick={save}>
            Salvar
          </Btn>
        </>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Título" req className="sm:col-span-2">
          <input autoFocus value={a.titulo} onChange={(e) => set("titulo", e.target.value)} className={inp} list="crm-act-sugg" placeholder={sugg[0]} />
          <datalist id="crm-act-sugg">
            {sugg.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </Field>
        <Field label="Tipo">
          <select value={a.tipo} onChange={(e) => set("tipo", e.target.value)} className={inp}>
            {ACT_TYPES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </Field>
        <Field label="Responsável">
          <input value={a.responsavel} onChange={(e) => set("responsavel", e.target.value)} className={inp} list="crm-people" />
          <PeopleList id="crm-people" people={store.people} />
        </Field>
        <Field label="Vencimento">
          <input type="date" value={a.vencimento} onChange={(e) => set("vencimento", e.target.value)} className={inp} />
        </Field>
        <Field label="Hora">
          <input type="time" value={a.hora} onChange={(e) => set("hora", e.target.value)} className={inp} />
        </Field>
        <Field label="Status">
          <select value={a.status} onChange={(e) => set("status", e.target.value as ActStatus)} className={inp}>
            {(Object.keys(ACT_STATUS) as ActStatus[]).map((s) => (
              <option key={s} value={s}>
                {ACT_STATUS[s].label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Prioridade">
          <select value={a.prioridade} onChange={(e) => set("prioridade", e.target.value as Priority)} className={inp}>
            {(Object.keys(PRIORITY) as Priority[]).map((s) => (
              <option key={s} value={s}>
                {PRIORITY[s].label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Cliente" req={!store.semCliente}>
          <select value={a.clientId} disabled={fixed} onChange={(e) => setA((x) => ({ ...x, clientId: e.target.value, dealId: undefined, contatoId: undefined }))} className={inp}>
            <option value="">{store.semCliente ? "Sem cliente (geral)" : "Escolha…"}</option>
            {store.clients.map((c) => (
              <option key={c.id} value={c.id}>
                {clientName(c)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Projeto / oportunidade">
          <select value={a.dealId ?? ""} disabled={!!ctx.dealId} onChange={(e) => set("dealId", e.target.value || undefined)} className={inp}>
            <option value="">Só do cliente</option>
            {deals.map((d) => (
              <option key={d.id} value={d.id}>
                {isOpportunity(d) ? "Oportunidade" : "Projeto"}: {dealName(d)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Contato" className="sm:col-span-2">
          <select value={a.contatoId ?? ""} onChange={(e) => set("contatoId", e.target.value || undefined)} className={inp}>
            <option value="">Nenhum</option>
            {contacts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
                {c.cargo ? ` · ${c.cargo}` : ""}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Descrição" className="sm:col-span-2">
          <textarea rows={3} value={a.descricao} onChange={(e) => set("descricao", e.target.value)} className={cn(inp, "resize-y")} />
        </Field>
      </div>
      <div className="mt-3">
        <ErrorLine msg={err} />
      </div>
    </Modal>
  );
}

/* ---------------- linha ---------------- */
export function ActivityRow({ a, showContext = true, onEdit }: { a: Activity; showContext?: boolean; onEdit: () => void }) {
  const { store, go } = useCrm();
  const deal = a.dealId ? store.deals.find((d) => d.id === a.dealId) : undefined;
  const client = store.clients.find((c) => c.id === a.clientId);
  const contact = a.contatoId ? store.contacts.find((c) => c.id === a.contatoId) : undefined;
  const dd = daysFromToday(a.vencimento);
  const late = isActLate(a);
  const done = a.status === "concluida";
  return (
    <li className={cn("flex items-start gap-3 rounded-2xl bg-neutral-50 px-3 py-2.5", !isActOpen(a) && "opacity-70")}>
      <button
        onClick={() => store.setActStatus(a.id, done ? "pendente" : "concluida")}
        aria-label={done ? "Reabrir" : "Concluir"}
        className={cn("mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border-2", done ? "border-emerald-500 bg-emerald-500 text-white" : "border-neutral-300 hover:border-ink")}
      >
        {done && <Check className="h-3 w-3" strokeWidth={3} />}
      </button>
      <button onClick={onEdit} className="min-w-0 flex-1 text-left">
        <span className="flex flex-wrap items-center gap-1.5">
          <span className={cn("h-2 w-2 rounded-full", PRIORITY[a.prioridade].dot)} title={`Prioridade ${PRIORITY[a.prioridade].label}`} />
          <span className={cn("font-medium text-ink", done && "line-through")}>{a.titulo}</span>
          <Chip>{a.tipo}</Chip>
          {a.status !== "pendente" && <Chip cls={ACT_STATUS[a.status].cls}>{ACT_STATUS[a.status].label}</Chip>}
        </span>
        <span className="mt-0.5 block text-xs text-neutral-500">
          {a.vencimento ? (
            <span className={cn(late && "font-medium text-rose-600")}>
              {late ? `Atrasada ${-dd!}d · ` : dd === 0 && isActOpen(a) ? "Hoje · " : ""}
              {fmtDay(a.vencimento)}
              {a.hora && ` ${a.hora}`}
            </span>
          ) : (
            "Sem data"
          )}
          {a.responsavel && ` · ${a.responsavel}`}
          {contact && ` · com ${contact.nome}`}
        </span>
      </button>
      {showContext && (
        <span className="hidden max-w-[45%] flex-col items-end gap-1 text-right sm:flex">
          <Chip cls={ORIGEM_CHIP[a.origem]}>Criada no {a.origem}</Chip>
          <span className="truncate text-xs text-neutral-500">
            <button className="hover:text-ink hover:underline" onClick={() => client && go({ k: "cliente", id: client.id })}>
              {a.clientId ? clientName(client) : "Geral (sem cliente)"}
            </button>
            {deal && (
              <>
                {" › "}
                <button className="hover:text-ink hover:underline" onClick={() => go({ k: "negocio", id: deal.id })}>
                  {dealName(deal)}
                </button>
              </>
            )}
          </span>
        </span>
      )}
    </li>
  );
}

/* ---------------- painel dentro das fichas ---------------- */
export function ActivityPanel({ ctx, title = "Atividades" }: { ctx: Ctx; title?: string }) {
  const { store } = useCrm();
  const [edit, setEdit] = useState<Activity | "new" | null>(null);
  const [showDone, setShowDone] = useState(false);
  const list = store.activities
    .filter((a) => (ctx.dealId ? a.dealId === ctx.dealId : ctx.contatoId ? a.contatoId === ctx.contatoId : a.clientId === ctx.clientId))
    .sort(actOrder);
  const open = list.filter(isActOpen);
  const closed = list.filter((a) => !isActOpen(a));
  return (
    <section className={cn(card, "p-4 sm:p-5")}>
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-semibold text-ink">{title}</h3>
        <Chip>{open.length} abertas</Chip>
        {open.some(isActLate) && <Chip cls="bg-rose-100 text-rose-700">{open.filter(isActLate).length} atrasadas</Chip>}
        <Btn kind="dark" className="ml-auto h-8 px-3" onClick={() => setEdit("new")}>
          <Plus /> Atividade
        </Btn>
      </div>
      <ul className="mt-3 space-y-2">
        {open.map((a) => (
          <ActivityRow key={a.id} a={a} showContext={!ctx.dealId} onEdit={() => setEdit(a)} />
        ))}
        {!open.length && <li className="text-sm text-neutral-400">Nenhuma atividade aberta.</li>}
      </ul>
      {closed.length > 0 && (
        <>
          <button className="mt-3 text-xs text-neutral-500 hover:text-ink" onClick={() => setShowDone((s) => !s)}>
            {showDone ? "Esconder" : "Mostrar"} concluídas e canceladas ({closed.length})
          </button>
          {showDone && (
            <ul className="mt-2 space-y-2">
              {closed.map((a) => (
                <ActivityRow key={a.id} a={a} showContext={!ctx.dealId} onEdit={() => setEdit(a)} />
              ))}
            </ul>
          )}
        </>
      )}
      {edit && <ActivityForm initial={edit === "new" ? undefined : edit} ctx={ctx} onClose={() => setEdit(null)} />}
    </section>
  );
}

/* ---------------- central unificada ---------------- */
type Period = "todos" | "atrasadas" | "hoje" | "7d" | "30d" | "mes" | "ano";
export function CentralAtividades() {
  const { store, sector } = useCrm();
  const [mode, setMode] = useState<"lista" | "calendario">("lista");
  const [q, setQ] = useState("");
  const [f, setF] = useState({ cliente: "", negocio: "", origem: "", responsavel: "", tipo: "", status: "abertas", prioridade: "", periodo: "todos" as Period });
  const [edit, setEdit] = useState<Activity | "new" | null>(() => (takeIntent("novo-compromisso") ? "new" : null));
  const set = (k: keyof typeof f, v: string) => setF((x) => ({ ...x, [k]: v }));

  const list = useMemo(() => {
    const t = today();
    const in7 = toIso(new Date(Date.now() + 7 * 86_400_000));
    const in30 = toIso(new Date(Date.now() + 30 * 86_400_000));
    return store.activities
      .filter((a) => {
        const c = store.clients.find((x) => x.id === a.clientId);
        if (sector !== "todos" && c && c.sector !== sector) return false;
        if (f.cliente && a.clientId !== (f.cliente === "__geral" ? "" : f.cliente)) return false;
        if (f.negocio && a.dealId !== f.negocio) return false;
        if (f.origem && a.origem !== f.origem) return false;
        if (f.responsavel && a.responsavel !== f.responsavel) return false;
        if (f.tipo && a.tipo !== f.tipo) return false;
        if (f.prioridade && a.prioridade !== f.prioridade) return false;
        if (f.status === "abertas" ? !isActOpen(a) : f.status && a.status !== f.status) return false;
        const v = a.vencimento;
        if (f.periodo === "atrasadas" && !isActLate(a)) return false;
        if (f.periodo === "hoje" && v !== t) return false;
        if (f.periodo === "7d" && !(v && v >= t && v <= in7)) return false;
        if (f.periodo === "30d" && !(v && v >= t && v <= in30)) return false;
        if (f.periodo === "mes" && v?.slice(0, 7) !== t.slice(0, 7)) return false;
        if (f.periodo === "ano" && v?.slice(0, 4) !== t.slice(0, 4)) return false;
        if (q) {
          const s = `${a.titulo} ${a.descricao} ${clientName(c)} ${dealName(store.deals.find((d) => d.id === a.dealId))}`.toLowerCase();
          if (!s.includes(q.toLowerCase())) return false;
        }
        return true;
      })
      .sort(actOrder);
  }, [store.activities, store.clients, store.deals, sector, f, q]);

  const deals = store.deals.filter((d) => !f.cliente || d.clientId === f.cliente);
  const kpi = {
    pend: store.activities.filter(isActOpen).length,
    late: store.activities.filter(isActLate).length,
    today: store.activities.filter((a) => isActOpen(a) && a.vencimento === today()).length,
    done: store.activities.filter((a) => a.status === "concluida").length,
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <KpiBtn label="Pendentes" v={kpi.pend} on={f.periodo === "todos" && f.status === "abertas"} onClick={() => setF((x) => ({ ...x, status: "abertas", periodo: "todos" }))} />
        <KpiBtn label="Atrasadas" v={kpi.late} red on={f.periodo === "atrasadas"} onClick={() => setF((x) => ({ ...x, status: "abertas", periodo: "atrasadas" }))} />
        <KpiBtn label="Para hoje" v={kpi.today} on={f.periodo === "hoje"} onClick={() => setF((x) => ({ ...x, status: "abertas", periodo: "hoje" }))} />
        <KpiBtn label="Concluídas" v={kpi.done} on={f.status === "concluida"} onClick={() => setF((x) => ({ ...x, status: "concluida", periodo: "todos" }))} />
      </div>

      <div className={cn(card, "space-y-3 p-3 sm:p-4")}>
        <div className="flex flex-wrap items-center gap-2">
          <SearchBox value={q} onChange={setQ} placeholder="Buscar atividade, cliente ou projeto" />
          <Tabs
            small
            label="Visualização"
            value={mode}
            onChange={setMode}
            tabs={[
              { id: "lista", label: "Lista", icon: <List /> },
              { id: "calendario", label: "Calendário", icon: <CalendarDays /> },
            ]}
          />
          <Btn kind="dark" onClick={() => setEdit("new")} disabled={!store.clients.length}>
            <Plus /> Atividade
          </Btn>
        </div>
        <div className="flex flex-wrap gap-2">
          <Select label="Cliente" value={f.cliente} onChange={(v) => setF((x) => ({ ...x, cliente: v, negocio: "" }))}>
            <option value="">Todos os clientes</option>
            {store.semCliente && <option value="__geral">Geral (sem cliente)</option>}
            {store.clients.map((c) => (
              <option key={c.id} value={c.id}>
                {clientName(c)}
              </option>
            ))}
          </Select>
          <Select label="Projeto ou oportunidade" value={f.negocio} onChange={(v) => set("negocio", v)}>
            <option value="">Projetos e oportunidades</option>
            {deals.map((d) => (
              <option key={d.id} value={d.id}>
                {isOpportunity(d) ? "Oport." : "Proj."}: {dealName(d)}
              </option>
            ))}
          </Select>
          <Select label="Origem" value={f.origem} onChange={(v) => set("origem", v)}>
            <option value="">Toda origem</option>
            <option value="cliente">Criadas no cliente</option>
            <option value="projeto">Criadas no projeto</option>
            <option value="oportunidade">Criadas na oportunidade</option>
          </Select>
          <Select label="Responsável" value={f.responsavel} onChange={(v) => set("responsavel", v)}>
            <option value="">Todo responsável</option>
            {store.people.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </Select>
          <Select label="Tipo" value={f.tipo} onChange={(v) => set("tipo", v)}>
            <option value="">Todo tipo</option>
            {ACT_TYPES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </Select>
          <Select label="Período" value={f.periodo} onChange={(v) => set("periodo", v)}>
            <option value="todos">Qualquer data</option>
            <option value="atrasadas">Atrasadas</option>
            <option value="hoje">Hoje</option>
            <option value="7d">Próximos 7 dias</option>
            <option value="30d">Próximos 30 dias</option>
            <option value="mes">Este mês</option>
            <option value="ano">Este ano</option>
          </Select>
          <Select label="Status" value={f.status} onChange={(v) => set("status", v)}>
            <option value="abertas">Abertas</option>
            <option value="">Todos os status</option>
            {(Object.keys(ACT_STATUS) as ActStatus[]).map((s) => (
              <option key={s} value={s}>
                {ACT_STATUS[s].label}
              </option>
            ))}
          </Select>
          <Select label="Prioridade" value={f.prioridade} onChange={(v) => set("prioridade", v)}>
            <option value="">Toda prioridade</option>
            {(Object.keys(PRIORITY) as Priority[]).map((s) => (
              <option key={s} value={s}>
                {PRIORITY[s].label}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {!store.clients.length ? (
        <Empty icon={<ListChecks />} title="Sem clientes ainda" text="Cadastre um cliente: as atividades sempre pertencem a um cliente (e, quando for o caso, a um projeto ou oportunidade)." />
      ) : mode === "lista" ? (
        <section className={cn(card, "p-3 sm:p-4")}>
          <p className="mb-2 px-1 text-xs text-neutral-500">{list.length} atividade(s) · cada uma é um registro só, também visível na ficha de origem</p>
          <ul className="space-y-2">
            {list.map((a) => (
              <ActivityRow key={a.id} a={a} onEdit={() => setEdit(a)} />
            ))}
            {!list.length && <li className="px-1 py-6 text-center text-sm text-neutral-400">Nenhuma atividade com esses filtros.</li>}
          </ul>
        </section>
      ) : (
        <Calendario list={list} onEdit={setEdit} />
      )}
      {edit && <ActivityForm initial={edit === "new" ? undefined : edit} ctx={{}} onClose={() => setEdit(null)} />}
    </div>
  );
}

const KpiBtn = ({ label, v, on, red, onClick }: { label: string; v: number; on: boolean; red?: boolean; onClick: () => void }) => (
  <button onClick={onClick} className={cn("rounded-[22px] p-4 text-left transition", on ? "bg-ink text-white" : "bg-white hover:shadow-md")}>
    <p className={cn("text-xs", on ? "text-white/60" : "text-neutral-500")}>{label}</p>
    <p className={cn("mt-1 text-2xl font-semibold tabular-nums", red && v > 0 && !on && "text-rose-600")}>{v}</p>
  </button>
);

const WEEK = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
function Calendario({ list, onEdit }: { list: Activity[]; onEdit: (a: Activity) => void }) {
  const [ym, setYm] = useState(() => today().slice(0, 7));
  const [day, setDay] = useState<string | null>(today());
  const [y, m] = ym.split("-").map(Number);
  const first = new Date(y, m - 1, 1);
  const start = new Date(first);
  start.setDate(1 - first.getDay());
  const cells = Array.from({ length: 42 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return toIso(d);
  });
  const byDay = new Map<string, Activity[]>();
  for (const a of list) if (a.vencimento) byDay.set(a.vencimento, [...(byDay.get(a.vencimento) ?? []), a]);
  const shift = (n: number) => {
    const d = new Date(y, m - 1 + n, 1);
    setYm(toIso(d).slice(0, 7));
  };
  const semData = list.filter((a) => !a.vencimento);
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
      <section className={cn(card, "p-3 sm:p-4")}>
        <div className="mb-3 flex items-center gap-2">
          <button onClick={() => shift(-1)} aria-label="Mês anterior" className="grid h-8 w-8 place-items-center rounded-full hover:bg-neutral-100">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <h3 className="min-w-[140px] text-center font-semibold capitalize text-ink">{first.toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}</h3>
          <button onClick={() => shift(1)} aria-label="Próximo mês" className="grid h-8 w-8 place-items-center rounded-full hover:bg-neutral-100">
            <ChevronRight className="h-4 w-4" />
          </button>
          <Btn kind="ghost" className="ml-auto h-8 px-3" onClick={() => (setYm(today().slice(0, 7)), setDay(today()))}>
            Hoje
          </Btn>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-[11px] text-neutral-400">
          {WEEK.map((w) => (
            <span key={w}>{w}</span>
          ))}
        </div>
        <div className="mt-1 grid grid-cols-7 gap-1">
          {cells.map((iso) => {
            const acts = byDay.get(iso) ?? [];
            const out = iso.slice(0, 7) !== ym;
            const isToday = iso === today();
            return (
              <button
                key={iso}
                onClick={() => setDay(iso)}
                className={cn(
                  "flex min-h-[64px] flex-col rounded-xl p-1 text-left align-top transition sm:min-h-[88px] sm:p-1.5",
                  out ? "bg-transparent text-neutral-300" : "bg-neutral-50",
                  day === iso && "ring-2 ring-ink"
                )}
              >
                <span className={cn("grid h-6 w-6 place-items-center rounded-full text-xs", isToday && "bg-acid font-semibold text-ink")}>{Number(iso.slice(8))}</span>
                <span className="mt-0.5 hidden space-y-0.5 sm:block">
                  {acts.slice(0, 3).map((a) => (
                    <span key={a.id} className={cn("block truncate rounded px-1 text-[10.5px]", a.status === "concluida" ? "bg-emerald-100 text-emerald-800 line-through" : isActLate(a) ? "bg-rose-100 text-rose-800" : "bg-white text-ink")}>
                      {a.hora && `${a.hora} `}
                      {a.titulo}
                    </span>
                  ))}
                  {acts.length > 3 && <span className="block text-[10px] text-neutral-500">+{acts.length - 3}</span>}
                </span>
                {acts.length > 0 && (
                  <span className="mt-auto flex gap-0.5 sm:hidden">
                    {acts.slice(0, 4).map((a) => (
                      <span key={a.id} className={cn("h-1.5 w-1.5 rounded-full", isActLate(a) ? "bg-rose-500" : a.status === "concluida" ? "bg-emerald-500" : "bg-ink")} />
                    ))}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>
      <section className={cn(card, "p-4")}>
        <h3 className="font-semibold text-ink">{day ? fmtDay(day) : "Escolha um dia"}</h3>
        <ul className="mt-3 space-y-2">
          {(day ? (byDay.get(day) ?? []) : []).map((a) => (
            <ActivityRow key={a.id} a={a} showContext={false} onEdit={() => onEdit(a)} />
          ))}
          {day && !(byDay.get(day) ?? []).length && <li className="text-sm text-neutral-400">Nada neste dia.</li>}
        </ul>
        {semData.length > 0 && (
          <>
            <h4 className="mt-5 text-xs font-semibold uppercase tracking-wider text-neutral-500">Sem data ({semData.length})</h4>
            <ul className="mt-2 space-y-2">
              {semData.slice(0, 8).map((a) => (
                <ActivityRow key={a.id} a={a} showContext={false} onEdit={() => onEdit(a)} />
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}

/** próxima atividade aberta (para visões gerais) */
export function nextActivity(list: Activity[]) {
  return list.filter(isActOpen).sort(actOrder)[0];
}
export const NextAct = ({ a }: { a?: Activity }) =>
  a ? (
    <span className={cn(isActLate(a) && "text-rose-600")}>
      {a.titulo} · {a.vencimento ? fmtDayShort(a.vencimento) : "sem data"}
    </span>
  ) : (
    <span className="text-neutral-400">Nenhuma</span>
  );
