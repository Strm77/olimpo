/** Painel do Shark: situação da produção agora, o que exige atenção, projetos ativos e ritmo recente. */
import { useMemo, useState } from "react";
import { Bell, Check, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge, Bar, Btn, C, Chips, DueTag, Kpi, PrioTag, Sheet, StageTag, Thumb, h2, inp, panel, sub } from "./ui";
import { PRIOS, prioInfo, shortDate, toIso, todayIso, type Art, type Prio, type SharkStore } from "./data";
import { alerts, artLabel, attentionList, isDelivered, isLate, monthRange, periodNumbers, plusDays, projectStats, series, stageCounts, type Range } from "./logic";

export function ArtListSheet({ store, title, arts, onClose, note }: { store: SharkStore; title: string; arts: Art[]; onClose: () => void; note?: string }) {
  return (
    <Sheet title={`${title} · ${arts.length}`} onClose={onClose}>
      {note && <p className="mb-3 text-sm text-[#8a8a85]">{note}</p>}
      {arts.length === 0 ? (
        <p className="text-sm text-[#8a8a85]">Nenhuma arte.</p>
      ) : (
        <ul className="space-y-2">
          {arts.map((a) => {
            const c = store.clients.find((x) => x.id === a.clientId);
            return (
              <li key={a.id}>
                <button onClick={() => store.setOpenArt(a.id)} className="flex w-full items-center gap-3 rounded-2xl border border-[#222] bg-[#0f0f0f] p-2.5 text-left hover:bg-[#151515]">
                  <Thumb art={a} color={c?.color} className="h-11 w-11 shrink-0" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{artLabel(a)}</span>
                    <span className="block truncate text-xs text-[#8a8a85]">
                      {c?.name}
                      {a.owner ? ` · ${a.owner}` : ""}
                    </span>
                  </span>
                  <StageTag stage={a.status} className="hidden sm:inline-flex" />
                  <DueTag art={a} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Sheet>
  );
}

/** barras agrupadas simples (criadas / aprovadas / entregues / ajustes) */
export function GroupBars({ data, keys }: { data: { label: string; [k: string]: number | string }[]; keys: { k: string; label: string; color: string }[] }) {
  const max = Math.max(1, ...data.flatMap((d) => keys.map((k) => Number(d[k.k]) || 0)));
  const [hover, setHover] = useState<number | null>(null);
  return (
    <div>
      <div className="flex flex-wrap gap-3 text-xs text-[#8a8a85]">
        {keys.map((k) => (
          <span key={k.k} className="inline-flex items-center gap-1.5">
            <i className="h-2.5 w-2.5 rounded-sm" style={{ background: k.color }} /> {k.label}
          </span>
        ))}
      </div>
      <div className="mt-3 flex h-40 items-end gap-1.5 overflow-x-auto pb-1" role="img" aria-label={`Gráfico: ${keys.map((k) => k.label).join(", ")}`}>
        {data.map((d, i) => (
          <div key={i} className="relative flex min-w-[34px] flex-1 flex-col items-center gap-1" onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onClick={() => setHover(hover === i ? null : i)}>
            {hover === i && (
              <div className="absolute bottom-full z-10 mb-1 whitespace-nowrap rounded-lg border border-[#222] bg-[#000000] px-2 py-1 text-[11px]">
                <p className="font-bold">{d.label}</p>
                {keys.map((k) => (
                  <p key={k.k} style={{ color: k.color }}>
                    {k.label}: {d[k.k]}
                  </p>
                ))}
              </div>
            )}
            <div className="flex h-32 w-full items-end justify-center gap-[2px]">
              {keys.map((k) => (
                <div key={k.k} className="w-full max-w-[10px] rounded-t-sm" style={{ height: `${((Number(d[k.k]) || 0) / max) * 100}%`, minHeight: Number(d[k.k]) ? 3 : 0, background: k.color }} />
              ))}
            </div>
            <span className="text-[10px] text-[#8a8a85]">{d.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export type PeriodMode = "semana" | "mes" | "personalizado";
export function usePeriod(initial: PeriodMode = "mes") {
  const today = todayIso();
  const [mode, setMode] = useState<PeriodMode>(initial);
  const [custom, setCustom] = useState<Range>({ from: plusDays(today, -30), to: today });
  const range: Range = mode === "semana" ? { from: plusDays(today, -6), to: today } : mode === "mes" ? monthRange() : custom;
  const unit: "semana" | "mes" = mode === "personalizado" && plusDays(custom.from, 120) < custom.to ? "mes" : "semana";
  const chartRange: Range = mode === "personalizado" ? custom : { from: plusDays(today, -7 * 7), to: today };
  const control = (
    <div className="flex flex-wrap items-center gap-2">
      <Chips<PeriodMode>
        label="Período"
        value={mode}
        onChange={setMode}
        options={[
          { value: "semana", label: "Últimos 7 dias" },
          { value: "mes", label: "Este mês" },
          { value: "personalizado", label: "Personalizado" },
        ]}
      />
      {mode === "personalizado" && (
        <span className="flex items-center gap-1.5">
          <input type="date" value={custom.from} max={custom.to} onChange={(e) => e.target.value && setCustom({ ...custom, from: e.target.value })} className={cn(inp, "h-8 w-auto")} aria-label="De" />
          <span className="text-xs text-[#8a8a85]">até</span>
          <input type="date" value={custom.to} min={custom.from} onChange={(e) => e.target.value && setCustom({ ...custom, to: e.target.value })} className={cn(inp, "h-8 w-auto")} aria-label="Até" />
        </span>
      )}
    </div>
  );
  const label = mode === "semana" ? "nos últimos 7 dias" : mode === "mes" ? "neste mês" : `de ${shortDate(custom.from)} a ${shortDate(custom.to)}`;
  return { mode, range, unit, chartRange, control, label };
}

const pct = (n: number | null) => (n == null ? "—" : `${Math.round(n * 100)}%`);

export function Painel({ store }: { store: SharkStore }) {
  const { arts, projects, seenAlerts, setSeenAlerts } = store;
  const today = todayIso();
  const [list, setList] = useState<{ title: string; arts: Art[]; note?: string } | null>(null);
  const [prioF, setPrioF] = useState<Prio | "todas">("todas");
  const [showSeen, setShowSeen] = useState(false);
  const per = usePeriod("mes");
  const counts = stageCounts(arts);
  const late = arts.filter(isLate);
  const open = arts.filter((a) => !isDelivered(a));
  const num = useMemo(() => periodNumbers(arts, per.range), [arts, per.range]);
  const att = useMemo(() => attentionList(arts, today), [arts, today]);
  const allAlerts = useMemo(() => alerts(arts, projects, today), [arts, projects, today]);
  const newAlerts = allAlerts.filter((a) => !seenAlerts.includes(a.id));
  const chart = useMemo(() => series(arts, per.chartRange, per.unit), [arts, per.chartRange, per.unit]);
  const activeProjects = projects.filter((p) => p.status === "ativo");
  const by = (s: Art["status"][]) => arts.filter((a) => s.includes(a.status));
  const shownAtt = prioF === "todas" ? att : att.filter((x) => x.prio === prioF);

  return (
    <div className="space-y-5">
      {/* situação agora */}
      <section aria-label="Situação da produção">
        <div className="grid grid-cols-2 gap-3 [grid-auto-flow:row_dense] md:grid-cols-4 xl:grid-cols-6">
          <Kpi solid tone="verde" className="col-span-2 row-span-2 min-h-[200px] md:min-h-[276px]" label="Total de artes" value={String(arts.length)} hint={`${open.length} em andamento`} info="Todas as artes cadastradas no Shark, de todas as etapas." onClick={() => setList({ title: "Todas as artes", arts })} />
          <Kpi tone="azul" label="Em briefing" value={String(counts.briefing + counts.aguardando)} hint={`${counts.aguardando} aguardando início`} info="Briefing recebido + aguardando início: ainda não começaram a ser criadas." onClick={() => setList({ title: "Em briefing", arts: by(["briefing", "aguardando"]) })} />
          <Kpi label="Em criação" value={String(counts.criacao)} tone="azul" hint={counts.ajustes ? `+ ${counts.ajustes} em ajustes` : "mão na massa"} info="Artes sendo produzidas agora. Artes em ajustes aparecem à parte." onClick={() => setList({ title: "Em criação e ajustes", arts: by(["criacao", "ajustes"]) })} />
          <Kpi tone="azul" label="Revisão interna" value={String(counts.revisao_interna)} info="Conferência antes de enviar ao cliente." onClick={() => setList({ title: "Revisão interna", arts: by(["revisao_interna"]) })} />
          <Kpi label="Com o cliente" value={String(counts.cliente)} tone="amarelo" hint="aguardando aprovação" info="Enviadas ao cliente e aguardando aprovação." onClick={() => setList({ title: "Aguardando aprovação do cliente", arts: by(["cliente"]) })} />
          <Kpi label="Aprovadas" value={String(counts.aprovado)} tone="verde" hint="prontas para entregar" info="Aprovadas e ainda sem registro de entrega. Aprovar não conta como entregue." onClick={() => setList({ title: "Aprovadas sem entrega", arts: by(["aprovado"]) })} />
          <Kpi className="col-span-2 md:col-span-1 xl:col-span-2" label="Entregues" value={String(counts.entregue)} hint="com registro de entrega" info="Artes com entrega registrada (as antigas já vinham entregues)." onClick={() => setList({ title: "Entregues", arts: by(["entregue"]) })} />
          <Kpi solid={late.length > 0} label="Atrasadas" value={String(late.length)} tone={late.length ? "vermelho" : "cinza"} info="Artes cujo prazo da etapa atual já venceu." onClick={() => setList({ title: "Atrasadas", arts: late })} />
        </div>
      </section>

      {/* período */}
      <section className={panel} aria-label="Produção no período">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className={h2}>Produção {per.label}</h2>
            <p className={sub}>Criada, aprovada e entregue são marcos diferentes e contados separadamente.</p>
          </div>
          {per.control}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3">
          <Kpi label="Artes criadas" value={String(num.created)} tone="azul" info="Artes que tiveram a 1ª versão registrada ou saíram da criação no período." onClick={() => setList({ title: `Criadas ${per.label}`, arts: num.lists.created })} />
          <Kpi label="Artes aprovadas" value={String(num.approved)} tone="verde" info="Artes que receberam aprovação no período." onClick={() => setList({ title: `Aprovadas ${per.label}`, arts: num.lists.approved })} />
          <Kpi label="Artes entregues" value={String(num.delivered)} info="Artes com entrega registrada no período." onClick={() => setList({ title: `Entregues ${per.label}`, arts: num.lists.delivered })} />
          <Kpi label="Tempo médio" value={num.avgDays == null ? "—" : `${num.avgDays.toFixed(1).replace(".", ",")} d`} hint={num.avgBase ? `entrada → entrega, ${num.avgBase} arte(s)` : "sem entregas no período"} info="Média de dias entre a data de entrada e a entrega, das artes entregues no período." />
          <Kpi label="Aprovadas na 1ª versão" value={pct(num.firstPassRate)} tone="verde" hint={num.firstPassBase ? `de ${num.firstPassBase} aprovada(s) com histórico` : "sem base ainda"} info="Aprovadas sem nenhum ajuste e na primeira versão. Artes antigas (sem histórico de versões) não entram na conta." />
          <Kpi label="Ajustes pedidos" value={String(num.adjustments)} tone={num.adjustments ? "amarelo" : "cinza"} info="Quantidade de ajustes registrados no período (cliente + revisão interna)." />
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-[1.25fr_1fr]">
        {/* atenção */}
        <section className={panel} aria-label="Produção que precisa de atenção">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className={h2}>Precisa de atenção</h2>
              <p className={sub}>{att.length ? `${att.length} arte(s) — da mais urgente para a menos urgente.` : "Nada pedindo atenção agora."}</p>
            </div>
            <Chips<Prio | "todas">
              label="Prioridade"
              value={prioF}
              onChange={setPrioF}
              options={[{ value: "todas", label: "Todas", count: att.length }, ...PRIOS.map((p) => ({ value: p.id, label: p.label, count: att.filter((x) => x.prio === p.id).length }))]}
            />
          </div>
          <ul className="mt-3 space-y-2">
            {shownAtt.slice(0, 12).map(({ art: a, prio, reasons }) => {
              const c = store.clients.find((x) => x.id === a.clientId);
              return (
                <li key={a.id}>
                  <button onClick={() => store.setOpenArt(a.id)} className="flex w-full items-start gap-3 rounded-2xl border border-[#222] bg-[#0b0b0b] p-2.5 text-left hover:bg-[#151515]" style={{ borderLeft: `3px solid ${prioInfo(prio).color}` }}>
                    <Thumb art={a} color={c?.color} className="h-11 w-11 shrink-0" />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-sm font-semibold">{artLabel(a)}</span>
                        <PrioTag prio={prio} />
                      </span>
                      <span className="block truncate text-xs text-[#8a8a85]">
                        {c?.name} · {reasons.join(" · ")}
                      </span>
                    </span>
                    <StageTag stage={a.status} className="hidden sm:inline-flex" />
                  </button>
                </li>
              );
            })}
            {shownAtt.length > 12 && (
              <li>
                <Btn onClick={() => setList({ title: "Precisa de atenção", arts: shownAtt.map((x) => x.art) })}>Ver todas ({shownAtt.length})</Btn>
              </li>
            )}
          </ul>
        </section>

        {/* alertas */}
        <section className={panel} aria-label="Alertas do Shark">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className={cn(h2, "flex items-center gap-2")}>
              <Bell className="h-5 w-5" /> Alertas {newAlerts.length > 0 && <Badge tone="vermelho">{newAlerts.length}</Badge>}
            </h2>
            {newAlerts.length > 0 && (
              <Btn onClick={() => setSeenAlerts([...new Set([...seenAlerts.filter((id) => allAlerts.some((a) => a.id === id)), ...newAlerts.map((a) => a.id)])])}>
                <Check /> Marcar todos como vistos
              </Btn>
            )}
          </div>
          <ul className="mt-3 space-y-2">
            {(showSeen ? allAlerts : newAlerts).map((al) => (
              <li key={al.id} className={cn("flex items-start gap-2 rounded-2xl border border-[#222] p-2.5 text-sm", seenAlerts.includes(al.id) && "opacity-50")}>
                <i className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: prioInfo(al.prio).color }} />
                <button className="min-w-0 flex-1 text-left hover:underline" onClick={() => (al.artId ? store.setOpenArt(al.artId) : al.projectId && (store.setTab("projetos"), store.setOpenProject(al.projectId)))}>
                  {al.text}
                </button>
                {!seenAlerts.includes(al.id) && (
                  <button onClick={() => setSeenAlerts([...seenAlerts, al.id])} className="shrink-0 text-xs text-[#8a8a85] hover:text-[#f4f4f0]">
                    visto
                  </button>
                )}
              </li>
            ))}
            {(showSeen ? allAlerts : newAlerts).length === 0 && <li className="text-sm text-[#8a8a85]">{allAlerts.length ? "Todos os alertas já foram vistos." : "Nenhum alerta."}</li>}
          </ul>
          {allAlerts.length > newAlerts.length && (
            <button onClick={() => setShowSeen((v) => !v)} className="mt-2 text-xs text-[#8a8a85] hover:text-[#f4f4f0]">
              {showSeen ? "Ocultar os já vistos" : `Mostrar os já vistos (${allAlerts.length - newAlerts.length})`}
            </button>
          )}
          <p className="mt-3 text-[11px] text-[#5c5c58]">Um alerta visto só volta se a situação mudar (novo prazo, nova etapa, mais ajustes).</p>
        </section>
      </div>

      {/* projetos */}
      <section className={panel} aria-label="Resumo por projeto">
        <div className="flex items-center justify-between gap-2">
          <h2 className={h2}>Projetos ativos</h2>
          <Btn onClick={() => store.setTab("projetos")}>
            Ver projetos <ChevronRight />
          </Btn>
        </div>
        {activeProjects.length === 0 ? (
          <p className="mt-2 text-sm text-[#8a8a85]">Nenhum projeto ativo. Crie projetos na aba Projetos para agrupar as artes.</p>
        ) : (
          <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {activeProjects.map((p) => {
              const st = projectStats(p, arts);
              const c = store.clients.find((x) => x.id === p.clientId);
              return (
                <button key={p.id} onClick={() => (store.setTab("projetos"), store.setOpenProject(p.id))} className="rounded-2xl border border-[#222] bg-[#0b0b0b] p-3 text-left hover:bg-[#151515]">
                  <p className="truncate font-extrabold">{p.name}</p>
                  <p className="truncate text-xs text-[#8a8a85]">{c?.name}</p>
                  <div className="mt-2">
                    <Bar pct={st.pct * 100} color={st.complete ? C.verde : C.azul} />
                  </div>
                  <p className="mt-1.5 text-xs text-[#bdbdb8]">
                    {st.delivered}/{st.total} entregues · {st.inProgress} em andamento · {st.pending} pendentes
                    {st.nextDue ? ` · próx. ${shortDate(st.nextDue)}` : ""}
                  </p>
                  {st.complete && <p className="mt-1 text-xs font-semibold text-[#4be38d]">Todas as artes entregues</p>}
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* ritmo */}
      <section className={panel} aria-label="Resumo de produtividade">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className={h2}>Ritmo por {per.unit === "semana" ? "semana" : "mês"}</h2>
            <p className={sub}>{per.mode === "personalizado" ? "No período escolhido." : "Últimas 8 semanas."} Detalhes na aba Produtividade.</p>
          </div>
          <Btn onClick={() => store.setTab("produtividade")}>
            Produtividade <ChevronRight />
          </Btn>
        </div>
        <div className="mt-3">
          <GroupBars
            data={chart}
            keys={[
              { k: "created", label: "Criadas", color: C.azul },
              { k: "approved", label: "Aprovadas", color: C.verde },
              { k: "delivered", label: "Entregues", color: C.texto },
              { k: "adjustments", label: "Ajustes", color: "#ffd84d" },
            ]}
          />
        </div>
        <p className="mt-2 text-[11px] text-[#5c5c58]">Hoje: {toIso(new Date()).split("-").reverse().join("/")}</p>
      </section>

      {list && <ArtListSheet store={store} title={list.title} arts={list.arts} note={list.note} onClose={() => setList(null)} />}
    </div>
  );
}
