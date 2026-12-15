/**
 * Projetos (fase de análise): cadastro, análises pública/privada ligadas ao robô de editais,
 * decisão GO / NO GO com histórico. GO converte o MESMO registro em oportunidade.
 */
import { useEffect, useMemo, useState } from "react";
import { Bot, Check, ChevronRight, ClipboardCheck, ExternalLink, FolderSearch, Plus, RotateCcw, ThumbsDown, ThumbsUp, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { editalScore, openInLeitor, recommendation, useEditais, type Edital } from "@/features/stefanini/editais";
import {
  ANALYSIS_FIELDS, CLOSE, PROJECT_KINDS, RESULT, clientName, dealName, emptyDeal, fmtDay, isInAnalysis, isOpportunity, money, nowIso, norm, today, uid, yearOf, yearsOf,
  type Analysis, type AnalysisResult, type Deal, type Id, type Sector,
} from "./model";
import { Btn, Chip, Empty, ErrorLine, Field, Modal, PeopleList, SearchBox, SectorChip, Select, YearBlock, card, inp, useCrm } from "./ui";

/* ---------------- cadastro do projeto ---------------- */
export function DealForm({ initial, clientId, onClose }: { initial?: Deal; clientId?: Id; onClose: () => void }) {
  const { store, go } = useCrm();
  const c0 = store.clients.find((c) => c.id === clientId);
  const [d, setD] = useState<Deal>(() => initial ?? { ...emptyDeal(clientId ?? "", store.me, c0?.sector ?? "publico"), orgao: c0 ? clientName(c0) : "" });
  const [err, setErr] = useState<string | null>(null);
  const set = <K extends keyof Deal>(k: K, v: Deal[K]) => setD((x) => ({ ...x, [k]: v }));
  const save = () => {
    const e = store.saveDeal(d);
    if (e) return setErr(e);
    onClose();
    if (!initial) go({ k: "negocio", id: d.id });
  };
  return (
    <Modal
      wide
      title={initial ? `Editar · ${initial.nome}` : "Novo projeto"}
      onClose={onClose}
      footer={
        <>
          {initial && !initial.decisoes.length && (
            <Btn
              kind="ghost"
              className="text-rose-600"
              onClick={() => {
                if (!window.confirm("Apagar este projeto? (só é possível antes de qualquer decisão GO/NO GO)")) return;
                const e = store.removeDeal(d.id);
                if (e) return setErr(e);
                onClose();
              }}
            >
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
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Field label="Nome do projeto" req className="sm:col-span-2">
          <input autoFocus value={d.nome} onChange={(e) => set("nome", e.target.value)} className={inp} />
        </Field>
        <Field label="Cliente vinculado" req>
          <select
            value={d.clientId}
            onChange={(e) => {
              const c = store.clients.find((x) => x.id === e.target.value);
              setD((x) => ({ ...x, clientId: e.target.value, tipo: c?.sector ?? x.tipo, orgao: x.orgao || (c ? clientName(c) : ""), contatoIds: [] }));
            }}
            className={inp}
            disabled={!!initial?.decisoes.length}
          >
            <option value="">Escolha da base de clientes…</option>
            {store.clients.map((c) => (
              <option key={c.id} value={c.id}>
                {clientName(c)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Tipo">
          <div className="flex gap-1 rounded-2xl bg-neutral-50 p-1">
            {(["publico", "privado"] as Sector[]).map((s) => (
              <button key={s} type="button" onClick={() => setD((x) => ({ ...x, tipo: s, categoria: s === "publico" ? PROJECT_KINDS[0] : PROJECT_KINDS[1] }))} className={cn("flex-1 rounded-xl py-1.5 text-sm", d.tipo === s ? "bg-ink text-white" : "text-neutral-600")}>
                {s === "publico" ? "Público" : "Privado"}
              </button>
            ))}
          </div>
        </Field>
        <Field label="O projeto representa">
          <select value={d.categoria} onChange={(e) => set("categoria", e.target.value)} className={inp}>
            {PROJECT_KINDS.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </Field>
        <Field label={d.tipo === "publico" ? "Órgão responsável" : "Empresa / área responsável"}>
          <input value={d.orgao} onChange={(e) => set("orgao", e.target.value)} className={inp} />
        </Field>
        <Field label="Número do edital">
          <input value={d.edital} onChange={(e) => set("edital", e.target.value)} className={inp} placeholder={d.tipo === "publico" ? "Pregão eletrônico 12/2026" : "RFP / referência"} />
        </Field>
        <Field label="Tema principal">
          <input value={d.tema} onChange={(e) => set("tema", e.target.value)} className={inp} list="crm-temas" />
          <datalist id="crm-temas">
            {store.config.temas.map((t) => (
              <option key={t} value={t} />
            ))}
          </datalist>
        </Field>
        <Field label="Origem">
          <select value={d.origem} onChange={(e) => set("origem", e.target.value)} className={inp}>
            <option value="">Escolha…</option>
            {store.config.origens.map((o) => (
              <option key={o}>{o}</option>
            ))}
            {["PDTI / PCA", "Portal de compras (PNCP, Compras.gov)", "Indicação", "Demanda do cliente"].map((o) => (
              <option key={o}>{o}</option>
            ))}
            {d.origem && ![...store.config.origens, "PDTI / PCA", "Portal de compras (PNCP, Compras.gov)", "Indicação", "Demanda do cliente"].includes(d.origem) && <option>{d.origem}</option>}
          </select>
        </Field>
        <Field label="Responsável interno">
          <input value={d.responsavel} onChange={(e) => set("responsavel", e.target.value)} className={inp} list="crm-people-p" />
          <PeopleList id="crm-people-p" people={store.people} />
        </Field>
        <Field label="Data de identificação" hint={`ano de entrada ${initial?.anoEntrada ?? yearOf(d.dataEntrada) ?? "—"}`}>
          <input type="date" value={d.dataEntrada} onChange={(e) => set("dataEntrada", e.target.value)} className={inp} />
        </Field>
        <Field label="Prazo">
          <input value={d.prazo} onChange={(e) => set("prazo", e.target.value)} className={inp} placeholder="Sessão 20/01, entrega da proposta…" />
        </Field>
        <Field label="Descrição" className="sm:col-span-2 lg:col-span-3">
          <textarea rows={3} value={d.descricao} onChange={(e) => set("descricao", e.target.value)} className={cn(inp, "resize-y")} />
        </Field>
        <Field label="Observações" className="sm:col-span-2 lg:col-span-3">
          <textarea rows={2} value={d.obs} onChange={(e) => set("obs", e.target.value)} className={cn(inp, "resize-y")} />
        </Field>
      </div>
      <p className="mt-3 text-xs text-neutral-500">Documentos, contatos, análises e atividades ficam na ficha do projeto, depois de salvar.</p>
      <div className="mt-3">
        <ErrorLine msg={err} />
      </div>
    </Modal>
  );
}

/* ---------------- linha de projeto/oportunidade ---------------- */
export function StatusChip({ d }: { d: Deal }) {
  const { store } = useCrm();
  if (isOpportunity(d)) {
    const e = d.opp!.encerramento;
    if (e) return <Chip cls={CLOSE[e.resultado].cls}>{CLOSE[e.resultado].label}</Chip>;
    return <Chip cls="bg-acid text-ink">{store.config.estagios.find((s) => s.id === d.opp!.estagio)?.label ?? d.opp!.estagio}</Chip>;
  }
  return <Chip cls={RESULT[d.status].cls}>{d.status === "nogo" ? "NO GO · reprovado" : RESULT[d.status].label}</Chip>;
}

export function DealRow({ d, compact }: { d: Deal; compact?: boolean }) {
  const { store, go } = useCrm();
  const c = store.clients.find((x) => x.id === d.clientId);
  return (
    <li>
      <button
        onClick={() => go({ k: "negocio", id: d.id })}
        className={cn("flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition", d.status === "nogo" ? "bg-rose-50 hover:bg-rose-100" : "bg-neutral-50 hover:bg-neutral-100")}
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium text-ink">{dealName(d)}</span>
          <span className="block truncate text-xs text-neutral-500">
            {compact ? [d.edital, d.tema].filter(Boolean).join(" · ") || fmtDay(d.dataEntrada) : [clientName(c), d.edital, d.tema, d.responsavel].filter(Boolean).join(" · ")}
            {isOpportunity(d) && ` · ${money(d.opp!.valor, true)}`}
          </span>
        </span>
        <StatusChip d={d} />
        <ChevronRight className="h-4 w-4 shrink-0 text-neutral-400" />
      </button>
    </li>
  );
}

/* ---------------- aba Projetos ---------------- */
export function ProjetosTab() {
  const { store, sector } = useCrm();
  const [q, setQ] = useState("");
  const [f, setF] = useState({ status: "analise", cliente: "", responsavel: "", tema: "" });
  const [add, setAdd] = useState(false);
  const base = store.deals.filter((d) => sector === "todos" || d.tipo === sector);
  const list = useMemo(
    () =>
      base
        .filter((d) => {
          if (f.status === "analise" && !(isInAnalysis(d) && !isOpportunity(d))) return false;
          if (f.status === "nogo" && d.status !== "nogo") return false;
          if (f.status === "go" && !isOpportunity(d)) return false;
          if (f.status === "pendente" && d.status !== "pendente") return false;
          if (f.status === "em_analise" && d.status !== "em_analise") return false;
          if (f.cliente && d.clientId !== f.cliente) return false;
          if (f.responsavel && d.responsavel !== f.responsavel) return false;
          if (f.tema && d.tema !== f.tema) return false;
          if (q && !norm(`${d.nome} ${d.edital} ${d.orgao} ${d.tema} ${clientName(store.clients.find((c) => c.id === d.clientId))}`).includes(norm(q))) return false;
          return true;
        })
        .sort((a, b) => b.dataEntrada.localeCompare(a.dataEntrada)),
    [base, f, q, store.clients]
  );
  const years = yearsOf(list.map((d) => d.anoEntrada)).filter((y) => list.some((d) => d.anoEntrada === y) || y === new Date().getFullYear());
  const nGo = base.filter(isOpportunity).length;
  const nNo = base.filter((d) => d.status === "nogo").length;
  const temas = [...new Set(store.deals.map((d) => d.tema).filter(Boolean))].sort();

  return (
    <div className="space-y-4">
      <div className={cn(card, "space-y-3 p-3 sm:p-4")}>
        <div className="flex flex-wrap gap-2">
          <SearchBox value={q} onChange={setQ} placeholder="Buscar por nome, edital, órgão ou tema" />
          <Btn kind="dark" onClick={() => setAdd(true)} disabled={!store.clients.length} title={store.clients.length ? undefined : "Cadastre um cliente primeiro"}>
            <Plus /> Projeto
          </Btn>
        </div>
        <div className="flex flex-wrap gap-2">
          <Select label="Situação" value={f.status} onChange={(v) => setF((x) => ({ ...x, status: v }))}>
            <option value="analise">Em análise (pendentes + em análise)</option>
            <option value="pendente">Só pendentes</option>
            <option value="em_analise">Só em análise</option>
            <option value="nogo">NO GO (reprovados)</option>
            <option value="go">GO (já viraram oportunidade)</option>
            <option value="">Todos</option>
          </Select>
          <Select label="Cliente" value={f.cliente} onChange={(v) => setF((x) => ({ ...x, cliente: v }))}>
            <option value="">Todos os clientes</option>
            {store.clients.map((c) => (
              <option key={c.id} value={c.id}>
                {clientName(c)}
              </option>
            ))}
          </Select>
          <Select label="Responsável" value={f.responsavel} onChange={(v) => setF((x) => ({ ...x, responsavel: v }))}>
            <option value="">Todo responsável</option>
            {store.people.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </Select>
          {temas.length > 0 && (
            <Select label="Tema" value={f.tema} onChange={(v) => setF((x) => ({ ...x, tema: v }))}>
              <option value="">Todo tema</option>
              {temas.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </Select>
          )}
        </div>
        {f.status === "analise" && (nGo > 0 || nNo > 0) && (
          <p className="px-1 text-xs text-neutral-500">
            {nGo > 0 && (
              <>
                {nGo} projeto(s) com GO saíram desta lista e estão em{" "}
                <button className="text-ink underline" onClick={() => setF((x) => ({ ...x, status: "go" }))}>
                  Oportunidades
                </button>
                .{" "}
              </>
            )}
            {nNo > 0 && (
              <>
                {nNo} reprovado(s) estão na{" "}
                <button className="text-rose-600 underline" onClick={() => setF((x) => ({ ...x, status: "nogo" }))}>
                  central de NO GO
                </button>
                .
              </>
            )}
          </p>
        )}
      </div>
      {!store.deals.length ? (
        <Empty
          icon={<FolderSearch />}
          title="Nenhum projeto ainda"
          text="Editais públicos, oportunidades privadas, demandas institucionais: tudo começa aqui, em análise, até receber GO ou NO GO."
          action={
            store.clients.length ? (
              <Btn kind="dark" onClick={() => setAdd(true)}>
                <Plus /> Novo projeto
              </Btn>
            ) : undefined
          }
        />
      ) : (
        years.map((y) => {
          const rows = list.filter((d) => d.anoEntrada === y);
          return (
            <YearBlock key={y} year={y} count={rows.length} extra={<span className="text-xs text-neutral-500">ano de entrada</span>}>
              <ul className="space-y-2">
                {rows.map((d) => (
                  <DealRow key={d.id} d={d} />
                ))}
                {!rows.length && <li className="px-1 text-sm text-neutral-400">Nada neste ano com esses filtros.</li>}
              </ul>
            </YearBlock>
          );
        })
      )}
      {add && <DealForm onClose={() => setAdd(false)} clientId={store.clients.length === 1 ? store.clients[0].id : undefined} />}
      {/* atalho para abrir oportunidade criada */}
    </div>
  );
}

/* ---------------- vínculo com o robô de editais ---------------- */
const PENDING = "olimpo:crm-leitor-vincular";
export function useEditalAutoLink(d: Deal) {
  const { store } = useCrm();
  const { editais } = useEditais();
  useEffect(() => {
    let p: { dealId: string; at: string } | null = null;
    try {
      p = JSON.parse(localStorage.getItem(PENDING) || "null");
    } catch {
      /* ignora */
    }
    if (!p || p.dealId !== d.id) return;
    const used = new Set(store.deals.flatMap((x) => x.editalIds));
    const novo = editais.filter((e) => e.criadoEm >= p!.at && !used.has(e.id)).sort((a, b) => a.criadoEm.localeCompare(b.criadoEm))[0];
    if (novo) {
      store.saveDeal({ ...d, editalIds: [...d.editalIds, novo.id] });
      localStorage.removeItem(PENDING);
    }
  }, [editais, d, store]);
}

export function EditalCard({ e, onImport, onUnlink }: { e: Edital; onImport?: () => void; onUnlink?: () => void }) {
  const score = editalScore(e);
  const rec = recommendation(score);
  return (
    <div className="rounded-2xl bg-ink p-4 text-white">
      <div className="flex flex-wrap items-start gap-3">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full border-2 border-acid text-sm font-semibold">{score ?? "—"}</span>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-white/50">
            <Bot className="h-3.5 w-3.5" /> Leitura do robô de editais
          </p>
          <p className="truncate font-medium">{e.nome}</p>
          <p className="text-xs text-white/60">
            {e.status === "analisando" ? "Analisando…" : e.status === "erro" ? "A análise falhou" : `Recomendação: ${rec.label}`}
            {e.resumo.sessaoData && ` · sessão ${fmtDay(e.resumo.sessaoData)}`}
            {e.resumo.valorTotal && ` · ${e.resumo.valorTotal}`}
          </p>
        </div>
      </div>
      {e.resumo.objeto && <p className="mt-2 line-clamp-3 text-sm text-white/75">{e.resumo.objeto}</p>}
      {e.riscos.length > 0 && (
        <ul className="mt-2 space-y-0.5 text-xs text-white/70">
          {e.riscos.slice(0, 3).map((r, i) => (
            <li key={i}>
              <span className={cn("mr-1", r.gravidade === "alta" ? "text-rose-300" : "text-amber-200")}>●</span>
              {r.titulo}
            </li>
          ))}
        </ul>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <Btn kind="lime" className="h-8 px-3" onClick={() => openInLeitor(e.id)}>
          <ExternalLink /> Abrir no robô
        </Btn>
        {onImport && (
          <Btn className="h-8 border-white/15 bg-white/10 px-3 text-white hover:bg-white/20" onClick={onImport}>
            Preencher análise com o edital
          </Btn>
        )}
        {onUnlink && (
          <Btn kind="ghost" className="h-8 px-3 text-white/60 hover:bg-white/10 hover:text-white" onClick={onUnlink}>
            Desvincular
          </Btn>
        )}
      </div>
    </div>
  );
}

/* ---------------- análises + decisão GO / NO GO ---------------- */
export function AnaliseDecisao({ d }: { d: Deal }) {
  const { store } = useCrm();
  const { editais, error } = useEditais();
  const [form, setForm] = useState<Analysis | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [dec, setDec] = useState<{ resultado: AnalysisResult; data: string; responsavel: string; justificativa: string; analysisId?: string } | null>(null);
  useEditalAutoLink(d);
  const linked = d.editalIds.map((id) => editais.find((e) => e.id === id)).filter(Boolean) as Edital[];
  const used = new Set(store.deals.flatMap((x) => x.editalIds));
  const free = editais.filter((e) => !used.has(e.id));
  const isOpp = isOpportunity(d);

  const newAnalysis = (tipo: Sector, e?: Edital): Analysis => ({
    id: uid(),
    tipo,
    campos:
      tipo === "publico"
        ? {
            edital: [e?.resumo.modalidade, e?.resumo.numero].filter(Boolean).join(" ") || d.edital,
            orgao: e?.resumo.orgao || d.orgao,
            objeto: e?.resumo.objeto || d.descricao,
            prazos: e ? [e.resumo.sessaoData && `Sessão: ${fmtDay(e.resumo.sessaoData)} ${e.resumo.sessaoHora ?? ""}`, e.resumo.prazoExecucao && `Execução: ${e.resumo.prazoExecucao}`].filter(Boolean).join("\n") : d.prazo,
            viabComercial: e?.resumo.valorTotal ? `Valor estimado: ${e.resumo.valorTotal}` : "",
            requisitos: e?.riscos.length ? e.riscos.map((r) => `• ${r.titulo}${r.fonte ? ` (${r.fonte})` : ""}`).join("\n") : "",
          }
        : { empresa: d.orgao || clientName(store.clients.find((c) => c.id === d.clientId)), escopo: d.descricao },
    parecer: "",
    resultado: "em_analise",
    responsavel: store.me,
    data: today(),
    editalId: e?.id,
    criadoEm: nowIso(),
  });

  return (
    <div className="space-y-4">
      {/* robô de editais */}
      <section className={cn(card, "space-y-3 p-4 sm:p-5")}>
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-semibold text-ink">Analisador de edital</h3>
          <span className="text-xs text-neutral-500">leituras do robô ligadas a este projeto</span>
        </div>
        {linked.map((e) => (
          <EditalCard
            key={e.id}
            e={e}
            onImport={isOpp ? undefined : () => setForm(newAnalysis("publico", e))}
            onUnlink={() => store.saveDeal({ ...d, editalIds: d.editalIds.filter((x) => x !== e.id) })}
          />
        ))}
        {error === "sem-conta" ? (
          <p className="text-sm text-neutral-500">O robô de editais funciona com a conta na nuvem do Olimpo.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {free.length > 0 && (
              <select aria-label="Vincular leitura existente" value="" onChange={(ev) => ev.target.value && store.saveDeal({ ...d, editalIds: [...d.editalIds, ev.target.value] })} className={cn(inp, "w-auto max-w-full rounded-full")}>
                <option value="">Vincular uma leitura já feita…</option>
                {free.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.nome}
                  </option>
                ))}
              </select>
            )}
            <Btn
              onClick={() => {
                localStorage.setItem(PENDING, JSON.stringify({ dealId: d.id, at: new Date().toISOString() }));
                openInLeitor();
              }}
            >
              <Bot /> Ler novo edital com o robô
            </Btn>
          </div>
        )}
      </section>

      {/* análises */}
      <section className={cn(card, "p-4 sm:p-5")}>
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-semibold text-ink">Análises</h3>
          <Chip>{d.analises.length}</Chip>
          {!isOpp && (
            <span className="ml-auto flex gap-2">
              <Btn className="h-8 px-3" onClick={() => setForm(newAnalysis("publico"))}>
                <Plus /> Análise pública
              </Btn>
              <Btn className="h-8 px-3" onClick={() => setForm(newAnalysis("privado"))}>
                <Plus /> Análise privada
              </Btn>
            </span>
          )}
        </div>
        <ul className="mt-3 space-y-3">
          {[...d.analises].reverse().map((a) => (
            <li key={a.id} className="rounded-2xl bg-neutral-50 p-3.5">
              <div className="flex flex-wrap items-center gap-2">
                <SectorChip s={a.tipo} />
                <Chip cls={RESULT[a.resultado].cls}>Parecer: {RESULT[a.resultado].label}</Chip>
                <span className="text-xs text-neutral-500">
                  {a.responsavel} · {fmtDay(a.data)}
                </span>
                {!isOpp && (
                  <span className="ml-auto flex gap-1">
                    <Btn kind="ghost" className="h-7 px-2 text-xs" onClick={() => setForm(a)}>
                      Editar
                    </Btn>
                    {(a.resultado === "go" || a.resultado === "nogo") && (
                      <Btn kind="dark" className="h-7 px-3 text-xs" onClick={() => setDec({ resultado: a.resultado, data: today(), responsavel: store.me, justificativa: a.parecer, analysisId: a.id })}>
                        Aplicar decisão
                      </Btn>
                    )}
                  </span>
                )}
              </div>
              <dl className="mt-2 grid gap-2 sm:grid-cols-2">
                {ANALYSIS_FIELDS[a.tipo]
                  .filter((f) => a.campos[f.key])
                  .map((f) => (
                    <div key={f.key} className={cn(f.area && "sm:col-span-2")}>
                      <dt className="text-xs text-neutral-500">{f.label}</dt>
                      <dd className="whitespace-pre-line text-sm text-ink">{a.campos[f.key]}</dd>
                    </div>
                  ))}
              </dl>
              {a.parecer && (
                <p className="mt-2 rounded-xl bg-white p-2.5 text-sm text-ink">
                  <b>Parecer: </b>
                  {a.parecer}
                </p>
              )}
            </li>
          ))}
          {!d.analises.length && <li className="text-sm text-neutral-400">Nenhuma análise registrada.</li>}
        </ul>
      </section>

      {/* decisão */}
      <section className={cn("rounded-[26px] p-4 sm:p-5", d.status === "nogo" ? "bg-rose-50 ring-1 ring-rose-200" : isOpp ? "bg-emerald-50" : "bg-white")}>
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-semibold text-ink">Decisão GO / NO GO</h3>
          <Chip cls={RESULT[d.status].cls}>{RESULT[d.status].label}</Chip>
          {d.dataDecisao && <span className="text-xs text-neutral-500">decidido em {fmtDay(d.dataDecisao)} (ano {d.anoDecisao})</span>}
        </div>
        {isOpp ? (
          <p className="mt-2 text-sm text-emerald-900">
            Recebeu GO e virou oportunidade em {fmtDay(d.dataConversao)} (ano de conversão {d.anoConversao}). Para desistir, encerre a oportunidade como NO GO na aba Visão geral.
          </p>
        ) : (
          <div className="mt-3 flex flex-wrap gap-2">
            <Btn kind="dark" className="bg-emerald-600 hover:bg-emerald-700" onClick={() => setDec({ resultado: "go", data: today(), responsavel: store.me, justificativa: "" })}>
              <ThumbsUp /> GO: vira oportunidade
            </Btn>
            <Btn kind="danger" onClick={() => setDec({ resultado: "nogo", data: today(), responsavel: store.me, justificativa: "" })}>
              <ThumbsDown /> NO GO
            </Btn>
            {d.status === "nogo" && (
              <Btn onClick={() => setDec({ resultado: "em_analise", data: today(), responsavel: store.me, justificativa: "" })}>
                <RotateCcw /> Reabrir análise
              </Btn>
            )}
            {d.status === "pendente" && (
              <Btn onClick={() => store.decide(d.id, { resultado: "em_analise", data: today(), responsavel: store.me, justificativa: "Análise iniciada" })}>
                <ClipboardCheck /> Iniciar análise
              </Btn>
            )}
          </div>
        )}
        {d.decisoes.length > 0 && (
          <ol className="mt-4 space-y-2 border-l-2 border-neutral-200 pl-4">
            {[...d.decisoes].reverse().map((x) => (
              <li key={x.id} className="relative text-sm">
                <span className={cn("absolute -left-[23px] top-1 h-3 w-3 rounded-full", x.resultado === "go" ? "bg-emerald-500" : x.resultado === "nogo" ? "bg-rose-600" : "bg-neutral-400")} />
                <b>{RESULT[x.resultado].label}</b> · {fmtDay(x.data)} (ano {x.ano}) · {x.responsavel}
                {x.justificativa && <span className="block text-neutral-600">{x.justificativa}</span>}
              </li>
            ))}
          </ol>
        )}
      </section>

      {form && (
        <AnalysisForm
          a={form}
          onClose={() => setForm(null)}
          onSave={(a) => {
            const e = store.saveAnalysis(d.id, a);
            if (e) return setErr(e);
            setForm(null);
          }}
          onDelete={d.analises.some((x) => x.id === form.id) ? () => (store.removeAnalysis(d.id, form.id), setForm(null)) : undefined}
        />
      )}
      {dec && (
        <Modal
          title={dec.resultado === "go" ? "Registrar GO" : dec.resultado === "nogo" ? "Registrar NO GO" : "Reabrir análise"}
          onClose={() => setDec(null)}
          footer={
            <>
              <span className="flex-1" />
              <Btn onClick={() => setDec(null)}>Cancelar</Btn>
              <Btn
                kind={dec.resultado === "nogo" ? "danger" : "dark"}
                onClick={() => {
                  const e = store.decide(d.id, dec);
                  if (e) return setErr(e);
                  setDec(null);
                }}
              >
                <Check /> Confirmar
              </Btn>
            </>
          }
        >
          <div className="space-y-3">
            {dec.resultado === "go" && (
              <p className="rounded-2xl bg-emerald-50 p-3 text-sm text-emerald-900">
                O projeto sai da lista de Projetos e entra em Oportunidades, no mesmo registro: dados, documentos, atividades, contatos e histórico continuam com ele.
              </p>
            )}
            {dec.resultado === "nogo" && <p className="rounded-2xl bg-rose-50 p-3 text-sm text-rose-900">O projeto fica registrado como reprovado, com tudo o que foi feito, e passa para a central de NO GO. Ele não vira oportunidade.</p>}
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Data da decisão" hint={`ano ${yearOf(dec.data) ?? "—"}`}>
                <input type="date" value={dec.data} onChange={(e) => setDec({ ...dec, data: e.target.value })} className={inp} />
              </Field>
              <Field label="Responsável">
                <input value={dec.responsavel} onChange={(e) => setDec({ ...dec, responsavel: e.target.value })} className={inp} list="crm-people-dec" />
                <PeopleList id="crm-people-dec" people={store.people} />
              </Field>
              <Field label="Justificativa" req={dec.resultado !== "em_analise"} className="sm:col-span-2">
                <textarea rows={3} autoFocus value={dec.justificativa} onChange={(e) => setDec({ ...dec, justificativa: e.target.value })} className={cn(inp, "resize-y")} />
              </Field>
            </div>
            <ErrorLine msg={err} />
          </div>
        </Modal>
      )}
    </div>
  );
}

function AnalysisForm({ a: initial, onClose, onSave, onDelete }: { a: Analysis; onClose: () => void; onSave: (a: Analysis) => void; onDelete?: () => void }) {
  const { store } = useCrm();
  const [a, setA] = useState(initial);
  const setCampo = (k: string, v: string) => setA((x) => ({ ...x, campos: { ...x.campos, [k]: v } }));
  return (
    <Modal
      wide
      title={`Análise ${a.tipo === "publico" ? "pública" : "privada"}`}
      onClose={onClose}
      footer={
        <>
          {onDelete && (
            <Btn kind="ghost" className="text-rose-600" onClick={() => window.confirm("Apagar esta análise?") && onDelete()}>
              <Trash2 /> Apagar
            </Btn>
          )}
          <span className="flex-1" />
          <Btn onClick={onClose}>Cancelar</Btn>
          <Btn kind="dark" onClick={() => onSave(a)}>
            Salvar análise
          </Btn>
        </>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        {ANALYSIS_FIELDS[a.tipo].map((f) => (
          <Field key={f.key} label={f.label} className={cn(f.area && "sm:col-span-2")}>
            {f.area ? (
              <textarea rows={3} value={a.campos[f.key] ?? ""} onChange={(e) => setCampo(f.key, e.target.value)} className={cn(inp, "resize-y")} />
            ) : (
              <input value={a.campos[f.key] ?? ""} onChange={(e) => setCampo(f.key, e.target.value)} className={inp} />
            )}
          </Field>
        ))}
        <Field label="Parecer" className="sm:col-span-2">
          <textarea rows={3} value={a.parecer} onChange={(e) => setA({ ...a, parecer: e.target.value })} className={cn(inp, "resize-y")} placeholder="Conclusão e recomendação" />
        </Field>
        <Field label="Resultado da análise">
          <div className="grid grid-cols-2 gap-1 rounded-2xl bg-neutral-50 p-1 sm:grid-cols-4">
            {(Object.keys(RESULT) as AnalysisResult[]).map((r) => (
              <button key={r} type="button" onClick={() => setA({ ...a, resultado: r })} className={cn("rounded-xl py-1.5 text-xs font-medium", a.resultado === r ? RESULT[r].cls : "text-neutral-500")}>
                {RESULT[r].label}
              </button>
            ))}
          </div>
        </Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Responsável">
            <input value={a.responsavel} onChange={(e) => setA({ ...a, responsavel: e.target.value })} className={inp} list="crm-people-a" />
            <PeopleList id="crm-people-a" people={store.people} />
          </Field>
          <Field label="Data">
            <input type="date" value={a.data} onChange={(e) => setA({ ...a, data: e.target.value })} className={inp} />
          </Field>
        </div>
      </div>
      <p className="mt-3 text-xs text-neutral-500">O resultado da análise é a recomendação. A decisão oficial GO/NO GO é registrada no quadro “Decisão”, com justificativa e data.</p>
    </Modal>
  );
}

