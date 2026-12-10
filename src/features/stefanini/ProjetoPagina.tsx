/**
 * Tela de um projeto do cliente: visão geral (negócio e técnico), oportunidades vinculadas,
 * pessoas, atividades, histórico e a leitura do edital feita pelo robô (Leitor de Edital).
 * Um cliente tem vários projetos; um projeto pode ter nascido de um edital ou ser uma
 * demanda de um cliente já ativo (aí o edital é opcional).
 */
import { useEffect, useState } from "react";
import { ArrowLeft, Bot, ChevronRight, ExternalLink, History, Lightbulb, Link2, Plus, RefreshCw, ScrollText, Trash2, Unlink, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { whiteCard } from "@/features/cofrinho/ui";
import {
  EVENT_TYPES,
  PROJECT_HEALTH,
  PROJECT_KIND,
  PROJECT_STATUS,
  STAGES,
  brl,
  brlShort,
  fmtDate,
  isActivityLate,
  isOpen,
  type Opportunity,
  type Project,
  type StefaniniStore,
} from "./data";
import { brandOf, brandVars } from "./marca";
import { BrandSeal, brandBackground } from "./ClienteCard";
import { ProjectPanel } from "./Projeto";
import { Atividades } from "./Atividades";
import { EventForm } from "./ClienteDetalhe";
import { ContactMini, OppCard, OppEditor } from "./parts";
import { contactInsight } from "./perfil";
import {
  DECISAO,
  SCORE_PARTS,
  clearPending,
  daysUntil,
  editalScore,
  openInLeitor,
  parseMoney,
  pendingFor,
  recommendation,
  startReadingFor,
  useEditais,
  type Edital,
} from "./editais";

export function ProjetoPagina({ store, projectId, onBack }: { store: StefaniniStore; projectId: number; onBack: () => void }) {
  const { projects, clients, contacts, opps, setOpps, events, setEvents, activities } = store;
  const project = projects.find((p) => p.id === projectId);
  const client = project && clients.find((c) => c.id === project.clientId);
  const [editOpp, setEditOpp] = useState<number | "new" | null>(null);
  const ed = useEditais();

  /* veio de "Ler novo edital com o robô": liga o primeiro edital criado depois disso */
  useEffect(() => {
    if (!project) return;
    const at = pendingFor(project.id);
    if (!at || !ed.loaded) return;
    const taken = new Set(projects.flatMap((p) => p.editalIds ?? []));
    const fresh = ed.editais.filter((e) => e.criadoEm > at && !taken.has(e.id)).sort((a, b) => (a.criadoEm < b.criadoEm ? -1 : 1))[0];
    if (fresh) {
      store.linkEdital(project.id, fresh.id);
      clearPending();
    }
  }, [ed.editais, ed.loaded, project, projects, store]);

  if (!project || !client) return null;

  const brand = brandOf(client);
  const onBrand = brand.ink === "#ffffff";
  const muted = onBrand ? "rgba(255,255,255,.75)" : "rgba(0,0,0,.6)";
  const glass = onBrand ? "rgba(255,255,255,.13)" : "rgba(255,255,255,.5)";
  const kind = project.kind ?? "demanda";
  const linkedIds = project.editalIds ?? [];
  const linked = linkedIds.map((id) => ({ id, e: ed.editais.find((x) => x.id === id) }));
  const mainEdital = linked.find((x) => x.e)?.e;
  const score = mainEdital ? editalScore(mainEdital) : null;
  const session = mainEdital ? daysUntil(mainEdital.resumo.sessaoData) : null;

  const people = contacts.filter((c) => c.clientId === client.id && project.contactIds.includes(c.id));
  const theirOpps = opps.filter((o) => o.projectId === project.id);
  const openOpps = theirOpps.filter(isOpen);
  const acts = activities.filter((a) => a.projectId === project.id && a.status !== "feita");
  const late = acts.filter(isActivityLate).length;
  const history = events.filter((e) => e.projectId === project.id).sort((a, b) => (a.date < b.date ? 1 : -1));
  const st = PROJECT_STATUS[project.status];
  const hl = PROJECT_HEALTH[project.health];

  const oppEditor = (o?: Opportunity) => (
    <OppEditor
      key={o?.id ?? "new"}
      opp={o}
      clientId={client.id}
      projectId={project.id}
      projects={projects.filter((p) => p.clientId === client.id).map((p) => ({ id: p.id, name: p.name }))}
      onCancel={() => setEditOpp(null)}
      onDelete={
        o
          ? () => {
              setOpps((l) => l.filter((x) => x.id !== o.id));
              setEditOpp(null);
            }
          : undefined
      }
      onSave={(n) => {
        setOpps((l) => (l.some((x) => x.id === n.id) ? l.map((x) => (x.id === n.id ? n : x)) : [...l, n]));
        setEditOpp(null);
      }}
    />
  );

  const editalBlock = <EditalSection store={store} project={project} ed={ed} linked={linked} compact={kind === "demanda" && !linkedIds.length} />;

  return (
    <div className="space-y-5" data-testid="projeto-pagina" style={brandVars(client) as React.CSSProperties}>
      {/* trilha: cliente › projeto */}
      <nav className="flex flex-wrap items-center gap-2 text-sm" aria-label="Caminho">
        <button onClick={onBack} className="flex items-center gap-2 rounded-full bg-white px-4 py-2 hover:bg-neutral-200">
          <ArrowLeft className="h-4 w-4" /> {client.name}
        </button>
        <ChevronRight className="h-4 w-4 text-neutral-400" />
        <span className="truncate text-neutral-600">{project.name}</span>
      </nav>

      {/* ---------- cabeçalho do projeto, nas cores do cliente ---------- */}
      <header className="grain overflow-hidden rounded-[30px] p-5 shadow-[0_18px_40px_-22px_rgba(0,0,0,.55)] sm:p-7" style={brandBackground(client)}>
        <div className="flex flex-wrap items-center gap-3">
          <BrandSeal client={client} size={48} />
          <button onClick={onBack} className="rounded-full px-3 py-1 text-xs font-semibold" style={{ background: glass }}>
            {client.name}
          </button>
          <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-ink">
            {kind === "edital" ? <ScrollText className="mr-1 inline h-3.5 w-3.5" /> : <Users className="mr-1 inline h-3.5 w-3.5" />}
            {PROJECT_KIND[kind].label}
          </span>
          <span className={cn("rounded-full px-2.5 py-1 text-xs font-semibold", st.cls)}>{st.label}</span>
          <span className="flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium" style={{ background: glass }}>
            <span className="h-2 w-2 rounded-full" style={{ background: hl.color }} /> {hl.label}
          </span>
        </div>
        <h2 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">{project.name}</h2>
        <p className="mt-2 max-w-3xl text-[15px] leading-relaxed" style={{ color: project.summary ? undefined : muted }}>
          {project.summary || mainEdital?.resumo.objeto || "Descreva o projeto no lápis da visão geral, logo abaixo."}
        </p>
        <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
          {[
            ["Contrato", project.contractValue ? brlShort(project.contractValue) : mainEdital?.resumo.valorTotal ? `${brlShort(parseMoney(mainEdital.resumo.valorTotal))}*` : "—", project.period || (project.contractValue ? "valor do projeto" : mainEdital ? "*estimado no edital" : "sem valor")],
            ["Oportunidades", String(openOpps.length), openOpps.length ? `${brlShort(openOpps.reduce((a, o) => a + o.value, 0))} em aberto` : "nenhuma aberta"],
            ["Atividades", String(acts.length), late ? `${late} atrasada(s)` : "em aberto"],
            ["Pessoas", String(people.length), "do cliente no projeto"],
            ["Score do edital", score == null ? "—" : String(score), score == null ? (linkedIds.length ? "aguardando leitura" : "sem edital") : recommendation(score).label],
            ["Sessão", session == null ? "—" : session < 0 ? "encerrada" : session === 0 ? "hoje" : `${session} dias`, mainEdital?.resumo.sessaoData ? fmtDate(mainEdital.resumo.sessaoData) + (mainEdital.resumo.sessaoHora ? ` · ${mainEdital.resumo.sessaoHora}` : "") : "sem data"],
          ].map(([k, v, n]) => (
            <div key={k} className="min-w-0 rounded-2xl px-3 py-2.5 backdrop-blur-sm" style={{ background: glass }}>
              <p className="truncate text-[11px]" style={{ color: muted }}>
                {k}
              </p>
              <p className="truncate text-xl font-semibold tabular-nums leading-tight">{v}</p>
              <p className="truncate text-[11px]" style={{ color: muted }}>
                {n}
              </p>
            </div>
          ))}
        </div>
      </header>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-5">
          {kind === "edital" && editalBlock}
          <ProjectPanel store={store} project={project} title="Visão geral do projeto" />
          <Atividades store={store} clientId={client.id} projectId={project.id} />
          {kind !== "edital" && editalBlock}
        </div>

        <div className="min-w-0 space-y-5">
          {/* oportunidades vinculadas */}
          <section className={whiteCard} aria-labelledby="proj-opps">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <Title id="proj-opps" icon={<Lightbulb />} title="Oportunidades vinculadas" subtitle={`${brl.format(openOpps.reduce((a, o) => a + o.value, 0))} em aberto`} />
              <Button variant="lime" className="h-9 px-4" onClick={() => setEditOpp("new")}>
                <Plus /> Anotar
              </Button>
            </div>
            <div className="mt-4 space-y-3">
              {editOpp === "new" && oppEditor()}
              {theirOpps.length === 0 && editOpp !== "new" && <p className="text-sm text-neutral-500">Nenhuma oportunidade ligada a este projeto.</p>}
              {theirOpps.map((o) =>
                editOpp === o.id ? (
                  oppEditor(o)
                ) : (
                  <OppCard key={o.id} opp={o} onEdit={() => setEditOpp(o.id)} onStage={(s) => setOpps((l) => l.map((x) => (x.id === o.id ? { ...x, stage: s, probability: STAGES.find((y) => y.id === s)!.prob } : x)))} />
                )
              )}
            </div>
          </section>

          {/* pessoas */}
          <section className={whiteCard}>
            <Title icon={<Users />} title="Pessoas no projeto" subtitle={people.length ? `${people.length} pessoa(s) do cliente` : "Vincule as pessoas no lápis da visão geral"} />
            <div className="mt-3 grid gap-2">
              {people.map((c) => (
                <ContactMini key={c.id} contact={c} insight={contactInsight(c, events, opps, activities)} />
              ))}
            </div>
          </section>

          {/* histórico do projeto */}
          <section className={whiteCard} aria-labelledby="proj-hist">
            <Title id="proj-hist" icon={<History />} title="Histórico do projeto" subtitle="Reuniões, ligações, propostas e entregas deste projeto" />
            <EventForm
              people={contacts.filter((c) => c.clientId === client.id)}
              projectId={project.id}
              onAdd={(e) => setEvents((l) => [...l, { ...e, id: Date.now(), clientId: client.id, projectId: project.id }])}
            />
            <ol className="mt-4">
              {history.length === 0 && <li className="py-4 text-center text-sm text-neutral-500">Nada registrado ainda.</li>}
              {history.map((e, i) => {
                const who = contacts.find((c) => c.id === e.contactId);
                return (
                  <li key={e.id} className="flex gap-3">
                    <div className="flex w-4 flex-col items-center">
                      <span className={cn("mt-1.5 h-3 w-3 shrink-0 rounded-full ring-4 ring-white", EVENT_TYPES[e.type].dot)} />
                      {i < history.length - 1 && <span className="w-px flex-1 bg-neutral-200" />}
                    </div>
                    <div className="mb-4 min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-x-2 text-xs text-neutral-500">
                        <span className="font-medium text-ink">{fmtDate(e.date)}</span> {EVENT_TYPES[e.type].label}
                        {who && <span>· com {who.name}</span>}
                        <button onClick={() => setEvents((l) => l.filter((x) => x.id !== e.id))} aria-label={`Excluir registro ${e.title}`} className="ml-auto text-neutral-300 hover:text-red-600">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </p>
                      <p className="text-sm font-medium">{e.title}</p>
                      {e.text && <p className="text-sm text-neutral-600">{e.text}</p>}
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>
        </div>
      </div>
    </div>
  );
}

function Title({ id, icon, title, subtitle }: { id?: string; icon: React.ReactNode; title: string; subtitle?: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full [&_svg]:h-4 [&_svg]:w-4" style={{ background: "var(--brand)", color: "var(--brand-ink, #fff)" }}>
        {icon}
      </span>
      <div className="min-w-0">
        <p id={id} className="text-xl font-light">
          {title}
        </p>
        {subtitle && <p className="text-sm text-neutral-500">{subtitle}</p>}
      </div>
    </div>
  );
}

/* ======================= edital(is) do projeto: leitura do robô ======================= */
function EditalSection({
  store,
  project,
  ed,
  linked,
  compact,
}: {
  store: StefaniniStore;
  project: Project;
  ed: ReturnType<typeof useEditais>;
  linked: { id: string; e?: Edital }[];
  compact: boolean;
}) {
  const [pick, setPick] = useState("");
  const taken = new Set(store.projects.flatMap((p) => p.editalIds ?? []));
  const free = ed.editais.filter((e) => !taken.has(e.id));
  const waiting = pendingFor(project.id);

  const actions = (
    <div className="flex flex-wrap items-center gap-2">
      {free.length > 0 && (
        <div className="flex min-w-0 flex-1 gap-2 sm:flex-none">
          <select value={pick} onChange={(e) => setPick(e.target.value)} aria-label="Escolher edital já lido" className="h-9 min-w-0 flex-1 rounded-full bg-[#f2f2ee] px-3 text-sm outline-none sm:w-64 sm:flex-none">
            <option value="">Vincular edital já lido…</option>
            {free.map((e) => (
              <option key={e.id} value={e.id}>
                {e.nome}
              </option>
            ))}
          </select>
          <Button
            variant="light"
            className="h-9 px-3"
            disabled={!pick}
            onClick={() => {
              store.linkEdital(project.id, pick);
              if (!project.kind) store.saveProject({ ...project, kind: "edital", editalIds: [...(project.editalIds ?? []), pick] });
              setPick("");
            }}
          >
            <Link2 /> Vincular
          </Button>
        </div>
      )}
      <Button variant="lime" className="h-9 px-4" onClick={() => startReadingFor(project.id)}>
        <Bot /> Ler novo edital com o robô
      </Button>
    </div>
  );

  if (compact)
    return (
      <section className={cn(whiteCard, "border-2 border-dashed border-neutral-200 bg-white/70")} data-testid="projeto-edital">
        <Title icon={<Bot />} title="Edital" subtitle="Este projeto é uma demanda do cliente. Se houver um edital ligado a ele, o robô lê e o resumo aparece aqui." />
        <div className="mt-4">{actions}</div>
      </section>
    );

  return (
    <section className={whiteCard} aria-labelledby="proj-edital" data-testid="projeto-edital">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <Title id="proj-edital" icon={<Bot />} title="Leitura do edital (robô)" subtitle={linked.length ? `${linked.length} edital(is) ligado(s) a este projeto` : "Nenhum edital ligado ainda"} />
        <button onClick={ed.reload} aria-label="Atualizar leituras" className={cn("grid h-9 w-9 place-items-center rounded-full bg-[#f2f2ee] hover:bg-neutral-200", ed.loading && "animate-spin")}>
          <RefreshCw className="h-4 w-4" />
        </button>
      </div>

      {ed.error === "sem-conta" && <p className="mt-3 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900">O robô de editais guarda as leituras na sua conta na nuvem. Entre com ela para ver e vincular editais.</p>}
      {ed.error === "falhou" && <p className="mt-3 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-800">Não consegui buscar as leituras agora. Tente atualizar.</p>}
      {waiting && !linked.length && (
        <p className="mt-3 rounded-2xl bg-acid-soft px-4 py-3 text-sm">Esperando o edital que você está lendo no robô: assim que ele for enviado, entra neste projeto sozinho.</p>
      )}

      <div className="mt-4 space-y-4">
        {linked.map(({ id, e }) =>
          e ? (
            <EditalCard key={id} e={e} onUnlink={() => store.unlinkEdital(project.id, id)} onUseValue={project.contractValue ? undefined : () => store.saveProject({ ...project, contractValue: parseMoney(e.resumo.valorTotal) })} />
          ) : (
            <div key={id} className="flex items-center gap-3 rounded-2xl bg-[#f6f6f3] px-4 py-3 text-sm text-neutral-600">
              {ed.loaded ? "Leitura não encontrada (foi excluída no robô?)." : "Carregando leitura…"}
              {ed.loaded && (
                <button onClick={() => store.unlinkEdital(project.id, id)} className="ml-auto text-red-600 underline">
                  Desvincular
                </button>
              )}
            </div>
          )
        )}
      </div>
      <div className="mt-4">{actions}</div>
    </section>
  );
}

function EditalCard({ e, onUnlink, onUseValue }: { e: Edital; onUnlink: () => void; onUseValue?: () => void }) {
  const r = e.resumo;
  const score = editalScore(e);
  const rec = recommendation(score);
  const days = daysUntil(r.sessaoData);
  const dec = e.decisao?.v ? DECISAO[e.decisao.v] : null;
  const top = [...e.riscos].sort((a, b) => (a.gravidade === "alta" ? -1 : 0) - (b.gravidade === "alta" ? -1 : 0)).slice(0, 3);
  return (
    <article className="overflow-hidden rounded-[24px] bg-[#0d0f12] text-white" data-edital={e.nome}>
      <div className="flex flex-wrap items-start gap-4 p-4 sm:p-5">
        {/* score */}
        <div className="grid h-[88px] w-[88px] shrink-0 place-items-center rounded-full" style={{ background: `conic-gradient(${rec.color} ${(score ?? 0) * 3.6}deg, rgba(255,255,255,.1) 0)` }}>
          <div className="grid h-[72px] w-[72px] place-items-center rounded-full bg-[#0d0f12] text-center">
            <span className="text-2xl font-light leading-none">{score ?? "—"}</span>
            <span className="text-[10px] text-white/50">score</span>
          </div>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-lg font-medium leading-snug">{e.nome}</p>
            {e.status !== "pronto" && (
              <span className={cn("rounded-full px-2 py-0.5 text-[11px]", e.status === "analisando" ? "bg-amber-400/20 text-amber-200" : "bg-red-500/20 text-red-200")}>
                {e.status === "analisando" ? "Robô lendo…" : "Erro na leitura"}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-sm text-white/60">{[r.orgao, r.modalidade, r.numero].filter(Boolean).join(" · ") || `${e.nPaginas} página(s)`}</p>
          <div className="mt-2 flex flex-wrap gap-2 text-xs">
            <span className="rounded-full px-2.5 py-1 font-semibold" style={{ background: rec.color, color: "#fff" }}>
              Robô: {rec.label}
            </span>
            {dec && (
              <span className="rounded-full bg-white px-2.5 py-1 font-semibold" style={{ color: dec.color }}>
                Decisão da equipe: {dec.label}
              </span>
            )}
            {days != null && (
              <span className={cn("rounded-full px-2.5 py-1", days < 0 ? "bg-white/10 text-white/60" : days <= 7 ? "bg-red-500/25 text-red-100" : "bg-white/10")}>
                Sessão {days < 0 ? "encerrada" : days === 0 ? "hoje" : `em ${days} dias`} · {fmtDate(r.sessaoData!)}
                {r.sessaoHora ? ` ${r.sessaoHora}` : ""}
              </span>
            )}
          </div>
        </div>
      </div>

      {r.objeto && <p className="px-4 text-sm leading-relaxed text-white/85 sm:px-5">{r.objeto}</p>}

      <dl className="mt-4 grid grid-cols-2 gap-px bg-white/5 text-sm">
        {[
          ["Valor estimado", r.valorTotal],
          ["Critério", r.criterio],
          ["Plataforma", r.plataforma],
          ["Execução", r.prazoExecucao],
        ].map(([k, v]) => (
          <div key={k} className="min-w-0 bg-[#0d0f12] px-4 py-3">
            <dt className="text-[11px] text-white/45">{k}</dt>
            <dd className="break-words" title={v}>
              {v || "—"}
            </dd>
          </div>
        ))}
      </dl>

      {score != null && e.scores && (
        <div className="grid gap-x-6 gap-y-2 px-4 pt-4 sm:grid-cols-2 sm:px-5">
          {Object.entries(SCORE_PARTS).map(([k, [w, label]]) => {
            const n = Math.max(0, Math.min(100, Number(e.scores?.[k]?.n) || 0));
            return (
              <div key={k} className="text-xs">
                <div className="flex justify-between text-white/60">
                  <span>
                    {label} <span className="text-white/35">({w}%)</span>
                  </span>
                  <span className="tabular-nums text-white">{n}</span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div className="h-full rounded-full" style={{ width: `${n}%`, background: n >= 75 ? "#22c55e" : n >= 50 ? "#f59e0b" : "#ef4444" }} />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {top.length > 0 && (
        <div className="px-4 pt-4 sm:px-5">
          <p className="text-[11px] uppercase tracking-wide text-white/45">Principais riscos</p>
          <ul className="mt-2 space-y-2">
            {top.map((x) => (
              <li key={x.titulo} className="flex gap-2 text-sm">
                <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", x.gravidade === "alta" ? "bg-red-500" : x.gravidade === "media" || x.gravidade === "média" ? "bg-amber-400" : "bg-white/40")} />
                <span className="min-w-0">
                  <b className="font-medium">{x.titulo}</b>
                  {x.fonte && <span className="text-white/45"> · {x.fonte}</span>}
                  {x.detalhe && <span className="block text-white/65">{x.detalhe}</span>}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {e.decisao?.nota && <p className="mx-4 mt-4 rounded-2xl bg-white/5 px-3 py-2 text-sm text-white/80 sm:mx-5">“{e.decisao.nota}”</p>}

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/10 p-4 sm:px-5">
        <button onClick={() => openInLeitor(e.id)} className="inline-flex h-10 items-center gap-2 rounded-full bg-white pl-4 pr-1 text-sm font-medium text-ink hover:bg-neutral-100">
          Abrir leitura completa no robô
          <span className="grid h-8 w-8 place-items-center rounded-full bg-ink text-white">
            <ExternalLink className="h-4 w-4" />
          </span>
        </button>
        {onUseValue && parseMoney(r.valorTotal) > 0 && (
          <button onClick={onUseValue} className="h-10 rounded-full bg-white/10 px-4 text-sm hover:bg-white/15">
            Usar {brlShort(parseMoney(r.valorTotal))} como valor do projeto
          </button>
        )}
        <button onClick={onUnlink} className="ml-auto inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-sm text-white/60 hover:bg-white/10 hover:text-white">
          <Unlink className="h-4 w-4" /> Desvincular
        </button>
      </div>
    </article>
  );
}

