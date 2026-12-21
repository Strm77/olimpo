/**
 * Dashboard do CRM: indicadores do período, pipeline por estágio,
 * GO x NO GO e o comparativo entre anos.
 */
import { useMemo, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { clientName, isActLate, isActOpen, isInAnalysis, isOpenOpp, isOpportunity, money, toIso, yearOf, yearsOf, type Deal } from "./model";
import { Kpi, Select, card, useCrm, type CrmTab } from "./ui";

type Period = "todos" | "30" | "90" | `${number}`;

export function CrmDashboard() {
  const { store, sector, setTab } = useCrm();
  const thisYear = new Date().getFullYear();
  const [period, setPeriod] = useState<Period>(String(thisYear) as Period);
  const [cliente, setCliente] = useState("");
  const [resp, setResp] = useState("");

  /** a data cai no período escolhido? */
  const inPeriod = useMemo(() => {
    if (period === "todos") return (_?: string | null) => true;
    if (period === "30" || period === "90") {
      const d = new Date();
      d.setDate(d.getDate() - Number(period));
      const from = toIso(d);
      return (iso?: string | null) => !!iso && iso.slice(0, 10) >= from;
    }
    const y = Number(period);
    return (iso?: string | null) => yearOf(iso) === y;
  }, [period]);

  const dealResp = (d: Deal) => d.opp?.responsavel || d.responsavel;
  const clients = store.clients.filter((c) => (sector === "todos" || c.sector === sector) && (!cliente || c.id === cliente) && (!resp || c.responsavel === resp));
  const deals = store.deals.filter((d) => (sector === "todos" || d.tipo === sector) && (!cliente || d.clientId === cliente) && (!resp || dealResp(d) === resp || d.responsavel === resp));
  const acts = store.activities.filter((a) => {
    const c = store.clients.find((x) => x.id === a.clientId);
    return (sector === "todos" || c?.sector === sector) && (!cliente || a.clientId === cliente) && (!resp || a.responsavel === resp);
  });

  /* ---- indicadores do período ---- */
  const novos = clients.filter((c) => inPeriod(c.dataEntrada)).length;
  const emAnalise = deals.filter((d) => isInAnalysis(d) && inPeriod(d.dataEntrada));
  const go = deals.filter((d) => d.status === "go" && inPeriod(d.dataDecisao));
  const nogo = deals.filter((d) => d.status === "nogo" && inPeriod(d.dataDecisao));
  const open = deals.filter(isOpenOpp);
  const ganhas = deals.filter((d) => d.opp?.encerramento?.resultado === "ganha" && inPeriod(d.opp.encerramento.data));
  const perdidas = deals.filter((d) => d.opp?.encerramento?.resultado === "perdida" && inPeriod(d.opp.encerramento.data));
  const pend = acts.filter(isActOpen);
  const late = acts.filter(isActLate);
  const done = acts.filter((a) => a.status === "concluida" && inPeriod(a.concluidaEm ?? a.criadoEm));
  const sum = (l: Deal[]) => l.reduce((s, d) => s + (d.opp?.valor ?? 0), 0);
  const semValor = (l: Deal[]) => l.filter((d) => d.opp?.valor == null).length;

  /* ---- pipeline por estágio (oportunidades abertas: retrato atual) ---- */
  const stages = store.config.estagios.map((s) => {
    const l = open.filter((d) => d.opp!.estagio === s.id);
    return { id: s.id, label: s.label, n: l.length, valor: sum(l), semValor: semValor(l) };
  });
  const maxStage = Math.max(1, ...stages.map((s) => s.n));

  /* ---- anos ---- */
  const allDeals = store.deals.filter((d) => (sector === "todos" || d.tipo === sector) && (!cliente || d.clientId === cliente) && (!resp || dealResp(d) === resp || d.responsavel === resp));
  const years = yearsOf(allDeals.flatMap((d) => [d.anoEntrada, d.anoDecisao, d.anoConversao, d.opp?.encerramento?.ano]));
  const annual = years.map((y) => {
    const g = allDeals.filter((d) => d.status === "go" && d.anoDecisao === y).length;
    const n = allDeals.filter((d) => d.status === "nogo" && d.anoDecisao === y).length;
    return {
      y,
      identificados: allDeals.filter((d) => d.anoEntrada === y).length,
      analise: allDeals.filter((d) => d.anoEntrada === y && isInAnalysis(d)).length,
      go: g,
      nogo: n,
      geradas: allDeals.filter((d) => isOpportunity(d) && d.anoConversao === y).length,
      ganhas: allDeals.filter((d) => d.opp?.encerramento?.resultado === "ganha" && d.opp.encerramento.ano === y).length,
      perdidas: allDeals.filter((d) => d.opp?.encerramento?.resultado === "perdida" && d.opp.encerramento.ano === y).length,
      taxaGo: g + n ? Math.round((g / (g + n)) * 100) : null,
      taxaNogo: g + n ? Math.round((n / (g + n)) * 100) : null,
    };
  });
  const [cmp, setCmp] = useState<[number, number]>([years[1] ?? thisYear - 1, years[0] ?? thisYear]);

  const people = [...new Set([...store.people, ...store.deals.map(dealResp), ...store.clients.map((c) => c.responsavel)].filter(Boolean))].sort();
  const periodLabel = period === "todos" ? "todo o período" : period === "30" ? "últimos 30 dias" : period === "90" ? "últimos 90 dias" : period;
  const to = (t: CrmTab) => () => setTab(t);

  return (
    <div className="space-y-4">
      {/* filtros numa linha, acima de tudo */}
      <div className="flex flex-wrap items-center gap-2">
        <Select label="Período" value={period} onChange={(v) => setPeriod(v as Period)}>
          {years.map((y) => (
            <option key={y} value={y}>
              Ano {y}
            </option>
          ))}
          <option value="90">Últimos 90 dias</option>
          <option value="30">Últimos 30 dias</option>
          <option value="todos">Todo o período</option>
        </Select>
        <Select label="Cliente" value={cliente} onChange={setCliente}>
          <option value="">Todos os clientes</option>
          {store.clients
            .filter((c) => sector === "todos" || c.sector === sector)
            .map((c) => (
              <option key={c.id} value={c.id}>
                {clientName(c)}
              </option>
            ))}
        </Select>
        <Select label="Responsável" value={resp} onChange={setResp}>
          <option value="">Todos os responsáveis</option>
          {people.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </Select>
      </div>

      <Group title="Clientes">
        <Kpi label="Total de clientes" value={clients.length} tone="dark" onClick={to("clientes")} />
        <Kpi label="Clientes novos" value={novos} sub={`entraram em ${periodLabel}`} />
        <Kpi label="Clientes existentes" value={clients.length - novos} sub="já estavam na base" />
      </Group>

      <Group title="Projetos">
        <Kpi label="Em análise" value={emAnalise.length} sub={`entrada em ${periodLabel}`} onClick={to("projetos")} />
        <Kpi label="GO" value={go.length} tone="green" sub={`decididos em ${periodLabel}`} onClick={to("oportunidades")} />
        <Kpi label="NO GO" value={nogo.length} tone="red" sub={`decididos em ${periodLabel}`} onClick={to("nogo")} />
      </Group>

      <Group title="Oportunidades">
        <Kpi label="Abertas agora" value={open.length} tone="dark" sub={`${money(sum(open), true)}${semValor(open) ? ` · ${semValor(open)} sem valor` : ""}`} onClick={to("oportunidades")} />
        <Kpi label="Ganhas" value={ganhas.length} tone="green" sub={`${money(sum(ganhas), true)} em ${periodLabel}`} />
        <Kpi label="Perdidas" value={perdidas.length} sub={`em ${periodLabel}`} />
      </Group>

      <Group title="Atividades">
        <Kpi label="Pendentes" value={pend.length} sub="em aberto agora" onClick={to("atividades")} />
        <Kpi label="Atrasadas" value={late.length} tone={late.length ? "red" : undefined} sub="vencimento passou" onClick={to("atividades")} />
        <Kpi label="Concluídas" value={done.length} tone="green" sub={`em ${periodLabel}`} />
      </Group>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className={cn(card, "p-5")}>
          <h3 className="font-semibold text-ink">Oportunidades abertas por estágio</h3>
          <p className="text-xs text-neutral-500">Retrato de agora. Valor somado só das que têm valor informado.</p>
          <ul className="mt-4 space-y-3">
            {stages.map((s) => (
              <li key={s.id} title={`${s.label}: ${s.n} oportunidade(s) · ${money(s.valor)}${s.semValor ? ` · ${s.semValor} sem valor` : ""}`}>
                <div className="flex items-baseline justify-between gap-2 text-sm">
                  <span className="text-ink">{s.label}</span>
                  <span className="tabular-nums text-neutral-500">
                    <b className="font-semibold text-ink">{s.n}</b> · {money(s.valor, true)}
                  </span>
                </div>
                <div className="mt-1 h-2.5 rounded-full bg-neutral-100">
                  <div className="h-full rounded-full bg-ink" style={{ width: `${(s.n / maxStage) * 100}%`, minWidth: s.n ? 6 : 0 }} />
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className={cn(card, "p-5")}>
          <h3 className="font-semibold text-ink">GO x NO GO por ano de decisão</h3>
          <p className="text-xs text-neutral-500">Barra de cada ano dividida entre aprovados e reprovados.</p>
          <ul className="mt-4 space-y-3">
            {annual.map((a) => {
              const t = a.go + a.nogo;
              return (
                <li key={a.y}>
                  <div className="flex items-baseline justify-between text-sm">
                    <span className="font-medium tabular-nums text-ink">{a.y}</span>
                    <span className="text-xs tabular-nums text-neutral-500">
                      {a.go} GO · {a.nogo} NO GO{a.taxaGo != null && ` · ${a.taxaGo}% aprovação`}
                    </span>
                  </div>
                  <div className="mt-1 flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-neutral-100">
                    {a.go > 0 && <div title={`${a.y}: ${a.go} GO`} className="h-full rounded-full bg-[#4BE38D]" style={{ width: `${(a.go / t) * 100}%` }} />}
                    {a.nogo > 0 && <div title={`${a.y}: ${a.nogo} NO GO`} className="h-full rounded-full bg-[#FF4FA3]" style={{ width: `${(a.nogo / t) * 100}%` }} />}
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="mt-4 flex gap-4 text-xs text-neutral-500">
            <span className="inline-flex items-center gap-1.5">
              <i className="h-2.5 w-2.5 rounded-full bg-[#4BE38D]" /> GO
            </span>
            <span className="inline-flex items-center gap-1.5">
              <i className="h-2.5 w-2.5 rounded-full bg-[#FF4FA3]" /> NO GO
            </span>
          </p>
        </section>
      </div>

      {/* indicadores anuais */}
      <section className={cn(card, "p-5")}>
        <div className="flex flex-wrap items-center gap-2">
          <div className="min-w-0 flex-1">
            <h3 className="font-semibold text-ink">Indicadores anuais</h3>
            <p className="text-xs text-neutral-500">Cada número usa o ano do próprio evento: entrada, decisão, conversão ou encerramento.</p>
          </div>
        </div>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="text-left text-xs text-neutral-500">
                <th className="py-2 pr-3 font-medium">Ano</th>
                {COLS.map((c) => (
                  <th key={c.k} className="py-2 pr-3 text-right font-medium">
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {annual.map((a) => (
                <tr key={a.y} className="border-t border-neutral-100">
                  <td className="py-2 pr-3 font-semibold tabular-nums text-ink">{a.y}</td>
                  {COLS.map((c) => (
                    <td key={c.k} className={cn("py-2 pr-3 text-right tabular-nums", c.k === "nogo" && a.nogo ? "text-rose-700" : "text-ink")}>
                      {fmtCell(a[c.k], c.pct)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* comparativo */}
        <div className="mt-5 rounded-2xl bg-neutral-50 p-4">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="font-medium text-ink">Comparar</span>
            <Select label="Ano base" value={String(cmp[0])} onChange={(v) => setCmp([Number(v), cmp[1]])}>
              {years.map((y) => (
                <option key={y}>{y}</option>
              ))}
            </Select>
            <span className="text-neutral-400">com</span>
            <Select label="Ano comparado" value={String(cmp[1])} onChange={(v) => setCmp([cmp[0], Number(v)])}>
              {years.map((y) => (
                <option key={y}>{y}</option>
              ))}
            </Select>
          </div>
          <Comparativo a={annual.find((x) => x.y === cmp[0])} b={annual.find((x) => x.y === cmp[1])} />
        </div>
      </section>
    </div>
  );
}

type Annual = { y: number; identificados: number; analise: number; go: number; nogo: number; geradas: number; ganhas: number; perdidas: number; taxaGo: number | null; taxaNogo: number | null };
type Col = { k: Exclude<keyof Annual, "y">; label: string; pct?: boolean; better?: "up" | "down" };
const COLS: Col[] = [
  { k: "identificados", label: "Identificados", better: "up" },
  { k: "analise", label: "Em análise" },
  { k: "go", label: "GO", better: "up" },
  { k: "nogo", label: "NO GO" },
  { k: "geradas", label: "Oport. geradas", better: "up" },
  { k: "ganhas", label: "Ganhas", better: "up" },
  { k: "perdidas", label: "Perdidas", better: "down" },
  { k: "taxaGo", label: "Taxa GO", pct: true, better: "up" },
  { k: "taxaNogo", label: "Taxa NO GO", pct: true, better: "down" },
];
const fmtCell = (v: number | null, pct?: boolean) => (v == null ? "—" : pct ? `${v}%` : String(v));

function Comparativo({ a, b }: { a?: Annual; b?: Annual }) {
  if (!a || !b) return null;
  if (a.y === b.y) return <p className="mt-3 text-sm text-neutral-500">Escolha dois anos diferentes.</p>;
  return (
    <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
      {COLS.map((c) => {
        const va = a[c.k];
        const vb = b[c.k];
        const delta = va != null && vb != null ? vb - va : null;
        const good = delta == null || delta === 0 || !c.better ? null : (delta > 0) === (c.better === "up");
        return (
          <div key={c.k} className="rounded-2xl bg-white p-3">
            <p className="text-xs text-neutral-500">{c.label}</p>
            <p className="mt-0.5 text-sm tabular-nums text-ink">
              {fmtCell(va, c.pct)} <span className="text-neutral-400">→</span> <b className="font-semibold">{fmtCell(vb, c.pct)}</b>
            </p>
            {delta != null && delta !== 0 && (
              <p className={cn("text-xs font-medium tabular-nums", good == null ? "text-neutral-500" : good ? "text-emerald-700" : "text-rose-700")}>
                {delta > 0 ? "▲" : "▼"} {Math.abs(delta)}
                {c.pct ? " p.p." : ""}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-2 px-1 text-[11px] font-extrabold uppercase tracking-[.16em] text-neutral-500">{title}</h3>
      <div className="grid grid-cols-3 gap-3 [&>*]:min-w-0 max-sm:[&>*]:p-3">{children}</div>
    </section>
  );
}
