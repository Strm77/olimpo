/**
 * Ficha do negócio: o mesmo registro mostrado como PROJETO (em análise / NO GO)
 * ou como OPORTUNIDADE (depois do GO), com as abas de cada fase.
 */
import { useState, type ReactNode } from "react";
import { ArrowRight, CheckCircle2, Cloud, ExternalLink, FolderSearch, Link2, Pencil, RotateCcw, Star, Trophy, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { CLOSE, RESULT, clientName, dealName, fmtDay, isOpportunity, money, parseMoney, yearOf, type Deal, type Id, type Opportunity } from "./model";
import { ActivityPanel, NextAct, nextActivity } from "./Atividades";
import { DocsPanel } from "./Documentos";
import { ContactCard } from "./Organograma";
import { AnaliseDecisao, DealForm, StatusChip } from "./Projetos";
import { CloseModal } from "./Oportunidades";
import { SF_LABEL, salesforceBlock, sendToSalesforce } from "./salesforce";
import { BackBar, Btn, Chip, Empty, ErrorLine, Field, Modal, PeopleList, SectorChip, Tabs, card, inp, useCrm } from "./ui";

export function NegocioFicha({ id, sub }: { id: Id; sub?: string }) {
  const { store, setSub, go } = useCrm();
  const d = store.deals.find((x) => x.id === id);
  if (!d) return <Empty icon={<FolderSearch />} title="Registro não encontrado" />;
  const opp = isOpportunity(d);
  const c = store.clients.find((x) => x.id === d.clientId);
  const tabs = opp
    ? [
        { id: "geral", label: "Visão geral" },
        { id: "projeto", label: "Dados do projeto/edital" },
        { id: "contatos", label: "Contatos" },
        { id: "atividades", label: "Atividades", n: store.activities.filter((a) => a.dealId === id && (a.status === "pendente" || a.status === "andamento")).length },
        { id: "docs", label: "Documentos", n: store.docs.filter((x) => x.dealIds.includes(id)).length },
        { id: "historico", label: "Histórico" },
      ]
    : [
        { id: "geral", label: "Visão geral" },
        { id: "analise", label: "Análise e decisão", n: d.analises.length },
        { id: "contatos", label: "Contatos" },
        { id: "atividades", label: "Atividades", n: store.activities.filter((a) => a.dealId === id && (a.status === "pendente" || a.status === "andamento")).length },
        { id: "docs", label: "Documentos", n: store.docs.filter((x) => x.dealIds.includes(id)).length },
        { id: "historico", label: "Histórico" },
      ];
  const tab = sub && tabs.some((t) => t.id === sub) ? sub : "geral";
  const nogo = d.status === "nogo" || d.opp?.encerramento?.resultado === "nogo";
  return (
    <div className="space-y-4">
      <BackBar crumbs={[opp ? "Oportunidades" : "Projetos", clientName(c), dealName(d)]} />
      <header className={cn("rounded-[26px] p-5 text-white sm:p-6", nogo ? "bg-rose-700" : opp ? "bg-ink" : "bg-[#2b2540]")}>
        <div className="flex flex-wrap items-start gap-3">
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-2 text-xs uppercase tracking-[0.16em] text-white/60">
              {opp ? "Oportunidade" : "Projeto em análise"}
              <SectorChip s={d.tipo} />
              <StatusChip d={d} />
            </p>
            <h2 className="mt-1 text-2xl font-semibold sm:text-3xl">{dealName(d)}</h2>
            <p className="mt-1 text-sm text-white/70">
              <button className="hover:underline" onClick={() => c && go({ k: "cliente", id: c.id })}>
                {clientName(c)}
              </button>
              {[d.orgao && d.orgao !== clientName(c) && d.orgao, d.edital, d.tema].filter(Boolean).map((x) => ` · ${x}`)}
            </p>
          </div>
        </div>
        <Trilha d={d} />
      </header>
      <Tabs label="Ficha" value={tab} onChange={(t) => setSub(t)} tabs={tabs} />
      {tab === "geral" && (opp ? <OppGeral d={d} /> : <ProjetoGeral d={d} />)}
      {tab === "analise" && <AnaliseDecisao d={d} />}
      {tab === "projeto" && (
        <div className="space-y-4">
          <DadosProjeto d={d} />
          <AnaliseDecisao d={d} />
        </div>
      )}
      {tab === "contatos" && <ContatosNegocio d={d} />}
      {tab === "atividades" && <ActivityPanel ctx={{ clientId: d.clientId, dealId: d.id }} title={opp ? "Atividades da oportunidade" : "Atividades do projeto"} />}
      {tab === "docs" && <DocsPanel ctx={{ clientId: d.clientId, dealId: d.id }} />}
      {tab === "historico" && <Historico d={d} />}
    </div>
  );
}

/** linha do tempo do registro: entrada → decisão → conversão → encerramento */
function Trilha({ d }: { d: Deal }) {
  const steps: { k: string; v?: string; ano?: number; on: boolean; tone?: string }[] = [
    { k: "Entrada", v: d.dataEntrada, ano: d.anoEntrada, on: true },
    { k: d.status === "nogo" ? "NO GO" : "Decisão", v: d.dataDecisao, ano: d.anoDecisao, on: !!d.dataDecisao, tone: d.status === "nogo" ? "bg-white text-rose-700" : undefined },
    { k: "Oportunidade", v: d.dataConversao, ano: d.anoConversao, on: !!d.dataConversao && d.status === "go" },
    { k: d.opp?.encerramento ? CLOSE[d.opp.encerramento.resultado].label : "Encerramento", v: d.opp?.encerramento?.data, ano: d.opp?.encerramento?.ano, on: !!d.opp?.encerramento },
  ];
  return (
    <ol className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
      {steps.map((s) => (
        <li key={s.k} className={cn("rounded-2xl px-3 py-2", s.on ? (s.tone ?? "bg-white/15") : "bg-white/5 text-white/40")}>
          <p className="text-[11px] uppercase tracking-wider opacity-70">{s.k}</p>
          <p className="text-sm font-medium">{s.v ? fmtDay(s.v) : "—"}</p>
          {s.ano && <p className="text-[11px] opacity-70">ano {s.ano}</p>}
        </li>
      ))}
    </ol>
  );
}

const Info = ({ k, v, wide }: { k: string; v?: ReactNode; wide?: boolean }) => (
  <div className={cn(wide && "sm:col-span-2")}>
    <dt className="text-xs text-neutral-500">{k}</dt>
    <dd className={cn("whitespace-pre-line text-sm", v ? "text-ink" : "text-neutral-300")}>{v || "—"}</dd>
  </div>
);

function DadosProjeto({ d }: { d: Deal }) {
  const { store } = useCrm();
  const [edit, setEdit] = useState(false);
  return (
    <section className={cn(card, "p-5")}>
      <div className="flex items-center gap-2">
        <h3 className="font-semibold text-ink">Dados do projeto</h3>
        <Btn className="ml-auto h-8 px-3" onClick={() => setEdit(true)}>
          <Pencil /> Editar
        </Btn>
      </div>
      <dl className="mt-3 grid gap-3 sm:grid-cols-3">
        <Info k="Cliente" v={clientName(store.clients.find((c) => c.id === d.clientId))} />
        <Info k="Órgão responsável" v={d.orgao} />
        <Info k="Número do edital" v={d.edital} />
        <Info k="Tema principal" v={d.tema} />
        <Info k="Representa" v={d.categoria} />
        <Info k="Origem" v={d.origem} />
        <Info k="Responsável interno" v={d.responsavel} />
        <Info k="Identificado em" v={`${fmtDay(d.dataEntrada)} (ano ${d.anoEntrada})`} />
        <Info k="Prazo" v={d.prazo} />
        <Info k="Descrição" v={d.descricao} wide />
        <Info k="Observações" v={d.obs} />
      </dl>
      {edit && <DealForm initial={d} onClose={() => setEdit(false)} />}
    </section>
  );
}

function ProjetoGeral({ d }: { d: Deal }) {
  const { store, setSub } = useCrm();
  const next = nextActivity(store.activities.filter((a) => a.dealId === d.id));
  const last = d.analises[d.analises.length - 1];
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <div className="space-y-4 lg:col-span-2">
        <DadosProjeto d={d} />
      </div>
      <div className="space-y-4">
        <section className={cn("rounded-[26px] p-5", d.status === "nogo" ? "bg-rose-50 ring-1 ring-rose-200" : "bg-white")}>
          <h3 className="font-semibold text-ink">Situação da análise</h3>
          <p className="mt-2">
            <Chip cls={RESULT[d.status].cls}>{d.status === "nogo" ? "NO GO · reprovado" : RESULT[d.status].label}</Chip>
          </p>
          {d.status === "nogo" && d.decisoes.length > 0 && <p className="mt-2 text-sm text-rose-900">{d.decisoes[d.decisoes.length - 1].justificativa}</p>}
          {last && (
            <p className="mt-2 text-sm text-neutral-600">
              Última análise: {RESULT[last.resultado].label} · {last.responsavel} · {fmtDay(last.data)}
            </p>
          )}
          <Btn kind="dark" className="mt-4 w-full" onClick={() => setSub("analise")}>
            {d.status === "nogo" ? "Ver análise e decisão" : "Analisar e decidir GO / NO GO"} <ArrowRight />
          </Btn>
        </section>
        <section className={cn(card, "p-5")}>
          <h3 className="font-semibold text-ink">Próxima atividade</h3>
          <p className="mt-1 text-sm">
            <NextAct a={next} />
          </p>
          <button className="mt-2 text-xs text-neutral-500 hover:text-ink" onClick={() => setSub("atividades")}>
            Ver atividades
          </button>
        </section>
      </div>
    </div>
  );
}

/* ---------------- oportunidade ---------------- */
function OppGeral({ d }: { d: Deal }) {
  const { store, setSub, person } = useCrm();
  const o = d.opp!;
  const [edit, setEdit] = useState(false);
  const [closing, setClosing] = useState(false);
  const [sfMsg, setSfMsg] = useState<string | null>(null);
  const contact = store.contacts.find((x) => x.id === o.contatoId);
  const next = nextActivity(store.activities.filter((a) => a.dealId === d.id));
  const evo = store.log.filter((l) => l.dealId === d.id && ["decisao", "conversao", "estagio", "encerramento"].includes(l.tipo)).slice(-8).reverse();
  const stages = store.config.estagios;
  const idx = stages.findIndex((s) => s.id === o.estagio);
  const sf = o.salesforce ?? { status: "aguardando" as const, tentativas: 0 };
  const sfBlock = salesforceBlock(d);
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <div className="space-y-4 lg:col-span-2">
        {/* estágios */}
        <section className={cn(card, "p-5")}>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-semibold text-ink">Estágio comercial</h3>
            {o.encerramento ? (
              <span className="ml-auto flex items-center gap-2">
                <Chip cls={CLOSE[o.encerramento.resultado].cls}>{CLOSE[o.encerramento.resultado].label}</Chip>
                <Btn className="h-8 px-3" onClick={() => store.reopenOpp(d.id)}>
                  <RotateCcw /> Reabrir
                </Btn>
              </span>
            ) : (
              <Btn kind="dark" className="ml-auto h-8 px-3" onClick={() => setClosing(true)}>
                <Trophy /> Encerrar
              </Btn>
            )}
          </div>
          <ol className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            {stages.map((s, i) => (
              <li key={s.id}>
                <button
                  disabled={!!o.encerramento}
                  onClick={() => store.moveStage(d.id, s.id)}
                  className={cn(
                    "w-full rounded-2xl px-3 py-2.5 text-left text-sm transition disabled:cursor-default",
                    i === idx ? "bg-acid font-semibold text-ink" : i < idx ? "bg-ink text-white" : "bg-neutral-100 text-neutral-500 hover:bg-neutral-200"
                  )}
                >
                  <span className="block text-[11px] opacity-70">{i + 1}</span>
                  {s.label}
                </button>
              </li>
            ))}
          </ol>
          {o.encerramento && (
            <p className="mt-3 rounded-2xl bg-neutral-50 p-3 text-sm text-neutral-700">
              {CLOSE[o.encerramento.resultado].label} em {fmtDay(o.encerramento.data)} (ano {o.encerramento.ano}) · Motivo: {o.encerramento.motivo}
            </p>
          )}
        </section>

        <section className={cn(card, "p-5")}>
          <div className="flex items-center gap-2">
            <h3 className="font-semibold text-ink">Dados da oportunidade</h3>
            <Btn className="ml-auto h-8 px-3" onClick={() => setEdit(true)}>
              <Pencil /> Editar
            </Btn>
          </div>
          <dl className="mt-3 grid gap-3 sm:grid-cols-3">
            <Info k="Cliente" v={clientName(store.clients.find((c) => c.id === d.clientId))} />
            <Info k="Órgão" v={d.orgao} />
            <Info k="Número do edital" v={d.edital} />
            <Info k="Tema principal" v={d.tema} />
            <Info k="Valor geral" v={<span className={cn(o.valor == null && "text-neutral-400")}>{money(o.valor)}</span>} />
            <Info k="Valor SDA" v={<span className={cn(o.valorSda == null && "text-neutral-400")}>{money(o.valorSda)}</span>} />
            <Info k="Responsável" v={o.responsavel} />
            <Info k="Criada em" v={`${fmtDay(o.dataCriacao)} (ano ${d.anoConversao ?? yearOf(o.dataCriacao)})`} />
            <Info k="Fechamento previsto" v={o.fechamentoPrevisto ? fmtDay(o.fechamentoPrevisto) : undefined} />
            <Info
              k="Contato associado"
              v={
                contact && (
                  <button className="hover:underline" onClick={() => person(contact.id)}>
                    {contact.nome}
                    {contact.cargo && ` · ${contact.cargo}`}
                  </button>
                )
              }
            />
            <Info k="Descrição" v={d.descricao} wide />
            <Info k="Observações" v={o.obs} />
          </dl>
        </section>

        <section className={cn(card, "p-5")}>
          <h3 className="font-semibold text-ink">Histórico de evolução</h3>
          <ol className="mt-3 space-y-2 border-l-2 border-neutral-200 pl-4">
            {evo.map((l) => (
              <li key={l.id} className="relative text-sm">
                <span className="absolute -left-[22px] top-1.5 h-2.5 w-2.5 rounded-full bg-ink" />
                <span className="text-neutral-400">{fmtDay(l.at)} · </span>
                {l.texto}
              </li>
            ))}
            {!evo.length && <li className="text-sm text-neutral-400">Sem movimentações.</li>}
          </ol>
        </section>
      </div>

      <div className="space-y-4">
        <Valores d={d} />
        <section className={cn(card, "p-5")}>
          <p className="text-xs text-neutral-500">Próxima atividade</p>
          <p className="text-sm">
            <NextAct a={next} />
          </p>
          <button className="mt-1 text-xs text-neutral-500 hover:text-ink" onClick={() => setSub("atividades")}>
            Ver atividades
          </button>
        </section>
        <section className={cn(card, "p-5", sf.link && "bg-emerald-50 ring-2 ring-emerald-400")}>
          <h3 className={cn("flex items-center gap-2 font-semibold", sf.link ? "text-emerald-800" : "text-ink")}>
            <Cloud className="h-4 w-4" /> Salesforce
            {sf.link && (
              <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-0.5 text-xs font-medium text-white">
                <CheckCircle2 className="h-3.5 w-3.5" /> Informado
              </span>
            )}
          </h3>
          <SfLink d={d} />
          {!sf.link && (
            <>
            <p className="mt-3 text-sm">
              <Chip cls={sf.status === "criada" || sf.status === "ja_existia" ? "bg-emerald-100 text-emerald-800" : sf.status === "erro" ? "bg-rose-100 text-rose-700" : undefined}>{SF_LABEL[sf.status]}</Chip>
            </p>
            {sf.externalId && (
              <p className="mt-2 text-xs text-neutral-600">
                ID externo: <code>{sf.externalId}</code>
                {sf.url && (
                  <a href={sf.url} target="_blank" rel="noopener noreferrer" className="ml-1 inline-flex items-center gap-0.5 text-ink hover:underline">
                    abrir <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </p>
            )}
            {sf.ultimoErro && !sf.externalId && <p className="mt-2 text-xs text-rose-600">{sf.ultimoErro}</p>}
            {!sf.externalId && (
              <Btn
                className="mt-3 w-full"
                disabled={!!sfBlock || sf.status === "enviando"}
                title={sfBlock ?? undefined}
                onClick={async () => setSfMsg(await sendToSalesforce(store, d))}
              >
                {sf.tentativas ? "Tentar de novo" : "Enviar ao Salesforce"}
              </Btn>
            )}
            <p className="mt-2 text-[11px] text-neutral-400">{sfBlock && !sf.externalId ? sfBlock : "Só após GO. Antes de criar, o servidor confere se já existe: novas tentativas não duplicam."}</p>
              <ErrorLine msg={sfMsg} />
            </>
          )}
        </section>
      </div>
      {edit && <OppForm d={d} onClose={() => setEdit(false)} />}
      {closing && <CloseModal d={d} onClose={() => setClosing(false)} />}
    </div>
  );
}

/** link da oportunidade no Salesforce (informado à mão) */
function SfLink({ d }: { d: Deal }) {
  const { store } = useCrm();
  const sf = d.opp!.salesforce ?? {
    status: "aguardando" as const,
    tentativas: 0,
  };
  const [editing, setEditing] = useState(false);
  const [v, setV] = useState(sf.link ?? "");
  const [err, setErr] = useState<string | null>(null);
  const save = (link: string) => {
    const l = link.trim();
    if (l && !/^https?:\/\//i.test(l)) return setErr("O link precisa começar com http:// ou https://");
    setErr(null);
    store.setSalesforce(
      d.id,
      {
        ...sf,
        link: l || undefined,
        linkAt: l ? new Date().toISOString() : undefined,
      },
      l ? (sf.link ? "Link do Salesforce alterado" : "Link do Salesforce informado") : "Link do Salesforce removido",
    );
    setEditing(false);
  };
  if (sf.link && !editing)
    return (
      <div className="mt-3 rounded-2xl bg-white p-3">
        <p className="text-xs text-emerald-700">
          Link da oportunidade
          {sf.linkAt && ` · informado em ${fmtDay(sf.linkAt)}`}
        </p>
        <a href={sf.link} target="_blank" rel="noopener noreferrer" className="mt-1 flex items-center gap-1 break-all text-sm font-medium text-emerald-800 hover:underline">
          <ExternalLink className="h-3.5 w-3.5 shrink-0" /> {sf.link}
        </a>
        <div className="mt-2 flex gap-3 text-xs">
          <button className="text-neutral-500 hover:text-ink" onClick={() => (setV(sf.link ?? ""), setEditing(true))}>
            Alterar
          </button>
          <button className="text-neutral-500 hover:text-rose-600" onClick={() => window.confirm("Remover o link do Salesforce?") && save("")}>
            Remover
          </button>
        </div>
      </div>
    );
  return (
    <div className="mt-3">
      <label className="text-xs text-neutral-500" htmlFor={`sf-${d.id}`}>
        Link da oportunidade no Salesforce
      </label>
      <div className="mt-1 flex gap-1.5">
        <span className="relative flex-1">
          <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
          <input
            id={`sf-${d.id}`}
            value={v}
            onChange={(e) => setV(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && save(v)}
            placeholder="https://….lightning.force.com/…"
            className={cn(inp, "pl-9")}
          />
        </span>
        <Btn kind="dark" className="shrink-0 px-3" disabled={!v.trim()} onClick={() => save(v)}>
          Salvar
        </Btn>
        {editing && (
          <button aria-label="Cancelar" onClick={() => (setEditing(false), setErr(null))} className="grid h-10 w-10 shrink-0 place-items-center rounded-full hover:bg-neutral-100">
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
      <ErrorLine msg={err} />
    </div>
  );
}

const toTxt = (n?: number | null) => (n == null ? "" : n.toLocaleString("pt-BR", { minimumFractionDigits: 2 }));
const fromTxt = (s: string): number | null | "erro" => (s.trim() === "" ? null : (parseMoney(s) ?? "erro"));

/** valores em destaque: geral (o contrato todo) e SDA (a minha parte) */
function Valores({ d }: { d: Deal }) {
  const { store } = useCrm();
  const o = d.opp!;
  const [edit, setEdit] = useState(false);
  const [geral, setGeral] = useState("");
  const [sda, setSda] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const pct = o.valor && o.valorSda != null ? Math.round((o.valorSda / o.valor) * 1000) / 10 : null;
  const open = () => {
    setGeral(toTxt(o.valor));
    setSda(toTxt(o.valorSda));
    setErr(null);
    setEdit(true);
  };
  const save = () => {
    const g = fromTxt(geral);
    const s = fromTxt(sda);
    if (g === "erro" || s === "erro") return setErr("Valor inválido. Deixe vazio para “não informado” ou use 0 para R$ 0,00.");
    if (g != null && s != null && s > g) return setErr("O valor SDA é a sua parte: não pode passar do valor geral.");
    store.patchOpp(d.id, { valor: g, valorSda: s });
    setEdit(false);
  };
  return (
    <section className="rounded-[26px] bg-ink p-5 text-white">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">Valores</h3>
        <button onClick={open} aria-label="Editar valores" className="grid h-8 w-8 place-items-center rounded-full bg-white/10 hover:bg-white/20">
          <Pencil className="h-3.5 w-3.5" />
        </button>
      </div>
      <p className="mt-3 text-xs text-white/55">Valor geral · o contrato todo</p>
      <p className={cn("text-3xl font-semibold tabular-nums", o.valor == null && "text-white/30")}>{money(o.valor)}</p>
      <div className="mt-3 rounded-2xl bg-acid p-3 text-ink">
        <p className="flex items-center justify-between text-xs text-ink/60">
          Valor SDA · a minha parte
          {pct != null && <span className="rounded-full bg-ink px-2 py-0.5 text-[11px] font-medium text-acid">{pct.toLocaleString("pt-BR")}% do geral</span>}
        </p>
        <p className={cn("text-2xl font-semibold tabular-nums", o.valorSda == null && "text-ink/40")}>{money(o.valorSda)}</p>
      </div>
      {pct != null && (
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10" title={`SDA = ${pct}% do valor geral`}>
          <div className="h-full rounded-full bg-acid" style={{ width: `${Math.min(100, pct)}%` }} />
        </div>
      )}
      {edit && (
        <Modal
          title="Valores da oportunidade"
          onClose={() => setEdit(false)}
          footer={
            <>
              <span className="flex-1" />
              <Btn onClick={() => setEdit(false)}>Cancelar</Btn>
              <Btn kind="dark" onClick={save}>
                Salvar
              </Btn>
            </>
          }
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Valor geral (o contrato todo)" hint={geral.trim() === "" ? "não informado" : undefined}>
              <input autoFocus value={geral} onChange={(e) => setGeral(e.target.value)} className={inp} inputMode="decimal" placeholder="Vazio = não informado" />
            </Field>
            <Field label="Valor SDA (a minha parte)" hint={sda.trim() === "" ? "não informado" : undefined}>
              <input value={sda} onChange={(e) => setSda(e.target.value)} onKeyDown={(e) => e.key === "Enter" && save()} className={inp} inputMode="decimal" placeholder="Vazio = não informado" />
            </Field>
          </div>
          <div className="mt-3">
            <ErrorLine msg={err} />
          </div>
        </Modal>
      )}
    </section>
  );
}

function OppForm({ d, onClose }: { d: Deal; onClose: () => void }) {
  const { store } = useCrm();
  const [o, setO] = useState<Opportunity>(d.opp!);
  const [base, setBase] = useState({ orgao: d.orgao, edital: d.edital, tema: d.tema, descricao: d.descricao });
  const [valor, setValor] = useState(d.opp!.valor == null ? "" : d.opp!.valor.toLocaleString("pt-BR", { minimumFractionDigits: 2 }));
  const [sda, setSda] = useState(toTxt(d.opp!.valorSda));
  const [err, setErr] = useState<string | null>(null);
  const contacts = store.contacts.filter((c) => c.clientId === d.clientId);
  const save = () => {
    const v = valor.trim() === "" ? null : parseMoney(valor);
    if (valor.trim() !== "" && v == null) return setErr("Valor inválido. Deixe vazio para “não informado” ou use 0 para R$ 0,00.");
    const s = fromTxt(sda);
    if (s === "erro") return setErr("Valor SDA inválido. Deixe vazio para “não informado” ou use 0 para R$ 0,00.");
    if (v != null && s != null && s > v) return setErr("O valor SDA é a sua parte: não pode passar do valor geral.");
    const e = store.saveDeal({ ...d, ...base, opp: { ...o, valor: v, valorSda: s } });
    if (e) return setErr(e);
    onClose();
  };
  return (
    <Modal
      wide
      title="Editar oportunidade"
      onClose={onClose}
      footer={
        <>
          <span className="flex-1" />
          <Btn onClick={onClose}>Cancelar</Btn>
          <Btn kind="dark" onClick={save}>
            Salvar
          </Btn>
        </>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Field label="Nome da oportunidade" req className="sm:col-span-2">
          <input value={o.nome} onChange={(e) => setO({ ...o, nome: e.target.value })} className={inp} />
        </Field>
        <Field label="Valor geral (opcional)" hint={valor.trim() === "" ? "não informado" : undefined}>
          <input value={valor} onChange={(e) => setValor(e.target.value)} className={inp} inputMode="decimal" placeholder="Vazio = não informado" />
        </Field>
        <Field label="Valor SDA · minha parte (opcional)" hint={sda.trim() === "" ? "não informado" : undefined}>
          <input value={sda} onChange={(e) => setSda(e.target.value)} className={inp} inputMode="decimal" placeholder="Vazio = não informado" />
        </Field>
        <Field label="Contato vinculado (opcional)">
          <select value={o.contatoId ?? ""} onChange={(e) => setO({ ...o, contatoId: e.target.value || undefined })} className={inp}>
            <option value="">Nenhum</option>
            {contacts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
                {c.cargo ? ` · ${c.cargo}` : ""}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Responsável">
          <input value={o.responsavel} onChange={(e) => setO({ ...o, responsavel: e.target.value })} className={inp} list="crm-people-of" />
          <PeopleList id="crm-people-of" people={store.people} />
        </Field>
        <Field label="Fechamento previsto">
          <input type="date" value={o.fechamentoPrevisto} onChange={(e) => setO({ ...o, fechamentoPrevisto: e.target.value })} className={inp} />
        </Field>
        <Field label="Órgão">
          <input value={base.orgao} onChange={(e) => setBase({ ...base, orgao: e.target.value })} className={inp} />
        </Field>
        <Field label="Número do edital">
          <input value={base.edital} onChange={(e) => setBase({ ...base, edital: e.target.value })} className={inp} />
        </Field>
        <Field label="Tema principal">
          <input value={base.tema} onChange={(e) => setBase({ ...base, tema: e.target.value })} className={inp} />
        </Field>
        <Field label="Descrição" className="sm:col-span-2 lg:col-span-3">
          <textarea rows={3} value={base.descricao} onChange={(e) => setBase({ ...base, descricao: e.target.value })} className={cn(inp, "resize-y")} />
        </Field>
        <Field label="Observações" className="sm:col-span-2 lg:col-span-3">
          <textarea rows={2} value={o.obs} onChange={(e) => setO({ ...o, obs: e.target.value })} className={cn(inp, "resize-y")} />
        </Field>
      </div>
      <div className="mt-3">
        <ErrorLine msg={err} />
      </div>
    </Modal>
  );
}

function ContatosNegocio({ d }: { d: Deal }) {
  const { store } = useCrm();
  const all = store.contacts.filter((c) => c.clientId === d.clientId);
  const linked = all.filter((c) => d.contatoIds.includes(c.id) || d.opp?.contatoId === c.id);
  const toggle = (id: Id) => store.saveDeal({ ...d, contatoIds: d.contatoIds.includes(id) ? d.contatoIds.filter((x) => x !== id) : [...d.contatoIds, id] });
  return (
    <section className={cn(card, "p-4 sm:p-5")}>
      <h3 className="font-semibold text-ink">Pessoas envolvidas</h3>
      <p className="text-xs text-neutral-500">Contatos do cliente. Uma pessoa pode participar de várias oportunidades. {isOpportunity(d) && "O contato principal é escolhido em Editar."}</p>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {all.map((c) => {
          const on = d.contatoIds.includes(c.id);
          return (
            <button key={c.id} onClick={() => toggle(c.id)} className={cn("rounded-full px-3 py-1 text-xs", on ? "bg-ink text-white" : "bg-neutral-100 text-neutral-600")}>
              {c.nome}
              {d.opp?.contatoId === c.id && <Star className="ml-1 inline h-3 w-3 fill-acid text-acid" />}
            </button>
          );
        })}
        {!all.length && <span className="text-sm text-neutral-400">O cliente ainda não tem contatos cadastrados.</span>}
      </div>
      <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {linked.map((c) => (
          <ContactCard key={c.id} c={c} />
        ))}
      </div>
    </section>
  );
}

function Historico({ d }: { d: Deal }) {
  const { store } = useCrm();
  const log = store.log.filter((l) => l.dealId === d.id).reverse();
  return (
    <section className={cn(card, "p-5")}>
      <h3 className="font-semibold text-ink">Histórico completo</h3>
      <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Info k="Ano de entrada" v={String(d.anoEntrada)} />
        <Info k="Ano da decisão" v={d.anoDecisao ? String(d.anoDecisao) : undefined} />
        <Info k="Ano de conversão" v={d.anoConversao && d.status === "go" ? String(d.anoConversao) : undefined} />
        <Info k="Ano de encerramento" v={d.opp?.encerramento ? String(d.opp.encerramento.ano) : undefined} />
      </dl>
      <ol className="mt-4 space-y-2 border-l-2 border-neutral-200 pl-4">
        {log.map((l) => (
          <li key={l.id} className="relative text-sm">
            <span className={cn("absolute -left-[22px] top-1.5 h-2.5 w-2.5 rounded-full", l.tipo === "decisao" && /NO GO/.test(l.texto) ? "bg-rose-600" : l.tipo === "conversao" ? "bg-emerald-500" : "bg-ink")} />
            <span className="text-neutral-400">
              {new Date(l.at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })} · {l.autor} ·{" "}
            </span>
            {l.texto}
          </li>
        ))}
        {!log.length && <li className="text-sm text-neutral-400">Nada registrado.</li>}
      </ol>
    </section>
  );
}
