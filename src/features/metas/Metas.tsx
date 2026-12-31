/**
 * Metas 2027: meta grande → 3 hábitos → ações imediatas (método 3x3), na linguagem da aba Tarefas.
 * Os números que já existem em outro menu são lidos de lá, sem cópia:
 * vendas e pipeline (CRM Stefanini), consignado, dívidas, contas, assinaturas e metas de dinheiro (Cofrinho),
 * treinos e água (Jornada) e as ações que viraram tarefa (Tarefas).
 */
import { useMemo, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import { ArrowUpRight, Check, ListTodo, Pencil, Plus, Trash2, X } from "lucide-react";
import { BentoTitle, BN, GRADIENTE, PillTabs, ProgressCard, Stat } from "@/components/bento";
import type { MenuId } from "@/app/menus";
import { useSubRoute } from "@/lib/route";
import { cn } from "@/lib/utils";
import type { CrmStore } from "@/features/stefanini2/crm/store";
import { isOpenOpp } from "@/features/stefanini2/crm/model";
import { soldIn } from "@/features/stefanini3/vendas";
import type { CofrinhoStore } from "@/features/cofrinho/store";
import { debtInfo, goalInfo, subPerMonth } from "@/features/cofrinho/engine";
import type { JornadaStore } from "@/features/jornada/Jornada";
import type { Task, TaskGroup } from "@/features/tarefas/TaskBlocks";
import { nextTaskId } from "@/features/tarefas/logic";
import type { XpOlimpo } from "@/features/rpg/data";
import { PersonagemMini, PersonagemPainel } from "@/features/rpg/Personagem";
import { ANO, MESES, semana, uid, ymd, type Acao, type Area, type AreaId, type Checkin, type Idioma, type MetasStore, type Numero, type Racao, type Submeta } from "./data";

type Tab = "geral" | "personagem" | AreaId | "mes" | "checkins" | "porque";
const TABS: Tab[] = ["geral", "personagem", "stefanini", "dinheiro", "corpo", "voce", "mes", "checkins", "porque"];

const moeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const moeda2 = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const curto = (v: number) => (v >= 1e6 ? `R$ ${(v / 1e6).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mi` : v >= 1e3 ? `R$ ${Math.round(v / 1e3)} mil` : moeda.format(v));
const pct = (a: number, b: number) => (b > 0 ? Math.max(0, Math.min(100, Math.round((a / b) * 100))) : 0);
const fmtData = (d?: string) => (d ? d.split("-").reverse().slice(0, 2).join("/") : "sem prazo");
const NOME_MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const DIAS = ["S", "T", "Q", "Q", "S", "S", "D"];
const GRUPO: Record<AreaId, TaskGroup> = { stefanini: "stefanini", dinheiro: "pessoal", corpo: "pessoal", voce: "pessoal" };

export interface MetasProps {
  store: MetasStore;
  crm: CrmStore;
  cofrinho: CofrinhoStore;
  jornada: JornadaStore;
  tasks: Task[];
  setTasks: Dispatch<SetStateAction<Task[]>>;
  go: (m: MenuId) => void;
  xp: XpOlimpo;
}

/* ======================= números conectados (lidos dos outros menus) ======================= */
/** meta oficial: é a do Planejamento do CRM Stefanini quando ele estiver em 2027 (a mesma fonte);
 *  antes disso (o Planejamento ainda em 2026) fica guardada aqui até o kickoff */
export function metaOficial(store: MetasStore, crm: CrmStore) {
  if (crm.plan.year === ANO) return { valor: crm.plan.goal > 0 ? crm.plan.goal : null, fonte: "crm" as const };
  return { valor: store.config.stefaniniOficial, fonte: "local" as const };
}
function salvarOficial(store: MetasStore, crm: CrmStore, v: number | null) {
  if (crm.plan.year === ANO) crm.setPlan((p) => ({ ...p, goal: v ?? 0, monthly: p.monthly.some((x) => x > 0) ? p.monthly : Array(12).fill((v ?? 0) / 12) }));
  else store.setConfig({ ...store.config, stefaniniOficial: v });
}

/** vendido / meta / falta lado a lado, sempre calculados dos dados de origem */
function Trio({ cor, itens }: { cor: string; itens: [string, string][] }) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {itens.map(([l, v], i) => (
        <div key={l} className={cn("rounded-2xl p-3", i === 2 ? "text-[#000]" : "border border-[#262626] bg-[#0d0d0d]")} style={i === 2 ? { background: cor } : undefined}>
          <p className={cn("text-[10px] font-extrabold uppercase tracking-[0.12em]", i === 2 ? "text-[#000]/70" : "text-[#8a8a85]")}>{l}</p>
          <p className="bn-title mt-1 truncate text-[clamp(16px,2vw,24px)]">{v}</p>
        </div>
      ))}
    </div>
  );
}
function useConexoes({ store, crm, cofrinho, jornada }: MetasProps) {
  const hoje = ymd();
  return useMemo(() => {
    const vendido = soldIn(crm, ANO);
    const abertas = crm.deals.filter(isOpenOpp);
    const pipeline = abertas.reduce((s, d) => s + (d.opp?.valor ?? 0), 0);
    const consignado = cofrinho.debts.find((d) => /consign/i.test(`${d.name} ${d.creditor}`));
    const cons = consignado ? debtInfo(consignado, hoje) : null;
    const outras = cofrinho.debts.filter((d) => d !== consignado).map((d) => ({ d, i: debtInfo(d, hoje) })).filter((x) => !x.i.done);
    const devendoFora = outras.reduce((s, x) => s + x.i.balance, 0);
    const mes = hoje.slice(0, 7);
    const pendentes = cofrinho.bills.filter((b) => !b.paidAt && !b.subId && !b.canceledAt && b.due.slice(0, 7) <= mes);
    const subsAtivas = cofrinho.subscriptions.filter((s) => (s.status ?? "ativa") === "ativa");
    const subsMes = subsAtivas.reduce((s, x) => s + subPerMonth(x), 0);
    const metasDinheiro = cofrinho.goals.map((g) => ({ g, i: goalInfo(g, cofrinho.deposits, hoje) }));
    const treinosAno = jornada.treinos.filter((t) => t.date.startsWith(String(ANO)));
    const pesos = [...store.checkins].filter((c) => c.peso).sort((a, b) => b.date.localeCompare(a.date));
    const pesoAtual = pesos[0]?.peso ?? store.config.pesoInicial;
    const provasFeitas = store.provas.filter((p) => p.feita && p.tipo !== "kart");
    const expFeitas = store.experiencias.filter((e) => e.feita).length;
    return { vendido, abertas, pipeline, consignado, cons, outras, devendoFora, pendentes, subsAtivas, subsMes, metasDinheiro, treinosAno, pesoAtual, provasFeitas, expFeitas };
  }, [crm, cofrinho, jornada.treinos, store.checkins, store.config.pesoInicial, store.provas, store.experiencias, hoje]);
}
type Conexoes = ReturnType<typeof useConexoes>;

/* ======================= tela ======================= */
export function Metas(props: MetasProps) {
  const { store } = props;
  const [tab, setTab] = useState<Tab>("geral");
  useSubRoute("metas", [tab === "geral" ? null : tab], (parts) => setTab(TABS.includes(parts[0] as Tab) ? (parts[0] as Tab) : "geral"));
  const cx = useConexoes(props);
  const areaOf = (id: AreaId) => store.areas.find((a) => a.id === id)!;

  return (
    <div className="space-y-5" data-testid="metas-2027">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#8a8a85]">Método 3x3 · meta grande → 3 hábitos → ações</p>
          <h2 className="bn-title mt-1 text-[clamp(44px,7vw,96px)] text-[#f4f4f0]">
            Metas <span style={{ background: GRADIENTE, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" }}>2027</span>
            <span aria-hidden className="ml-[0.06em] inline-block h-[0.2em] w-[0.2em]" style={{ background: BN.rosa }} />
          </h2>
        </div>
      </div>
      <PillTabs
        label="Áreas das metas"
        value={tab}
        onChange={setTab}
        options={[
          { value: "geral", label: "Visão geral" },
          { value: "personagem", label: `Personagem · Nv. ${props.xp.lv.n}` },
          ...store.areas.map((a) => ({ value: a.id as Tab, label: a.nome })),
          { value: "mes", label: "Mês" },
          { value: "checkins", label: "Check-ins", count: store.checkins.length },
          { value: "porque", label: "Porquê" },
        ]}
      />
      {tab === "geral" && <Geral {...props} cx={cx} abrir={setTab} />}
      {tab === "personagem" && <PersonagemPainel xp={props.xp} />}
      {(tab === "stefanini" || tab === "dinheiro" || tab === "corpo" || tab === "voce") && <AreaView {...props} cx={cx} area={areaOf(tab)} />}
      {tab === "mes" && <Mes store={store} />}
      {tab === "checkins" && <Checkins store={store} />}
      {tab === "porque" && <PorqueView store={store} />}
    </div>
  );
}

/* ======================= visão geral ======================= */
function Geral(p: MetasProps & { cx: Conexoes; abrir: (t: Tab) => void }) {
  const { store, cx } = p;
  const c = store.config;
  const titulo = (id: AreaId) => store.areas.find((a) => a.id === id)!;
  const pesoPerdido = Math.max(0, c.pesoInicial - cx.pesoAtual);
  const tiles: { id: AreaId; big: string; sub: string; pct: number }[] = [
    (() => {
      const of = metaOficial(store, p.crm).valor;
      const alvo = of ?? c.stefaniniPessoal;
      return { id: "stefanini" as AreaId, big: curto(cx.vendido), sub: `de ${curto(alvo)} (${of ? "meta oficial" : "meta pessoal"}) · falta ${curto(Math.max(0, alvo - cx.vendido))}`, pct: pct(cx.vendido, alvo) };
    })(),
    { id: "dinheiro", big: cx.cons ? `${cx.cons.settledN}/${c.consignadoMeta}` : "—", sub: cx.cons ? "parcelas do consignado pagas" : "consignado ainda não cadastrado no Cofrinho", pct: cx.cons ? pct(cx.cons.settledN, c.consignadoMeta) : 0 },
    { id: "corpo", big: `${cx.pesoAtual.toLocaleString("pt-BR")} kg`, sub: `meta ${c.pesoMeta} kg · ${pesoPerdido.toLocaleString("pt-BR")} kg a menos`, pct: pct(pesoPerdido, c.pesoInicial - c.pesoMeta) },
    { id: "voce", big: `${cx.expFeitas}/12`, sub: "experiências novas no ano", pct: pct(cx.expFeitas, 12) },
  ];
  const acoes = todasAcoes(store).filter(({ ac }) => !acaoView(ac, p.tasks).done);
  return (
    <div className="space-y-5">
      <PersonagemMini xp={p.xp} onAbrir={() => p.abrir("personagem")} />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map((t) => {
          const a = titulo(t.id);
          return (
            <button key={t.id} type="button" onClick={() => p.abrir(t.id)} className="bn-card bn-fill flex min-h-[200px] flex-col p-4 text-left transition-transform hover:-translate-y-0.5 sm:p-5" style={{ background: a.cor }}>
              <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-[#000] px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#fff]">{a.nome}</span>
              <span className="mt-3 line-clamp-2 text-[13px] font-bold text-[#000]/75">{a.meta}</span>
              <span className="mt-auto block pt-4">
                <span className="bn-big block" style={{ fontSize: "clamp(34px, 18cqi, 64px)" }}>{t.big}</span>
                <span className="mt-1 block truncate text-xs font-bold text-[#000]/70">{t.sub}</span>
                <span className="mt-3 block h-2.5 rounded-full bg-[#000]/15">
                  <i className="block h-full rounded-full bg-[#000]" style={{ width: `${t.pct}%` }} />
                </span>
              </span>
            </button>
          );
        })}
      </div>

      <BentoTitle color={BN.rosa}>Conquistas</BentoTitle>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Vendido em 2027" value={curto(cx.vendido)} money color={BN.lilas} hint={`${cx.abertas.length} oportunidades abertas · ${curto(cx.pipeline)}`} />
        <Stat label="Treinos no ano" value={cx.treinosAno.length} color={BN.verde} hint={`${cx.treinosAno.filter((t) => t.tipo === "jiujitsu").length} jiu-jitsu · ${cx.treinosAno.filter((t) => t.tipo === "academia").length} academia`} />
        <Stat label="Provas feitas" value={`${cx.provasFeitas.length}/${c.provasJiu + c.provasCorrida}`} color={BN.amarelo} hint={`${cx.provasFeitas.filter((x) => x.tipo === "jiujitsu").length} jiu · ${cx.provasFeitas.filter((x) => x.tipo === "corrida").length} corrida`} />
        <Stat label="Dívidas fora o consignado" value={curto(cx.devendoFora)} money color={cx.devendoFora > 0 ? BN.rosa : BN.verde} hint={cx.devendoFora > 0 ? `${cx.outras.length} dívida(s) no Cofrinho` : "nada devendo fora o consignado"} />
      </div>

      <BentoTitle color={BN.lilas} action={<span className="text-[13px] font-bold text-[#8a8a85]">{acoes.length} pendentes</span>}>
        Ações imediatas
      </BentoTitle>
      {acoes.length === 0 ? (
        <Vazio>Nenhuma ação pendente. Abra uma área para criar as próximas.</Vazio>
      ) : (
        <div className="grid gap-2 md:grid-cols-2">
          {acoes.slice(0, 10).map(({ a, ac, patch }) => (
            <AcaoLinha key={ac.id} area={a} acao={ac} p={p} patch={patch} compacta />
          ))}
        </div>
      )}
    </div>
  );
}

/* ======================= área (meta grande, conectados, hábitos, ações, números) ======================= */
function AreaView(p: MetasProps & { cx: Conexoes; area: Area }) {
  const { store, area } = p;
  const [editMeta, setEditMeta] = useState(false);
  const patch = (fn: (a: Area) => Area) => store.patchArea(area.id, fn);
  return (
    <div className="space-y-5">
      <div className="bn-card bn-fill p-5 sm:p-7" style={{ background: area.cor }}>
        <div className="flex items-start justify-between gap-3">
          <span className="inline-flex items-center rounded-full bg-[#000] px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#fff]">Meta grande · {area.nome}</span>
          <button type="button" onClick={() => setEditMeta((v) => !v)} className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#000]/10 text-[#000] hover:bg-[#000]/20" aria-label="Editar meta grande">
            {editMeta ? <X size={16} /> : <Pencil size={16} />}
          </button>
        </div>
        {editMeta ? (
          <div className="mt-3 space-y-2">
            <textarea aria-label="Meta grande" className="w-full rounded-2xl border-0 bg-[#000]/10 p-3 text-lg font-bold text-[#000] outline-none" rows={3} value={area.meta} onChange={(e) => patch((a) => ({ ...a, meta: e.target.value }))} />
            <textarea aria-label="Detalhe da meta" className="w-full rounded-2xl border-0 bg-[#000]/10 p-3 text-sm font-semibold text-[#000] outline-none" rows={2} value={area.detalhe} onChange={(e) => patch((a) => ({ ...a, detalhe: e.target.value }))} />
          </div>
        ) : (
          <>
            <p className="bn-title mt-3 text-[clamp(24px,3vw,40px)]">{area.meta}</p>
            {area.detalhe && <p className="mt-2 text-sm font-bold text-[#000]/70">{area.detalhe}</p>}
          </>
        )}
      </div>

      {area.id === "stefanini" && <Stefanini {...p} />}
      {area.id === "dinheiro" && <Dinheiro {...p} />}
      {area.id === "corpo" && <Corpo {...p} />}
      {area.id === "voce" && <Voce {...p} />}

      <Habitos area={area} patch={patch} />
      <Acoes area={area} patch={patch} p={p} />
      <Numeros area={area} patch={patch} />
      {(area.extras ?? []).map((sub) => (
        <Extra key={sub.id} area={area} sub={sub} p={p} />
      ))}
    </div>
  );
}

/* ---------- metas extras dentro da área (pets, idiomas): mesmo 3x3, na mesma fonte de hábitos e tarefas ---------- */
type AreaPatch = (fn: (a: Area) => Area) => void;
/** patch de uma meta extra no formato de área, para reaproveitar hábitos e ações */
export function subPatch(store: MetasStore, area: Area, subId: string): AreaPatch {
  return (fn) =>
    store.patchExtra(area.id, subId, (sub) => {
      const r = fn({ ...area, nome: sub.nome, meta: sub.meta, habitos: sub.habitos, acoes: sub.acoes });
      return { ...sub, meta: r.meta, habitos: r.habitos, acoes: r.acoes };
    });
}
export function todasAcoes(store: MetasStore) {
  return store.areas.flatMap((a) => [
    ...a.acoes.map((ac) => ({ a, ac, patch: ((fn) => store.patchArea(a.id, fn)) as AreaPatch })),
    ...(a.extras ?? []).flatMap((sub) => sub.acoes.map((ac) => ({ a, ac, patch: subPatch(store, a, sub.id) }))),
  ]);
}

function Extra({ area, sub, p }: { area: Area; sub: Submeta; p: MetasProps }) {
  const patch = subPatch(p.store, area, sub.id);
  const pseudo: Area = { ...area, nome: sub.nome, meta: sub.meta, habitos: sub.habitos, acoes: sub.acoes };
  const [edit, setEdit] = useState(false);
  return (
    <section className="space-y-4 rounded-[28px] border border-[#262626] p-3 sm:p-4" aria-label={`Meta ${sub.nome}`}>
      <div className="bn-card p-5" style={{ background: `linear-gradient(135deg, ${area.cor}33, #121212 70%)` }}>
        <div className="flex items-start justify-between gap-3">
          <span className="inline-flex items-center rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#000]" style={{ background: area.cor }}>
            Meta · {sub.nome}
          </span>
          <button type="button" onClick={() => setEdit((v) => !v)} className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#262626] text-[#c9c9c4]" aria-label={`Editar meta ${sub.nome}`}>
            {edit ? <X size={16} /> : <Pencil size={16} />}
          </button>
        </div>
        {edit ? (
          <textarea aria-label={`Texto da meta ${sub.nome}`} rows={3} className="mt-3 w-full rounded-2xl border border-[#262626] bg-[#0d0d0d] p-3 text-base font-bold text-[#f4f4f0] outline-none" value={sub.meta} onChange={(e) => p.store.patchExtra(area.id, sub.id, (x) => ({ ...x, meta: e.target.value }))} />
        ) : (
          <p className="bn-title mt-3 text-[clamp(20px,2.4vw,30px)] text-[#f4f4f0]">{sub.meta}</p>
        )}
      </div>
      {sub.idiomas && <Idiomas area={area} sub={sub} store={p.store} />}
      {sub.racao && <RacaoView area={area} sub={sub} p={p} />}
      <Habitos area={pseudo} patch={patch} />
      <Acoes area={pseudo} patch={patch} p={p} />
    </section>
  );
}

/* ---------- ração: estoque que diminui sozinho pelo consumo diário ---------- */
const diasEntre = (a: string, b: string) => Math.round((Date.parse(b + "T12:00:00") - Date.parse(a + "T12:00:00")) / 864e5);
export function racaoHoje(r: Racao, hoje = ymd()) {
  const resta = Math.max(0, r.estoqueG - r.consumoDiaG * Math.max(0, diasEntre(r.em, hoje)));
  const dias = r.consumoDiaG > 0 ? Math.floor(resta / r.consumoDiaG) : null;
  const acaba = dias != null ? ymd(new Date(Date.now() + dias * 864e5)) : null;
  return { resta, dias, acaba };
}
function RacaoView({ area, sub, p }: { area: Area; sub: Submeta; p: MetasProps }) {
  const hoje = ymd();
  const set = (i: number, patch: Partial<Racao>) => p.store.patchExtra(area.id, sub.id, (x) => ({ ...x, racao: (x.racao ?? []).map((r, k) => (k === i ? { ...r, ...patch } : r)) }));
  const [compra, setCompra] = useState<Record<number, string>>({});
  const tarefaCompra = (r: Racao, acaba: string | null) => {
    const texto = `Comprar ração do ${r.pet}`;
    const ja = p.tasks.find((t) => !t.done && t.text === texto);
    if (ja) return;
    const due = acaba ? ymd(new Date(Math.max(Date.now(), Date.parse(acaba + "T12:00:00") - 2 * 864e5))) : hoje;
    p.setTasks((l) => [...l, { id: nextTaskId(l), text: texto, done: false, group: "pessoal", due, prio: "alta", createdAt: new Date().toISOString(), desc: `Metas 2027 · ${sub.nome}` }]);
  };
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {(sub.racao ?? []).map((r, i) => {
        const h = racaoHoje(r, hoje);
        const baixo = h.dias != null && h.dias <= r.avisoDias;
        const temTarefa = p.tasks.some((t) => !t.done && t.text === `Comprar ração do ${r.pet}`);
        return (
          <div key={r.pet + i} className={cn("bn-card space-y-3 p-4", baixo && "ring-2 ring-[#ff4fa3]")} data-testid="racao">
            <div className="flex items-end justify-between gap-2">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#8a8a85]">Ração · {r.pet}</p>
                <p className="bn-big mt-1" style={{ fontSize: 48 }}>
                  {h.dias ?? "—"}
                  <span className="ml-1 text-base tracking-normal text-[#8a8a85]">dias</span>
                </p>
              </div>
              <p className="text-right text-xs font-bold text-[#8a8a85]">
                {(h.resta / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 2 })} kg restantes
                <br />
                {h.acaba && h.dias ? `acaba ~${fmtData(h.acaba)}` : "sem estoque registrado"}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <NumInput label="Consumo por dia (g)" value={r.consumoDiaG} onChange={(v) => set(i, { consumoDiaG: v ?? 0 })} />
              <NumInput label="Avisar com (dias)" value={r.avisoDias} onChange={(v) => set(i, { avisoDias: v ?? 0 })} />
            </div>
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                const kg = Number(String(compra[i] ?? "").replace(",", "."));
                if (!kg) return;
                set(i, { estoqueG: Math.round(h.resta + kg * 1000), em: hoje });
                setCompra((c) => ({ ...c, [i]: "" }));
              }}
            >
              <input aria-label={`Comprei ração do ${r.pet} (kg)`} inputMode="decimal" placeholder="Comprei … kg" className="h-10 min-w-0 flex-1 rounded-2xl border border-[#262626] bg-[#0d0d0d] px-3 text-sm font-bold text-[#f4f4f0] outline-none placeholder:text-[#5a5a56]" value={compra[i] ?? ""} onChange={(e) => setCompra((c) => ({ ...c, [i]: e.target.value }))} />
              <button type="submit" className="rounded-full px-4 text-[11px] font-extrabold uppercase tracking-[0.1em] text-[#000]" style={{ background: area.cor }}>
                Registrar
              </button>
            </form>
            <button type="button" disabled={temTarefa} onClick={() => tarefaCompra(r, h.acaba)} className="inline-flex items-center gap-1 rounded-full border border-[#262626] px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.1em] text-[#c9c9c4] hover:text-[#f4f4f0] disabled:opacity-60">
              <ListTodo size={12} /> {temTarefa ? "Compra já está nas Tarefas" : "Criar tarefa de compra"}
            </button>
          </div>
        );
      })}
    </div>
  );
}

/* ---------- idiomas: baseline, alvo e nota mensal com histórico ---------- */
function Idiomas({ area, sub, store }: { area: Area; sub: Submeta; store: MetasStore }) {
  const mesAtual = ymd().slice(0, 7);
  const setIdioma = (id: string, fn: (i: Idioma) => Idioma) => store.patchExtra(area.id, sub.id, (x) => ({ ...x, idiomas: (x.idiomas ?? []).map((i) => (i.id === id ? fn(i) : i)) }));
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {(sub.idiomas ?? []).map((idi) => {
        const ultima = [...idi.notas].sort((a, b) => b.mes.localeCompare(a.mes))[0];
        const atual = ultima?.nota ?? idi.baseline;
        const doMes = idi.notas.find((n) => n.mes === mesAtual);
        const prog = idi.alvo > idi.baseline ? pct(atual - idi.baseline, idi.alvo - idi.baseline) : 0;
        return (
          <div key={idi.id} className="bn-card space-y-3 p-4" data-testid={`idioma-${idi.id}`}>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#8a8a85]">{idi.nome}</p>
            <Trio cor={area.cor} itens={[["Baseline", String(idi.baseline).replace(".", ",")], ["Nota atual", String(atual).replace(".", ",")], ["Meta dez/27", String(idi.alvo).replace(".", ",")]]} />
            <div className="h-3 rounded-full bg-[#1e1e1e]">
              <i className="block h-full rounded-full" style={{ width: `${prog}%`, background: GRADIENTE }} />
            </div>
            <label className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.1em] text-[#8a8a85]">
              Nota de {mesAtual.split("-").reverse().join("/")}
              <input
                type="number"
                min={0}
                max={10}
                step={0.5}
                aria-label={`Nota de ${idi.nome} neste mês`}
                className="h-9 w-20 rounded-xl border border-[#262626] bg-[#0d0d0d] px-2 text-sm font-bold text-[#f4f4f0]"
                value={doMes?.nota ?? ""}
                onChange={(e) => {
                  const v = e.target.value === "" ? null : Math.max(0, Math.min(10, Number(e.target.value)));
                  setIdioma(idi.id, (i) => ({ ...i, notas: v == null ? i.notas.filter((n) => n.mes !== mesAtual) : [...i.notas.filter((n) => n.mes !== mesAtual), { mes: mesAtual, nota: v }] }));
                }}
              />
            </label>
            <div className="flex flex-wrap gap-1.5">
              {[...idi.notas].sort((a, b) => a.mes.localeCompare(b.mes)).map((n) => (
                <span key={n.mes} className="rounded-full border border-[#262626] px-2 py-0.5 text-[11px] font-bold text-[#c9c9c4]">
                  {NOME_MES[Number(n.mes.slice(5)) - 1]}: {String(n.nota).replace(".", ",")}
                </span>
              ))}
              {idi.notas.length === 0 && <span className="text-xs font-semibold text-[#5a5a56]">Sem notas mensais ainda: a primeira reavaliação é no fim de janeiro.</span>}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <NumInput label="Baseline" value={idi.baseline} step={0.5} onChange={(v) => setIdioma(idi.id, (i) => ({ ...i, baseline: v ?? 0 }))} />
              <NumInput label="Meta" value={idi.alvo} step={0.5} onChange={(v) => setIdioma(idi.id, (i) => ({ ...i, alvo: v ?? 0 }))} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Conectado({ de, onAbrir }: { de: string; onAbrir: () => void }) {
  return (
    <button type="button" onClick={onAbrir} className="inline-flex items-center gap-1 rounded-full border border-[#262626] bg-[#121212] px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.1em] text-[#c9c9c4] hover:text-[#f4f4f0]">
      Do {de} <ArrowUpRight size={13} />
    </button>
  );
}

function NumInput({ label, value, onChange, step = 1, prefix }: { label: string; value: number | null; onChange: (v: number | null) => void; step?: number; prefix?: string }) {
  return (
    <label className="block">
      <span className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#8a8a85]">{label}</span>
      <span className="mt-1 flex items-center gap-2 rounded-2xl border border-[#262626] bg-[#0d0d0d] px-3">
        {prefix && <span className="text-sm font-bold text-[#8a8a85]">{prefix}</span>}
        <input
          type="number"
          inputMode="decimal"
          step={step}
          className="h-11 w-full min-w-0 bg-transparent text-base font-bold text-[#f4f4f0] outline-none"
          value={value ?? ""}
          placeholder="não definida"
          onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))}
        />
      </span>
    </label>
  );
}

function Stefanini(p: MetasProps & { cx: Conexoes }) {
  const { cx, store, crm } = p;
  const c = { ...store.config, stefaniniOficial: metaOficial(store, crm).valor };
  const fonte = metaOficial(store, crm).fonte;
  const set = (patch: Partial<typeof c>) => {
    if ("stefaniniOficial" in patch) salvarOficial(store, crm, patch.stefaniniOficial ?? null);
    else store.setConfig({ ...store.config, ...patch });
  };
  return (
    <section className="space-y-3">
      <BentoTitle color={BN.lilas} action={<Conectado de="CRM Stefanini" onAbrir={() => p.go("stefanini3")} />}>
        Vendas 2027
      </BentoTitle>
      <div className="grid gap-3 md:grid-cols-2">
        <ProgressCard label="Meta pessoal" caption={curto(c.stefaniniPessoal)} pct={pct(cx.vendido, c.stefaniniPessoal)} inside={curto(cx.vendido)} footer={`Vendido: ${moeda.format(cx.vendido)} · oportunidades ganhas em ${ANO} no CRM`} />
        <ProgressCard
          label="Meta oficial Stefanini"
          caption={c.stefaniniOficial ? curto(c.stefaniniOficial) : "sai no kickoff"}
          pct={c.stefaniniOficial ? pct(cx.vendido, c.stefaniniOficial) : 0}
          inside={c.stefaniniOficial ? curto(cx.vendido) : undefined}
          footer={c.stefaniniOficial ? `Falta ${moeda.format(Math.max(0, c.stefaniniOficial - cx.vendido))}` : "Registre abaixo quando souber (2026 foi R$ 8 mi)"}
        />
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <Trio cor={BN.lilas} itens={[["Vendido", curto(cx.vendido)], ["Meta pessoal", curto(c.stefaniniPessoal)], ["Falta", curto(Math.max(0, c.stefaniniPessoal - cx.vendido))]]} />
        <Trio cor={BN.rosa} itens={[["Vendido", curto(cx.vendido)], ["Meta oficial", c.stefaniniOficial ? curto(c.stefaniniOficial) : "—"], ["Falta", c.stefaniniOficial ? curto(Math.max(0, c.stefaniniOficial - cx.vendido)) : "—"]]} />
      </div>
      <p className="text-xs font-semibold text-[#8a8a85]">
        {fonte === "crm" ? "A meta oficial é a mesma do Planejamento do CRM Stefanini: mudar aqui muda lá." : "O Planejamento do CRM ainda está em 2026; a meta oficial fica aqui e você pode lançá-la no Planejamento quando virar para 2027."}
      </p>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Oportunidades abertas" value={cx.abertas.length} color={BN.lilas} minH={140} />
        <Stat label="Pipeline aberto" value={curto(cx.pipeline)} money color={BN.lilas} minH={140} />
        <div className="col-span-2 grid grid-cols-2 gap-3 bn-card p-4">
          <NumInput label="Meta pessoal (R$)" value={c.stefaniniPessoal} onChange={(v) => set({ stefaniniPessoal: v ?? 0 })} step={1000000} />
          <NumInput label="Meta oficial (R$)" value={c.stefaniniOficial} onChange={(v) => set({ stefaniniOficial: v })} step={1000000} />
        </div>
      </div>
    </section>
  );
}

function Dinheiro(p: MetasProps & { cx: Conexoes }) {
  const { cx, store } = p;
  const c = store.config;
  const ir = () => p.go("cofrinho");
  return (
    <section className="space-y-3">
      <BentoTitle color={BN.amarelo} action={<Conectado de="Cofrinho" onAbrir={ir} />}>
        Consignado e dívidas
      </BentoTitle>
      <div className="grid gap-3 md:grid-cols-2">
        {cx.cons && cx.consignado ? (
          <ProgressCard
            label="Metade do consignado até a virada"
            caption={`${cx.cons.settledN} de ${c.consignadoMeta} parcelas`}
            pct={pct(cx.cons.settledN, c.consignadoMeta)}
            inside={`${cx.cons.settledN}/${c.consignadoMeta}`}
            footer={`Saldo devedor ${moeda.format(cx.cons.balance)} · ${cx.cons.remainingN} parcelas restantes${cx.cons.next ? ` · próxima ${fmtData(cx.cons.next.due)}` : ""}`}
          />
        ) : (
          <div className="bn-card flex flex-col justify-between gap-3 p-5" style={{ minHeight: 168 }}>
            <p className="text-[13px] font-bold text-[#c9c9c4]">Consignado</p>
            <p className="bn-title text-[clamp(20px,2.4vw,30px)]">Ainda não está no Cofrinho</p>
            <p className="text-[13px] font-semibold text-[#8a8a85]">
              Cadastre em Cofrinho &gt; Dívidas: {c.consignadoTotal} × {moeda2.format(c.consignadoParcela)}, 1ª em 27/03/2027. O progresso aparece aqui sozinho.
            </p>
            <button type="button" onClick={ir} className="w-fit rounded-full px-4 py-2 text-[12px] font-extrabold uppercase tracking-[0.1em] text-[#000]" style={{ background: BN.amarelo }}>
              Abrir o Cofrinho
            </button>
          </div>
        )}
        <Stat label="Devendo fora o consignado" value={curto(cx.devendoFora)} money color={cx.devendoFora > 0 ? BN.rosa : BN.verde} hint={cx.outras.map((x) => x.d.name).join(" · ") || "meta: chegar a zero até dez/2027"} />
      </div>
      {cx.cons && <Trio cor={BN.amarelo} itens={[["Parcelas pagas", String(cx.cons.settledN)], ["Meta na virada", String(c.consignadoMeta)], ["Faltam", String(Math.max(0, c.consignadoMeta - cx.cons.settledN))]]} />}
      <div className="grid grid-cols-2 gap-3">
        <Stat label="Contas pendentes (até este mês)" value={cx.pendentes.length} color={cx.pendentes.length ? BN.rosa : BN.verde} minH={140} hint={cx.pendentes.length ? curto(cx.pendentes.reduce((s, b) => s + b.amount, 0)) : "tudo pago"} onClick={ir} />
        <Stat label="Assinaturas por mês" value={curto(cx.subsMes)} money color={BN.amarelo} minH={140} hint={`${cx.subsAtivas.length} ativas · ${curto(cx.subsMes * 12)}/ano`} onClick={ir} />
      </div>
      <BentoTitle color={BN.amarelo}>Metas de dinheiro</BentoTitle>
      {cx.metasDinheiro.length === 0 ? (
        <Vazio>Nenhuma meta no Cofrinho ainda. Crie Carro, Praia dez/2027 e Reserva em Cofrinho &gt; Metas.</Vazio>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {cx.metasDinheiro.map(({ g, i }) => (
            <ProgressCard key={g.id} label={g.name} caption={curto(g.target)} pct={i.pct} inside={curto(g.saved)} footer={i.mensal ? `Guardar ${moeda.format(i.mensal)}/mês até ${fmtData(g.deadline)}` : `Faltam ${moeda.format(i.restante)}`} />
          ))}
        </div>
      )}
    </section>
  );
}

function Corpo(p: MetasProps & { cx: Conexoes }) {
  const { cx, store, jornada } = p;
  const c = store.config;
  const hoje = ymd();
  const sem = semana().map(ymd);
  const treinosSemana = jornada.treinos.filter((t) => sem.includes(t.date));
  const set = (id: string, patch: Partial<(typeof store.provas)[number]>) => store.setProvas((l) => l.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  const proxima = store.provas.filter((x) => !x.feita && x.data && x.data >= hoje).sort((a, b) => (a.data ?? "").localeCompare(b.data ?? ""))[0];
  return (
    <section className="space-y-3">
      <BentoTitle color={BN.verde} action={<Conectado de="Jornada" onAbrir={() => p.go("jornada")} />}>
        Peso, treino e água
      </BentoTitle>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Peso atual" value={`${cx.pesoAtual.toLocaleString("pt-BR")}`} color={BN.verde} hint={`kg · meta ${c.pesoMeta} kg (registre no check-in)`} />
        <Stat label="Treinos nesta semana" value={treinosSemana.length} color={BN.verde} hint="meta: jiu seg/qua/sex · academia ter/qui/sáb" />
        <Stat label="Treinos no ano" value={cx.treinosAno.length} color={BN.verde} hint={`${cx.treinosAno.filter((t) => t.tipo === "jiujitsu").length} de jiu-jitsu`} />
        <Stat label="Água hoje" value={`${(jornada.aguaHoje / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} L`} color={BN.lilas} hint={`meta ${(jornada.cfg.metaMl / 1000).toLocaleString("pt-BR")} L`} />
      </div>
      <Trio cor={BN.verde} itens={[["Peso atual", `${cx.pesoAtual.toLocaleString("pt-BR")} kg`], ["Meta", `${c.pesoMeta} kg`], ["Falta", `${Math.max(0, cx.pesoAtual - c.pesoMeta).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} kg`]]} />
      <Trio cor={BN.verde} itens={[["Provas feitas", String(cx.provasFeitas.length)], ["Meta", String(c.provasJiu + c.provasCorrida)], ["Faltam", String(Math.max(0, c.provasJiu + c.provasCorrida - cx.provasFeitas.length))]]} />
      <BentoTitle color={BN.verde} action={<span className="text-[13px] font-bold text-[#8a8a85]">{proxima ? `Próxima: ${proxima.nome} · ${fmtData(proxima.data)}` : "Nenhuma prova com data"}</span>}>
        Calendário de provas
      </BentoTitle>
      <div className="grid gap-2 md:grid-cols-2">
        {store.provas.map((x) => (
          <div key={x.id} className={cn("bn-card flex flex-wrap items-center gap-2 p-3", x.feita && "opacity-70")}>
            <span className="rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#000]" style={{ background: x.tipo === "jiujitsu" ? BN.verde : x.tipo === "corrida" ? BN.lilas : BN.amarelo }}>
              {x.tipo === "jiujitsu" ? "Jiu" : x.tipo === "corrida" ? "Corrida" : "Kart"}
            </span>
            <input aria-label="Nome da prova" className="min-w-0 flex-1 bg-transparent text-sm font-bold text-[#f4f4f0] outline-none" value={x.nome} onChange={(e) => set(x.id, { nome: e.target.value })} />
            <input aria-label="Data da prova" type="date" className="h-9 rounded-xl border border-[#262626] bg-[#0d0d0d] px-2 text-xs font-bold text-[#f4f4f0]" value={x.data ?? ""} onChange={(e) => set(x.id, { data: e.target.value || undefined })} />
            <Toggle on={x.inscrito} onClick={() => set(x.id, { inscrito: !x.inscrito })} label="Inscrito" />
            <Toggle on={x.feita} onClick={() => set(x.id, { feita: !x.feita })} label="Feita" />
            {x.feita && <input aria-label="Resultado" placeholder="Resultado / medalha" className="w-full rounded-xl border border-[#262626] bg-[#0d0d0d] px-3 py-2 text-xs font-semibold text-[#f4f4f0]" value={x.resultado ?? ""} onChange={(e) => set(x.id, { resultado: e.target.value })} />}
          </div>
        ))}
      </div>
      <button type="button" onClick={() => store.setProvas((l) => [...l, { id: uid(), tipo: "corrida", nome: "Nova prova", inscrito: false, feita: false }])} className="inline-flex items-center gap-2 rounded-full border border-[#262626] px-4 py-2 text-[12px] font-extrabold uppercase tracking-[0.1em] text-[#c9c9c4] hover:text-[#f4f4f0]">
        <Plus size={14} /> Adicionar prova
      </button>
    </section>
  );
}

function Voce(p: MetasProps & { cx: Conexoes }) {
  const { store } = p;
  const mes = ymd().slice(0, 7);
  const cartasMes = store.checkins.filter((c) => c.date.slice(0, 7) === mes).reduce((s, c) => s + (c.cartas ?? 0), 0);
  const fam = store.checkins.filter((c) => c.familia).slice(-6);
  const set = (m: string, patch: Partial<(typeof store.experiencias)[number]>) => store.setExperiencias((l) => l.map((x) => (x.mes === m ? { ...x, ...patch } : x)));
  return (
    <section className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <Stat label="Cartinha neste mês" value={moeda.format(cartasMes)} money color={cartasMes > store.config.cartasTeto ? BN.rosa : BN.verde} hint={`teto ${moeda.format(store.config.cartasTeto)} em avulsas (some nos check-ins)`} />
        <Stat label="Família: fui menos abusado?" value={fam.filter((c) => c.familia === "menos").length + "/" + fam.length} color={BN.rosa} hint="últimos check-ins respondidos" />
      </div>
      <Trio cor={BN.rosa} itens={[["Feitas", String(store.experiencias.filter((e) => e.feita).length)], ["Meta", "12"], ["Faltam", String(12 - store.experiencias.filter((e) => e.feita).length)]]} />
      <BentoTitle color={BN.rosa} action={<span className="text-[13px] font-bold text-[#8a8a85]">{store.experiencias.filter((e) => e.feita).length}/12 feitas</span>}>
        Uma experiência por mês
      </BentoTitle>
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {store.experiencias.map((e, i) => (
          <div key={e.mes} className={cn("bn-card flex items-center gap-2 p-3", e.mes === mes && "ring-2 ring-[#ff4fa3]")}>
            <span className="w-9 shrink-0 text-[11px] font-extrabold uppercase tracking-[0.1em] text-[#8a8a85]">{NOME_MES[i]}</span>
            <input aria-label={`Experiência de ${NOME_MES[i]}`} placeholder="planejar com a Lola…" className="min-w-0 flex-1 bg-transparent text-sm font-bold text-[#f4f4f0] outline-none placeholder:text-[#5a5a56]" value={e.texto} onChange={(ev) => set(e.mes, { texto: ev.target.value })} />
            <Toggle on={e.feita} onClick={() => set(e.mes, { feita: !e.feita })} label="Feita" />
          </div>
        ))}
      </div>
    </section>
  );
}

function Toggle({ on, onClick, label }: { on: boolean; onClick: () => void; label: string }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={cn("inline-flex h-8 items-center gap-1 rounded-full px-3 text-[11px] font-extrabold uppercase tracking-[0.08em]", on ? "bg-[#f4f4f0] text-[#000]" : "border border-[#262626] text-[#8a8a85]")}>
      {on && <Check size={12} />} {label}
    </button>
  );
}

/* ---------- hábitos: marcação da semana ---------- */
function Habitos({ area, patch }: { area: Area; patch: (fn: (a: Area) => Area) => void }) {
  const dias = semana();
  const hoje = ymd();
  const upd = (id: string, fn: (h: Area["habitos"][number]) => Area["habitos"][number] | null) =>
    patch((a) => ({ ...a, habitos: a.habitos.map((h) => (h.id === id ? fn(h) : h)).filter(Boolean) as Area["habitos"] }));
  return (
    <section className="space-y-3">
      <BentoTitle color={area.cor} action={<span className="text-[13px] font-bold text-[#8a8a85]">marque os dias desta semana</span>}>
        Hábitos
      </BentoTitle>
      <div className="grid gap-3 lg:grid-cols-3">
        {area.habitos.map((h, i) => {
          const naSemana = dias.filter((d) => h.feitos.includes(ymd(d))).length;
          const previstos = h.dias ?? [0, 1, 2, 3, 4, 5, 6];
          return (
            <div key={h.id} className="bn-card flex flex-col gap-3 p-4">
              <div className="flex items-start gap-2">
                <span className="bn-big shrink-0 text-[#f4f4f0]" style={{ fontSize: 34, color: area.cor }}>{i + 1}</span>
                <textarea aria-label={`Hábito ${i + 1}`} rows={3} className="min-w-0 flex-1 resize-none bg-transparent text-sm font-bold text-[#f4f4f0] outline-none" value={h.texto} onChange={(e) => upd(h.id, (x) => ({ ...x, texto: e.target.value }))} />
                <button type="button" aria-label="Remover hábito" onClick={() => upd(h.id, () => null)} className="text-[#5a5a56] hover:text-[#ff4fa3]">
                  <Trash2 size={14} />
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-1" aria-label="Dias previstos">
                <span className="mr-1 text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#5a5a56]">Previsto</span>
                {DIAS.map((dl, k) => {
                  const on = previstos.includes(k);
                  return (
                    <button
                      key={k}
                      type="button"
                      aria-pressed={on}
                      aria-label={`Previsto ${dl}`}
                      onClick={() => upd(h.id, (x) => {
                        const cur = x.dias ?? [0, 1, 2, 3, 4, 5, 6];
                        const nx = on ? cur.filter((d) => d !== k) : [...cur, k].sort();
                        return { ...x, dias: nx.length === 7 ? undefined : nx.length ? nx : cur };
                      })}
                      className={cn("h-5 w-5 rounded-md text-[9px] font-extrabold", on ? "bg-[#262626] text-[#f4f4f0]" : "text-[#5a5a56]")}
                    >
                      {dl}
                    </button>
                  );
                })}
              </div>
              <div className="mt-auto flex items-center justify-between gap-2">
                <div className="flex gap-1">
                  {dias.map((d, k) => {
                    const key = ymd(d);
                    const on = h.feitos.includes(key);
                    const folga = !previstos.includes(k);
                    return (
                      <button
                        key={key}
                        type="button"
                        aria-label={`${h.texto.slice(0, 30)} em ${key}`}
                        aria-pressed={on}
                        disabled={key > hoje}
                        onClick={() => upd(h.id, (x) => ({ ...x, feitos: on ? x.feitos.filter((f) => f !== key) : [...x.feitos, key] }))}
                        title={folga ? "Dia de folga deste hábito (marcar conta do mesmo jeito)" : undefined}
                        className={cn("flex h-8 w-8 items-center justify-center rounded-full text-[11px] font-extrabold disabled:opacity-30", on ? "text-[#000]" : "border border-[#262626] text-[#8a8a85]", folga && !on && "border-dashed opacity-40", key === hoje && !on && !folga && "border-[#f4f4f0] text-[#f4f4f0]")}
                        style={on ? { background: area.cor } : undefined}
                      >
                        {DIAS[k]}
                      </button>
                    );
                  })}
                </div>
                <span className="text-[12px] font-extrabold text-[#8a8a85]">
                  {naSemana}/{previstos.length}
                </span>
              </div>
            </div>
          );
        })}
      </div>
      <button type="button" onClick={() => patch((a) => ({ ...a, habitos: [...a.habitos, { id: uid(), texto: "Novo hábito", feitos: [] }] }))} className="inline-flex items-center gap-2 rounded-full border border-[#262626] px-4 py-2 text-[12px] font-extrabold uppercase tracking-[0.1em] text-[#c9c9c4] hover:text-[#f4f4f0]">
        <Plus size={14} /> Adicionar hábito
      </button>
    </section>
  );
}

/* ---------- ações: viram tarefa quando têm prazo (a tarefa passa a ser a fonte) ---------- */
function acaoView(ac: Acao, tasks: Task[]) {
  const t = ac.taskId != null ? tasks.find((x) => x.id === ac.taskId) : undefined;
  return t ? { texto: t.text, due: t.due, done: t.done, tarefa: true } : { texto: ac.texto, due: ac.due, done: ac.done, tarefa: false };
}

function AcaoLinha({ area, acao, p, compacta, patch }: { area: Area; acao: Acao; p: MetasProps; compacta?: boolean; patch: AreaPatch }) {
  const v = acaoView(acao, p.tasks);
  const patchAcao = (fn: (a: Acao) => Acao | null) => patch((a) => ({ ...a, acoes: a.acoes.map((x) => (x.id === acao.id ? fn(x) : x)).filter(Boolean) as Acao[] }));
  const toggle = () => {
    if (v.tarefa) p.setTasks((l) => l.map((t) => (t.id === acao.taskId ? (t.done ? { ...t, done: false, doneAt: undefined } : { ...t, done: true, doneAt: new Date().toISOString() }) : t)));
    else patchAcao((a) => ({ ...a, done: !a.done }));
  };
  const virarTarefa = () => {
    const due = acao.due || ymd(new Date(Date.now() + 7 * 864e5));
    const t: Task = { id: nextTaskId(p.tasks), text: acao.texto.trim() || "Ação das metas", done: false, group: GRUPO[area.id], due, prio: "media", createdAt: new Date().toISOString(), desc: `Metas 2027 · ${area.nome}` };
    p.setTasks((l) => [...l, t]);
    patchAcao((a) => ({ ...a, taskId: t.id, due }));
  };
  return (
    <div className="bn-card flex flex-wrap items-center gap-2 p-3">
      <button type="button" aria-label={`${v.done ? "Reabrir" : "Concluir"} ${v.texto}`} onClick={toggle} className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded-full", v.done ? "text-[#000]" : "border-2 border-[#3a3a3a]")} style={v.done ? { background: area.cor } : undefined}>
        {v.done && <Check size={14} />}
      </button>
      {compacta && <i className="h-2 w-2 shrink-0 rounded-full" style={{ background: area.cor }} title={area.nome} />}
      {v.tarefa || compacta ? (
        <span className={cn("min-w-0 flex-1 text-sm font-bold", v.done ? "text-[#5a5a56] line-through" : "text-[#f4f4f0]")}>{v.texto}</span>
      ) : (
        <input aria-label="Texto da ação" className={cn("min-w-0 flex-1 bg-transparent text-sm font-bold outline-none", v.done ? "text-[#5a5a56] line-through" : "text-[#f4f4f0]")} value={acao.texto} onChange={(e) => patchAcao((a) => ({ ...a, texto: e.target.value }))} />
      )}
      {!v.tarefa && !compacta && <input aria-label="Prazo da ação" type="date" className="h-8 rounded-xl border border-[#262626] bg-[#0d0d0d] px-2 text-xs font-bold text-[#f4f4f0]" value={acao.due ?? ""} onChange={(e) => patchAcao((a) => ({ ...a, due: e.target.value || undefined }))} />}
      {(v.tarefa || compacta) && <span className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-[#8a8a85]">{fmtData(v.due)}</span>}
      {v.tarefa ? (
        <button type="button" onClick={() => p.go("diario")} className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#000]" style={{ background: area.cor }} title="Esta ação é uma tarefa: o que mudar lá aparece aqui">
          <ListTodo size={12} /> Tarefa
        </button>
      ) : (
        !compacta &&
        !v.done && (
          <button type="button" onClick={virarTarefa} className="inline-flex items-center gap-1 rounded-full border border-[#262626] px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#c9c9c4] hover:text-[#f4f4f0]">
            <ListTodo size={12} /> Virar tarefa
          </button>
        )
      )}
      {!compacta && (
        <button type="button" aria-label="Remover ação" onClick={() => patchAcao(() => null)} className="text-[#5a5a56] hover:text-[#ff4fa3]" title={v.tarefa ? "Remove só daqui; a tarefa continua no menu Tarefas" : undefined}>
          <Trash2 size={14} />
        </button>
      )}
    </div>
  );
}

function Acoes({ area, patch, p }: { area: Area; patch: AreaPatch; p: MetasProps }) {
  const feitas = area.acoes.filter((a) => acaoView(a, p.tasks).done).length;
  return (
    <section className="space-y-3">
      <BentoTitle color={area.cor} action={<span className="text-[13px] font-bold text-[#8a8a85]">{feitas}/{area.acoes.length} feitas</span>}>
        Ações imediatas
      </BentoTitle>
      <div className="grid gap-2">
        {area.acoes.map((ac) => (
          <AcaoLinha key={ac.id} area={area} acao={ac} p={p} patch={patch} />
        ))}
      </div>
      <button type="button" onClick={() => patch((a) => ({ ...a, acoes: [...a.acoes, { id: uid(), texto: "", done: false }] }))} className="inline-flex items-center gap-2 rounded-full border border-[#262626] px-4 py-2 text-[12px] font-extrabold uppercase tracking-[0.1em] text-[#c9c9c4] hover:text-[#f4f4f0]">
        <Plus size={14} /> Adicionar ação
      </button>
    </section>
  );
}

/* ---------- números acompanhados à mão ---------- */
function Numeros({ area, patch }: { area: Area; patch: (fn: (a: Area) => Area) => void }) {
  const upd = (id: string, fn: (n: Numero) => Numero | null) => patch((a) => ({ ...a, numeros: a.numeros.map((n) => (n.id === id ? fn(n) : n)).filter(Boolean) as Numero[] }));
  return (
    <section className="space-y-3">
      <BentoTitle color={area.cor} action={<span className="text-[13px] font-bold text-[#8a8a85]">o que não vem de outro menu</span>}>
        Meus números
      </BentoTitle>
      {area.numeros.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {area.numeros.map((n) => (
            <div key={n.id} className="bn-card space-y-3 p-4">
              <div className="flex items-center gap-2">
                <input aria-label="Nome do número" className="min-w-0 flex-1 bg-transparent text-[13px] font-bold text-[#c9c9c4] outline-none" value={n.label} onChange={(e) => upd(n.id, (x) => ({ ...x, label: e.target.value }))} />
                <button type="button" aria-label="Remover número" onClick={() => upd(n.id, () => null)} className="text-[#5a5a56] hover:text-[#ff4fa3]">
                  <Trash2 size={14} />
                </button>
              </div>
              <div className="flex items-end gap-2">
                <span className="bn-big" style={{ fontSize: 56 }}>{n.atual}</span>
                <span className="pb-1 text-sm font-bold text-[#8a8a85]">/ {n.alvo} {n.unidade}</span>
              </div>
              <div className="h-3 rounded-full bg-[#1e1e1e]">
                <i className="block h-full rounded-full" style={{ width: `${pct(n.atual, n.alvo)}%`, background: GRADIENTE }} />
              </div>
              <div className="flex items-center gap-2">
                <button type="button" aria-label={`Menos 1 em ${n.label}`} onClick={() => upd(n.id, (x) => ({ ...x, atual: Math.max(0, x.atual - 1) }))} className="h-9 w-9 rounded-full border border-[#262626] font-extrabold text-[#f4f4f0]">−</button>
                <button type="button" aria-label={`Mais 1 em ${n.label}`} onClick={() => upd(n.id, (x) => ({ ...x, atual: x.atual + 1 }))} className="h-9 w-9 rounded-full font-extrabold text-[#000]" style={{ background: area.cor }}>+</button>
                <label className="ml-auto flex items-center gap-1 text-[11px] font-bold text-[#8a8a85]">
                  alvo
                  <input type="number" aria-label={`Alvo de ${n.label}`} className="h-8 w-16 rounded-lg border border-[#262626] bg-[#0d0d0d] px-2 text-xs font-bold text-[#f4f4f0]" value={n.alvo} onChange={(e) => upd(n.id, (x) => ({ ...x, alvo: Number(e.target.value) || 0 }))} />
                </label>
              </div>
            </div>
          ))}
        </div>
      )}
      <button type="button" onClick={() => patch((a) => ({ ...a, numeros: [...a.numeros, { id: uid(), label: "Novo número", atual: 0, alvo: 10 }] }))} className="inline-flex items-center gap-2 rounded-full border border-[#262626] px-4 py-2 text-[12px] font-extrabold uppercase tracking-[0.1em] text-[#c9c9c4] hover:text-[#f4f4f0]">
        <Plus size={14} /> Adicionar número
      </button>
    </section>
  );
}

/* ======================= planejamento do mês ======================= */
function Mes({ store }: { store: MetasStore }) {
  const atual = ymd().slice(0, 7);
  const [mes, setMes] = useState(MESES.includes(atual) ? atual : MESES[0]);
  const plano = store.planos[mes] ?? { foco: "", itens: [], notas: "" };
  const set = (patch: Partial<typeof plano>) => store.setPlanos((all) => ({ ...all, [mes]: { ...plano, ...patch } }));
  const exp = store.experiencias.find((e) => e.mes === mes);
  const [novo, setNovo] = useState("");
  const feitos = plano.itens.filter((i) => i.done).length;
  return (
    <div className="space-y-5">
      <div className="flex gap-1 overflow-x-auto rounded-full border border-[#262626] bg-[#121212] p-1 [scrollbar-width:none]" role="tablist" aria-label="Mês">
        {MESES.map((m, i) => (
          <button key={m} type="button" role="tab" aria-selected={m === mes} onClick={() => setMes(m)} className={cn("min-h-[36px] shrink-0 rounded-full px-3 text-[11px] font-extrabold uppercase tracking-[0.1em]", m === mes ? "bg-[#f4f4f0] text-[#000]" : "text-[#8a8a85]", m === atual && m !== mes && "text-[#ff4fa3]")}>
            {NOME_MES[i]}
          </button>
        ))}
      </div>
      <div className="grid gap-3 lg:grid-cols-3">
        <div className="bn-card bn-fill p-5 lg:col-span-2" style={{ background: BN.lilas }}>
          <span className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#000]/70">Foco do mês</span>
          <textarea aria-label="Foco do mês" rows={2} placeholder="Qual é o foco deste mês?" className="bn-title mt-2 w-full resize-none bg-transparent text-[clamp(22px,2.6vw,34px)] text-[#000] outline-none placeholder:text-[#000]/40" value={plano.foco} onChange={(e) => set({ foco: e.target.value })} />
        </div>
        <div className="bn-card bn-fill p-5" style={{ background: BN.rosa }}>
          <span className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#000]/70">Experiência do mês</span>
          <p className="bn-title mt-2 text-[clamp(20px,2.2vw,28px)]">{exp?.texto || "Planejar com a Lola"}</p>
          <p className="mt-2 text-xs font-bold text-[#000]/70">{exp?.feita ? "Feita ✓" : "Edite na área Você"}</p>
        </div>
      </div>
      <BentoTitle color={BN.lilas} action={<span className="text-[13px] font-bold text-[#8a8a85]">{feitos}/{plano.itens.length} feitos</span>}>
        Plano do mês
      </BentoTitle>
      <div className="grid gap-2">
        {plano.itens.map((it) => (
          <div key={it.id} className="bn-card flex items-center gap-2 p-3">
            <button type="button" aria-label={`${it.done ? "Reabrir" : "Concluir"} ${it.texto}`} onClick={() => set({ itens: plano.itens.map((x) => (x.id === it.id ? { ...x, done: !x.done } : x)) })} className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded-full", it.done ? "bg-[#9b8cff] text-[#000]" : "border-2 border-[#3a3a3a]")}>
              {it.done && <Check size={14} />}
            </button>
            <input aria-label="Item do plano" className={cn("min-w-0 flex-1 bg-transparent text-sm font-bold outline-none", it.done ? "text-[#5a5a56] line-through" : "text-[#f4f4f0]")} value={it.texto} onChange={(e) => set({ itens: plano.itens.map((x) => (x.id === it.id ? { ...x, texto: e.target.value } : x)) })} />
            <button type="button" aria-label="Remover item" onClick={() => set({ itens: plano.itens.filter((x) => x.id !== it.id) })} className="text-[#5a5a56] hover:text-[#ff4fa3]">
              <Trash2 size={14} />
            </button>
          </div>
        ))}
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!novo.trim()) return;
            set({ itens: [...plano.itens, { id: uid(), texto: novo.trim(), done: false }] });
            setNovo("");
          }}
        >
          <input aria-label="Novo item do plano" placeholder="Adicionar ao plano do mês…" className="h-11 min-w-0 flex-1 rounded-2xl border border-[#262626] bg-[#0d0d0d] px-4 text-sm font-bold text-[#f4f4f0] outline-none placeholder:text-[#5a5a56]" value={novo} onChange={(e) => setNovo(e.target.value)} />
          <button type="submit" className="rounded-full px-4 text-[12px] font-extrabold uppercase tracking-[0.1em] text-[#000]" style={{ background: GRADIENTE }}>
            Adicionar
          </button>
        </form>
      </div>
      <label className="block">
        <span className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#8a8a85]">Notas do mês</span>
        <textarea aria-label="Notas do mês" rows={4} className="mt-1 w-full rounded-2xl border border-[#262626] bg-[#0d0d0d] p-3 text-sm font-semibold text-[#f4f4f0] outline-none" value={plano.notas} onChange={(e) => set({ notas: e.target.value })} />
      </label>
    </div>
  );
}

/* ======================= check-ins ======================= */
const HUMOR = ["😞", "😕", "😐", "🙂", "😄"];
function Checkins({ store }: { store: MetasStore }) {
  const vazio = (): Omit<Checkin, "id"> => ({ date: ymd(), humor: 3, nota: "" });
  const [d, setD] = useState(vazio);
  const lista = [...store.checkins].sort((a, b) => b.date.localeCompare(a.date));
  const salvar = () => {
    store.setCheckins((l) => [...l, { ...d, id: uid() }]);
    setD(vazio());
  };
  return (
    <div className="space-y-5">
      <form
        className="bn-card space-y-4 p-4 sm:p-5"
        aria-label="Novo check-in"
        onSubmit={(e) => {
          e.preventDefault();
          salvar();
        }}
      >
        <BentoTitle color={BN.rosa}>Novo check-in</BentoTitle>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block">
            <span className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#8a8a85]">Data</span>
            <input type="date" aria-label="Data do check-in" className="mt-1 h-11 w-full rounded-2xl border border-[#262626] bg-[#0d0d0d] px-3 text-sm font-bold text-[#f4f4f0]" value={d.date} onChange={(e) => setD({ ...d, date: e.target.value })} />
          </label>
          <NumInput label="Peso (kg)" value={d.peso ?? null} onChange={(v) => setD({ ...d, peso: v ?? undefined })} step={0.1} />
          <NumInput label="Cartinha no período (R$)" value={d.cartas ?? null} onChange={(v) => setD({ ...d, cartas: v ?? undefined })} />
          <div>
            <span className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#8a8a85]">Como estou</span>
            <div className="mt-1 flex gap-1">
              {HUMOR.map((h, i) => (
                <button key={h} type="button" aria-label={`Humor ${i + 1}`} aria-pressed={d.humor === i + 1} onClick={() => setD({ ...d, humor: i + 1 })} className={cn("h-11 flex-1 rounded-2xl text-xl", d.humor === i + 1 ? "bg-[#f4f4f0]" : "border border-[#262626]")}>
                  {h}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div>
          <span className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#8a8a85]">Família: fui menos abusado?</span>
          <div className="mt-1 flex flex-wrap gap-2">
            {(["menos", "igual", "mais"] as const).map((f) => (
              <Toggle key={f} on={d.familia === f} onClick={() => setD({ ...d, familia: d.familia === f ? undefined : f })} label={f === "menos" ? "Menos" : f === "igual" ? "Igual" : "Mais"} />
            ))}
          </div>
        </div>
        <textarea aria-label="Nota do check-in" rows={3} placeholder="Como foi a semana? O que travou? O que vem agora?" className="w-full rounded-2xl border border-[#262626] bg-[#0d0d0d] p-3 text-sm font-semibold text-[#f4f4f0] outline-none placeholder:text-[#5a5a56]" value={d.nota} onChange={(e) => setD({ ...d, nota: e.target.value })} />
        <button type="submit" className="rounded-full px-5 py-2.5 text-[12px] font-extrabold uppercase tracking-[0.1em] text-[#000]" style={{ background: GRADIENTE }}>
          Salvar check-in
        </button>
      </form>
      {lista.length === 0 ? (
        <Vazio>Nenhum check-in ainda. Faça um por semana: peso, família, cartinha e como você está.</Vazio>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {lista.map((c) => (
            <div key={c.id} className="bn-card space-y-2 p-4">
              <div className="flex items-center gap-2">
                <span className="text-2xl">{HUMOR[c.humor - 1]}</span>
                <span className="bn-title text-lg">{c.date.split("-").reverse().join("/")}</span>
                <button type="button" aria-label="Apagar check-in" onClick={() => store.setCheckins((l) => l.filter((x) => x.id !== c.id))} className="ml-auto text-[#5a5a56] hover:text-[#ff4fa3]">
                  <Trash2 size={14} />
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.08em]">
                {c.peso != null && <Chip cor={BN.verde}>{c.peso.toLocaleString("pt-BR")} kg</Chip>}
                {c.familia && <Chip cor={BN.rosa}>família: {c.familia}</Chip>}
                {c.cartas != null && <Chip cor={BN.amarelo}>cartinha {moeda.format(c.cartas)}</Chip>}
              </div>
              {c.nota && <p className="whitespace-pre-wrap text-sm font-semibold text-[#c9c9c4]">{c.nota}</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
function Chip({ cor, children }: { cor: string; children: ReactNode }) {
  return (
    <span className="rounded-full px-2 py-0.5 text-[#000]" style={{ background: cor }}>
      {children}
    </span>
  );
}

/* ======================= porquê ======================= */
function PorqueView({ store }: { store: MetasStore }) {
  const upd = (id: string, patch: Partial<{ q: string; a: string }>) => store.setPorque((l) => l.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  return (
    <div className="space-y-4">
      <p className="text-sm font-semibold text-[#8a8a85]">As 10 perguntas da sessão de 31/12/2026: o motivo por trás das metas. Tudo editável.</p>
      <div className="grid gap-3 md:grid-cols-2">
        {store.porque.map((x, i) => (
          <div key={x.id} className="bn-card space-y-2 p-4">
            <div className="flex items-start gap-2">
              <span className="bn-big shrink-0" style={{ fontSize: 30, color: i % 2 ? BN.rosa : BN.lilas }}>{String(i + 1).padStart(2, "0")}</span>
              <input aria-label={`Pergunta ${i + 1}`} className="min-w-0 flex-1 bg-transparent text-[13px] font-extrabold uppercase tracking-[0.06em] text-[#8a8a85] outline-none" value={x.q} onChange={(e) => upd(x.id, { q: e.target.value })} />
              <button type="button" aria-label="Remover pergunta" onClick={() => store.setPorque((l) => l.filter((y) => y.id !== x.id))} className="text-[#5a5a56] hover:text-[#ff4fa3]">
                <Trash2 size={14} />
              </button>
            </div>
            <textarea aria-label={`Resposta ${i + 1}`} rows={2} className="w-full resize-none bg-transparent text-base font-bold text-[#f4f4f0] outline-none" value={x.a} onChange={(e) => upd(x.id, { a: e.target.value })} />
          </div>
        ))}
      </div>
      <button type="button" onClick={() => store.setPorque((l) => [...l, { id: uid(), q: "Nova pergunta", a: "" }])} className="inline-flex items-center gap-2 rounded-full border border-[#262626] px-4 py-2 text-[12px] font-extrabold uppercase tracking-[0.1em] text-[#c9c9c4] hover:text-[#f4f4f0]">
        <Plus size={14} /> Adicionar pergunta
      </button>
    </div>
  );
}

function Vazio({ children }: { children: ReactNode }) {
  return <div className="bn-card p-5 text-sm font-semibold text-[#8a8a85]">{children}</div>;
}
