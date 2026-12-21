/**
 * Fechamento do ano — estrutura para preencher à mão.
 * Nenhum dado vem preenchido; tudo que é "calculado" sai dos campos digitados.
 */
import { SwipeHint } from "@/components/SwipeHint";
import { useState, type ReactNode } from "react";
import { BarChart3, Briefcase, CalendarClock, CalendarDays, Palmtree, Plus, Trash2, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { field, whiteCard } from "@/features/cofrinho/ui";
import { MONTHS, brl, brlShort, parseBRL } from "./data";
import { SectionTitle } from "./ClienteDetalhe";
import { PIPE_STATUS, UFS, type FechamentoStore, type Account, type CurItem, type NextItem, type PipeStatus, type QuarterRow, type Tier } from "./fechamentoStore";

const Q = ["Q1", "Q2", "Q3", "Q4"];
const cell = "h-9 w-full min-w-0 rounded-xl border border-transparent bg-[#f2f2ee] px-2.5 text-sm text-ink placeholder:text-neutral-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acid";
const th = "px-2 pb-2 text-left text-xs font-normal text-neutral-500";
const calc = "rounded-xl bg-[#fafaf7] px-2.5 py-2 text-sm tabular-nums";
const NEW_COLOR = "#9B8CFF";
const RENEW_COLOR = "#d6f35b";

const pctFmt = (x: number | null) => (x === null || !Number.isFinite(x) ? "—" : `${(x * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`);
const money = (n: number | null) => (n === null ? "—" : brl.format(n));
const sum = (l: (number | null)[]) => l.reduce<number>((a, b) => a + (b ?? 0), 0);
const anyFilled = (l: (number | null)[]) => l.some((v) => v !== null);
const uid = () => Date.now() + Math.random();

/* totais de um trimestre (ou do ano) */
function totals(r: QuarterRow) {
  const filled = r.newV !== null || r.renew !== null;
  const real = filled ? (r.newV ?? 0) + (r.renew ?? 0) : null;
  const gap = r.goal !== null ? r.goal - (real ?? 0) : null;
  return {
    real,
    gap,
    hit: r.goal ? (real ?? 0) / r.goal : null,
    newShare: real ? (r.newV ?? 0) / real : null,
    renewShare: real ? (r.renew ?? 0) / real : null,
  };
}

/* ---------- campo de dinheiro (vazio = sem valor) ---------- */
function MoneyInput({ value, onChange, label, className }: { value: number | null; onChange: (v: number | null) => void; label: string; className?: string }) {
  const [text, setText] = useState<string | null>(null);
  return (
    <input
      inputMode="decimal"
      aria-label={label}
      placeholder="R$ 0,00"
      value={text ?? (value === null ? "" : brl.format(value))}
      onFocus={() => setText(value === null ? "" : String(value).replace(".", ","))}
      onChange={(e) => {
        setText(e.target.value);
        const t = e.target.value.trim();
        if (t === "") onChange(null);
        else {
          const v = parseBRL(t);
          if (v !== null) onChange(v);
        }
      }}
      onBlur={() => setText(null)}
      className={cn(cell, "tabular-nums", className)}
    />
  );
}

function Stat({ label, value, hint, tone = "white" }: { label: string; value: ReactNode; hint?: ReactNode; tone?: "white" | "ink" | "acid" | "blue" }) {
  return (
    <div
      className={cn(
        "min-w-0 rounded-[22px] p-4",
        tone === "white" && "bg-[#f6f6f3]",
        tone === "ink" && "bg-ink text-white",
        tone === "acid" && "bg-acid text-ink",
        tone === "blue" && "bg-[#9B8CFF] text-white"
      )}
    >
      <p className={cn("text-xs", tone === "white" ? "text-neutral-500" : "opacity-70")}>{label}</p>
      <p className="mt-1 truncate text-2xl font-light tabular-nums">{value}</p>
      {hint && <p className={cn("mt-0.5 text-xs", tone === "white" ? "text-neutral-500" : "opacity-70")}>{hint}</p>}
    </div>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-[20px] border border-dashed border-neutral-300 px-4 py-6 text-center text-sm text-neutral-500">{children}</p>;
}

/* ======================= tela ======================= */
/** o que o Fechamento usa: as planilhas do fechamento e os nomes de clientes (sugestões) */
type StefaniniStore = { fechamento: FechamentoStore; clients: { name: string }[] };

export function Fechamento({ store }: { store: StefaniniStore }) {
  const f = store.fechamento;
  const { year, currentQ, quarters } = f;
  const nextQ = (currentQ + 1) % 4;
  const nextWraps = currentQ === 3;

  const rows = quarters.map(totals);
  const yearRow: QuarterRow = {
    goal: anyFilled(quarters.map((q) => q.goal)) ? sum(quarters.map((q) => q.goal)) : null,
    newV: anyFilled(quarters.map((q) => q.newV)) ? sum(quarters.map((q) => q.newV)) : null,
    renew: anyFilled(quarters.map((q) => q.renew)) ? sum(quarters.map((q) => q.renew)) : null,
  };
  const yearT = totals(yearRow);

  const curGap = rows[currentQ].gap;
  const nextGap = nextWraps ? f.nextGap : rows[nextQ].gap;

  const jump = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  const sections = [
    ["fech-trimestres", "Trimestres"],
    ["fech-pipe-atual", "Pipeline atual"],
    ["fech-pipe-prox", "Próximo trimestre"],
    ["fech-contas", "Contas"],
    ["fech-ferias", "Férias"],
    ["fech-graficos", "Gráficos"],
  ];

  return (
    <div className="space-y-5" data-testid="fechamento">
      {/* topo: ano, trimestre atual e atalhos */}
      <section className={cn(whiteCard, "flex flex-wrap items-end gap-4")}>
        <SectionTitle icon={<CalendarClock />} title={`Fechamento do ano ${year}`} subtitle="Estrutura para você preencher à mão — tudo começa vazio" />
        <div className="ml-auto flex flex-wrap items-end gap-3">
          <label className="text-xs text-neutral-500">
            Ano
            <input
              type="number"
              aria-label="Ano do fechamento"
              value={year}
              onChange={(e) => e.target.value && f.setYear(Number(e.target.value))}
              className={cn(field, "mt-1 w-28")}
            />
          </label>
          <label className="text-xs text-neutral-500">
            Trimestre atual
            <select aria-label="Trimestre atual" value={currentQ} onChange={(e) => f.setCurrentQ(Number(e.target.value))} className={cn(field, "mt-1 w-28")}>
              {Q.map((q, i) => (
                <option key={q} value={i}>
                  {q}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="flex w-full flex-wrap gap-2">
          {sections.map(([id, label]) => (
            <button key={id} onClick={() => jump(id)} className="rounded-full bg-[#f2f2ee] px-3 py-2.5 text-xs md:py-1.5 text-neutral-700 hover:bg-ink hover:text-white">
              {label}
            </button>
          ))}
        </div>
      </section>

      {/* 1. fechamento por trimestre */}
      <section id="fech-trimestres" className={cn(whiteCard, "scroll-mt-4")}>
        <SectionTitle icon={<BarChart3 />} title="Fechamento por trimestre" subtitle="Digite meta, New e Renew. O resto é calculado." />
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Stat tone="ink" label={`Realizado ${year}`} value={money(yearT.real)} hint={`meta ${money(yearRow.goal)}`} />
          <Stat tone="acid" label="Atingimento do ano" value={pctFmt(yearT.hit)} hint="realizado ÷ meta" />
          <Stat label="GAP do ano" value={gapText(yearT.gap)} hint="meta − realizado" />
          <Stat label="New x Renew no ano" value={`${pctFmt(yearT.newShare)} · ${pctFmt(yearT.renewShare)}`} hint="participação no realizado" />
        </div>
        <SwipeHint className="mt-5" />
        <div className="mt-2 overflow-x-auto overscroll-x-contain md:mt-5">
          <table className="sticky-first w-full min-w-[1120px] table-fixed border-separate border-spacing-x-1 border-spacing-y-1.5" data-testid="tabela-trimestres">
            <thead>
              <tr>
                <th className={cn(th, "w-20")}>Período</th>
                <th className={th}>Meta</th>
                <th className={th}>Realizado New</th>
                <th className={th}>Realizado Renew</th>
                <th className={th}>Realizado total</th>
                <th className={cn(th, "w-[130px]")}>% atingimento</th>
                <th className={th}>GAP para a meta</th>
                <th className={cn(th, "w-[150px]")}>% New x Renew</th>
              </tr>
            </thead>
            <tbody>
              {quarters.map((r, i) => {
                const t = rows[i];
                const set = (patch: Partial<QuarterRow>) => f.setQuarters((l) => l.map((x, j) => (j === i ? { ...x, ...patch } : x)));
                return (
                  <tr key={i} data-quarter={Q[i]}>
                    <td className="px-2 text-sm">
                      <span className="font-medium">{Q[i]}</span>
                      {i === currentQ && <span className="ml-1.5 rounded-full bg-acid px-1.5 py-0.5 text-[10px]">atual</span>}
                    </td>
                    <td>
                      <MoneyInput label={`Meta ${Q[i]}`} value={r.goal} onChange={(v) => set({ goal: v })} />
                    </td>
                    <td>
                      <MoneyInput label={`Realizado New ${Q[i]}`} value={r.newV} onChange={(v) => set({ newV: v })} />
                    </td>
                    <td>
                      <MoneyInput label={`Realizado Renew ${Q[i]}`} value={r.renew} onChange={(v) => set({ renew: v })} />
                    </td>
                    <td className={calc} data-calc="real">
                      {money(t.real)}
                    </td>
                    <td className={calc} data-calc="hit">
                      <HitBar value={t.hit} />
                    </td>
                    <td className={cn(calc, t.gap !== null && t.gap <= 0 && "text-[#4d7c0f]")} data-calc="gap">
                      {gapText(t.gap)}
                    </td>
                    <td className={calc} data-calc="mix">
                      <MixBar n={t.newShare} r={t.renewShare} />
                    </td>
                  </tr>
                );
              })}
              <tr className="font-medium" data-quarter="Ano">
                <td className="px-2 text-sm">Ano</td>
                <td className={cn(calc, "bg-ink text-white")}>{money(yearRow.goal)}</td>
                <td className={cn(calc, "bg-ink text-white")}>{money(yearRow.newV)}</td>
                <td className={cn(calc, "bg-ink text-white")}>{money(yearRow.renew)}</td>
                <td className={cn(calc, "bg-ink text-white")} data-calc="real">
                  {money(yearT.real)}
                </td>
                <td className={cn(calc, "bg-ink text-white")}>
                  <HitBar value={yearT.hit} dark />
                </td>
                <td className={cn(calc, "bg-ink text-white")} data-calc="gap">
                  {gapText(yearT.gap)}
                </td>
                <td className={cn(calc, "bg-ink text-white")}>
                  <MixBar n={yearT.newShare} r={yearT.renewShare} dark />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-neutral-500">A linha "Ano" soma os quatro trimestres. GAP negativo = meta batida.</p>
      </section>

      {/* 2. pipeline do trimestre atual */}
      <PipelineAtual store={store} gap={curGap} />

      {/* 3. pipeline do próximo trimestre */}
      <PipelineProximo store={store} gap={nextGap} />

      {/* 4. contas do ano */}
      <Contas store={store} />

      {/* 5. férias */}
      <Ferias store={store} />

      {/* 6. gráficos */}
      <Graficos store={store} curGap={curGap} nextGap={nextGap} />
    </div>
  );
}

function gapText(gap: number | null) {
  if (gap === null) return "—";
  if (gap <= 0) return gap === 0 ? "Meta batida" : `+${brl.format(-gap)} acima`;
  return brl.format(gap);
}

function HitBar({ value, dark }: { value: number | null; dark?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-14 shrink-0">{pctFmt(value)}</span>
      <span className={cn("h-1.5 flex-1 overflow-hidden rounded-full", dark ? "bg-white/15" : "bg-[#e4e4de]")}>
        <span className="block h-full rounded-full bg-[#9B8CFF]" style={{ width: `${Math.min(100, (value ?? 0) * 100)}%` }} />
      </span>
    </div>
  );
}

function MixBar({ n, r, dark }: { n: number | null; r: number | null; dark?: boolean }) {
  if (n === null || r === null) return <span>—</span>;
  return (
    <div className="space-y-1 text-xs">
      <span className="block whitespace-nowrap">
        {pctFmt(n)} / {pctFmt(r)}
      </span>
      <span className={cn("flex h-1.5 overflow-hidden rounded-full", dark ? "bg-white/15" : "bg-[#e4e4de]")}>
        <span style={{ width: `${n * 100}%`, background: NEW_COLOR }} />
        <span style={{ width: `${r * 100}%`, background: RENEW_COLOR }} />
      </span>
    </div>
  );
}

/* ---------- campos comuns das linhas de pipeline ---------- */
function useClientNames(store: StefaniniStore) {
  const names = new Set([...store.clients.map((c) => c.name), ...store.fechamento.accounts.map((a) => a.client).filter(Boolean)]);
  return [...names];
}
function TypeSelect({ value, onChange, label }: { value: string; onChange: (v: "New" | "Renew" | "") => void; label: string }) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value as "New" | "Renew" | "")} className={cell}>
      <option value="">—</option>
      <option value="New">New</option>
      <option value="Renew">Renew</option>
    </select>
  );
}
function StatusSelect({ value, onChange, label }: { value: string; onChange: (v: PipeStatus | "") => void; label: string }) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value as PipeStatus | "")} className={cell}>
      <option value="">—</option>
      {Object.entries(PIPE_STATUS).map(([k, s]) => (
        <option key={k} value={k}>
          {s.label}
        </option>
      ))}
    </select>
  );
}
const isActive = (s: PipeStatus | "") => s !== "ganha" && s !== "perdida";

function PipeSummary({ total, open, gap, biggest, label }: { total: number; open: number; gap: number | null; biggest: number; label: string }) {
  const coverage = gap === null ? null : gap <= 0 ? Infinity : open / gap;
  return (
    <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4" data-testid={`resumo-${label}`}>
      <Stat tone="ink" label="Total do pipeline" value={brl.format(total)} hint={`${brl.format(open)} em aberto`} />
      <Stat label="GAP do trimestre" value={gapText(gap)} hint={gap === null ? "preencha a meta do trimestre" : "meta − realizado"} />
      <Stat
        tone="blue"
        label="Cobertura do GAP"
        value={coverage === null ? "—" : coverage === Infinity ? "Meta batida" : `${coverage.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}x`}
        hint="pipeline em aberto ÷ GAP"
      />
      <Stat tone="acid" label="Peso do maior item" value={pctFmt(total ? biggest / total : null)} hint="maior oportunidade ÷ total" />
    </div>
  );
}

/* ======================= 2. pipeline do trimestre atual ======================= */
function PipelineAtual({ store, gap }: { store: StefaniniStore; gap: number | null }) {
  const f = store.fechamento;
  const months = [0, 1, 2].map((k) => f.currentQ * 3 + k);
  const items = f.pipeCur;
  const names = useClientNames(store);
  const set = (id: number, patch: Partial<CurItem>) => f.setPipeCur((l) => l.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  const total = sum(items.map((i) => i.value));
  const open = sum(items.filter((i) => isActive(i.status)).map((i) => i.value));
  const biggest = Math.max(0, ...items.map((i) => i.value ?? 0));

  return (
    <section id="fech-pipe-atual" className={cn(whiteCard, "scroll-mt-4")}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SectionTitle icon={<TrendingUp />} title={`Pipeline do trimestre atual · ${Q[f.currentQ]}`} subtitle="Oportunidades com fechamento previsto neste trimestre" />
        <Button
          variant="lime"
          size="sm"
          className="h-9 px-4"
          onClick={() => f.setPipeCur((l) => [...l, { id: uid(), client: "", project: "", type: "", status: "", value: null, month: null }])}
        >
          <Plus /> Adicionar oportunidade
        </Button>
      </div>
      <PipeSummary total={total} open={open} gap={gap} biggest={biggest} label="atual" />
      <datalist id="fech-clientes">
        {names.map((n) => (
          <option key={n} value={n} />
        ))}
      </datalist>
      {items.length > 0 && <SwipeHint className="mt-5" />}
      <div className={cn("overflow-x-auto overscroll-x-contain md:mt-5", items.length > 0 ? "mt-2" : "mt-5")}>
        {items.length === 0 ? (
          <Empty>Nenhuma oportunidade ainda. Clique em "Adicionar oportunidade" para criar a primeira linha.</Empty>
        ) : (
          <table className="sticky-first w-full min-w-[900px] border-separate border-spacing-x-1 border-spacing-y-1.5" data-testid="pipe-atual">
            <thead>
              <tr>
                <th className={th}>Cliente</th>
                <th className={th}>Projeto / solução</th>
                <th className={cn(th, "w-28")}>Tipo</th>
                <th className={cn(th, "w-40")}>Status</th>
                <th className={cn(th, "w-40")}>Valor</th>
                <th className={cn(th, "w-28")}>Mês previsto</th>
                <th className={cn(th, "w-20")}>% total</th>
                <th className="w-10" />
              </tr>
            </thead>
            <tbody>
              {items.map((it, n) => (
                <tr key={it.id} data-pipe-row>
                  <td>
                    <input list="fech-clientes" aria-label={`Cliente da linha ${n + 1}`} value={it.client} onChange={(e) => set(it.id, { client: e.target.value })} placeholder="Cliente" className={cell} />
                  </td>
                  <td>
                    <input aria-label={`Projeto da linha ${n + 1}`} value={it.project} onChange={(e) => set(it.id, { project: e.target.value })} placeholder="Projeto ou solução" className={cell} />
                  </td>
                  <td>
                    <TypeSelect label={`Tipo da linha ${n + 1}`} value={it.type} onChange={(v) => set(it.id, { type: v })} />
                  </td>
                  <td>
                    <StatusSelect label={`Status da linha ${n + 1}`} value={it.status} onChange={(v) => set(it.id, { status: v })} />
                  </td>
                  <td>
                    <MoneyInput label={`Valor da linha ${n + 1}`} value={it.value} onChange={(v) => set(it.id, { value: v })} />
                  </td>
                  <td>
                    <select
                      aria-label={`Mês da linha ${n + 1}`}
                      value={it.month ?? ""}
                      onChange={(e) => set(it.id, { month: e.target.value === "" ? null : Number(e.target.value) })}
                      className={cell}
                    >
                      <option value="">—</option>
                      {months.map((m) => (
                        <option key={m} value={m}>
                          {MONTHS[m]}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className={cn(calc, "text-xs")}>{pctFmt(total && it.value !== null ? it.value / total : null)}</td>
                  <td>
                    <RemoveBtn onClick={() => f.setPipeCur((l) => l.filter((x) => x.id !== it.id))} label={`Remover linha ${n + 1}`} />
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={4} className="px-2 pt-1 text-right text-xs text-neutral-500">
                  Total por mês: {months.map((m) => `${MONTHS[m]} ${brlShort(sum(items.filter((i) => i.month === m).map((i) => i.value)))}`).join(" · ")}
                </td>
                <td className={cn(calc, "bg-ink font-medium text-white")}>{brl.format(total)}</td>
                <td colSpan={3} />
              </tr>
            </tfoot>
          </table>
        )}
      </div>
    </section>
  );
}

function RemoveBtn({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button onClick={onClick} aria-label={label} className="grid h-9 w-9 place-items-center rounded-full text-neutral-400 hover:bg-red-50 hover:text-red-600">
      <Trash2 className="h-4 w-4" />
    </button>
  );
}

/* ======================= 3. pipeline do próximo trimestre ======================= */
function PipelineProximo({ store, gap }: { store: StefaniniStore; gap: number | null }) {
  const f = store.fechamento;
  const nq = (f.currentQ + 1) % 4;
  const wraps = f.currentQ === 3;
  const months = [0, 1, 2].map((k) => nq * 3 + k);
  const items = f.pipeNext;
  const set = (id: number, patch: Partial<NextItem>) => f.setPipeNext((l) => l.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  const rowTotal = (i: NextItem) => sum(i.monthly);
  const total = sum(items.map(rowTotal));
  const open = sum(items.filter((i) => isActive(i.status)).map(rowTotal));
  const biggest = Math.max(0, ...items.map(rowTotal));

  return (
    <section id="fech-pipe-prox" className={cn(whiteCard, "scroll-mt-4")}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SectionTitle
          icon={<CalendarDays />}
          title={`Pipeline do próximo trimestre · ${Q[nq]}${wraps ? ` de ${f.year + 1}` : ""}`}
          subtitle="Mesma estrutura, com o valor distribuído por mês"
        />
        <Button
          variant="lime"
          size="sm"
          className="h-9 px-4"
          onClick={() => f.setPipeNext((l) => [...l, { id: uid(), client: "", project: "", type: "", status: "", monthly: [null, null, null] }])}
        >
          <Plus /> Adicionar oportunidade
        </Button>
      </div>
      {wraps && (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-[20px] bg-[#C6BDFF] p-3 text-sm text-[#9B8CFF]">
          <span className="min-w-0 flex-1">
            O próximo trimestre cai em {f.year + 1}, fora da tabela deste ano. Informe aqui o GAP dele para calcular a cobertura:
          </span>
          <MoneyInput label="GAP do próximo trimestre" value={f.nextGap} onChange={f.setNextGap} className="w-44 bg-white" />
        </div>
      )}
      <PipeSummary total={total} open={open} gap={gap} biggest={biggest} label="proximo" />
      {items.length > 0 && <SwipeHint className="mt-5" />}
      <div className={cn("overflow-x-auto overscroll-x-contain md:mt-5", items.length > 0 ? "mt-2" : "mt-5")}>
        {items.length === 0 ? (
          <Empty>Nenhuma oportunidade ainda. Clique em "Adicionar oportunidade" para criar a primeira linha.</Empty>
        ) : (
          <table className="sticky-first w-full min-w-[980px] border-separate border-spacing-x-1 border-spacing-y-1.5" data-testid="pipe-proximo">
            <thead>
              <tr>
                <th className={th}>Cliente</th>
                <th className={th}>Projeto / solução</th>
                <th className={cn(th, "w-24")}>Tipo</th>
                <th className={cn(th, "w-36")}>Status</th>
                {months.map((m) => (
                  <th key={m} className={cn(th, "w-32")}>
                    {MONTHS[m]}
                  </th>
                ))}
                <th className={cn(th, "w-32")}>Total</th>
                <th className="w-10" />
              </tr>
            </thead>
            <tbody>
              {items.map((it, n) => (
                <tr key={it.id} data-pipe-next-row>
                  <td>
                    <input list="fech-clientes" aria-label={`Cliente da linha ${n + 1} (próximo)`} value={it.client} onChange={(e) => set(it.id, { client: e.target.value })} placeholder="Cliente" className={cell} />
                  </td>
                  <td>
                    <input aria-label={`Projeto da linha ${n + 1} (próximo)`} value={it.project} onChange={(e) => set(it.id, { project: e.target.value })} placeholder="Projeto ou solução" className={cell} />
                  </td>
                  <td>
                    <TypeSelect label={`Tipo da linha ${n + 1} (próximo)`} value={it.type} onChange={(v) => set(it.id, { type: v })} />
                  </td>
                  <td>
                    <StatusSelect label={`Status da linha ${n + 1} (próximo)`} value={it.status} onChange={(v) => set(it.id, { status: v })} />
                  </td>
                  {months.map((m, k) => (
                    <td key={m}>
                      <MoneyInput
                        label={`${MONTHS[m]} da linha ${n + 1}`}
                        value={it.monthly[k]}
                        onChange={(v) => set(it.id, { monthly: it.monthly.map((x, j) => (j === k ? v : x)) as NextItem["monthly"] })}
                      />
                    </td>
                  ))}
                  <td className={calc}>{anyFilled(it.monthly) ? brl.format(rowTotal(it)) : "—"}</td>
                  <td>
                    <RemoveBtn onClick={() => f.setPipeNext((l) => l.filter((x) => x.id !== it.id))} label={`Remover linha ${n + 1} (próximo)`} />
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={4} className="px-2 pt-1 text-right text-xs text-neutral-500">
                  Total do mês
                </td>
                {months.map((_, k) => (
                  <td key={k} className={cn(calc, "bg-ink text-white")}>
                    {brl.format(sum(items.map((i) => i.monthly[k])))}
                  </td>
                ))}
                <td className={cn(calc, "bg-ink font-medium text-white")}>{brl.format(total)}</td>
                <td />
              </tr>
            </tfoot>
          </table>
        )}
      </div>
    </section>
  );
}

/* ======================= 4. contas do ano ======================= */
function Contas({ store }: { store: StefaniniStore }) {
  const f = store.fechamento;
  const [tier, setTier] = useState<Tier | "">("");
  const [uf, setUf] = useState("");
  const [kind, setKind] = useState("");
  const set = (id: number, patch: Partial<Account>) => f.setAccounts((l) => l.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  const list = f.accounts.filter((a) => (!tier || a.tier === tier) && (!uf || a.state === uf) && (!kind || a.kind === kind));
  const filtering = tier || uf || kind;

  return (
    <section id="fech-contas" className={cn(whiteCard, "scroll-mt-4")}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SectionTitle icon={<Briefcase />} title="Contas do ano" subtitle="Classificação, flags e onde cada conta está" />
        <Button
          variant="lime"
          size="sm"
          className="h-9 px-4"
          onClick={() => {
            f.setAccounts((l) => [...l, { id: uid(), client: "", tier: "", top10: false, target: false, state: "", kind: "", notes: "" }]);
            setTier("");
            setUf("");
            setKind("");
          }}
        >
          <Plus /> Adicionar conta
        </Button>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <Stat tone="ink" label="Contas" value={f.accounts.length} />
        {(["A", "B", "C"] as const).map((t) => (
          <Stat key={t} label={`Classe ${t}`} value={f.accounts.filter((a) => a.tier === t).length} />
        ))}
        <Stat tone="acid" label="TOP 10 · Target" value={`${f.accounts.filter((a) => a.top10).length} · ${f.accounts.filter((a) => a.target).length}`} />
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="text-xs text-neutral-500">Filtrar:</span>
        <select aria-label="Filtrar por classificação" value={tier} onChange={(e) => setTier(e.target.value as Tier | "")} className={cn(field, "h-9 w-auto")}>
          <option value="">Todas as classes</option>
          <option value="A">Classe A</option>
          <option value="B">Classe B</option>
          <option value="C">Classe C</option>
        </select>
        <select aria-label="Filtrar por estado" value={uf} onChange={(e) => setUf(e.target.value)} className={cn(field, "h-9 w-auto")}>
          <option value="">Todos os estados</option>
          {UFS.map((u) => (
            <option key={u}>{u}</option>
          ))}
        </select>
        <select aria-label="Filtrar por tipo" value={kind} onChange={(e) => setKind(e.target.value)} className={cn(field, "h-9 w-auto")}>
          <option value="">Privada e governo</option>
          <option value="privada">Privada</option>
          <option value="governo">Governo</option>
        </select>
        {filtering && (
          <button
            onClick={() => {
              setTier("");
              setUf("");
              setKind("");
            }}
            className="text-xs text-[#9B8CFF] hover:underline"
          >
            Limpar filtros
          </button>
        )}
        <span className="ml-auto text-xs text-neutral-500">
          {list.length} de {f.accounts.length}
        </span>
      </div>
      {f.accounts.length > 0 && <SwipeHint className="mt-3" />}
      <div className={cn("overflow-x-auto overscroll-x-contain md:mt-3", f.accounts.length > 0 ? "mt-2" : "mt-3")}>
        {f.accounts.length === 0 ? (
          <Empty>Nenhuma conta ainda. Clique em "Adicionar conta".</Empty>
        ) : list.length === 0 ? (
          <Empty>Nenhuma conta com esses filtros.</Empty>
        ) : (
          <table className="sticky-first w-full min-w-[960px] border-separate border-spacing-x-1 border-spacing-y-1.5" data-testid="contas">
            <thead>
              <tr>
                <th className={th}>Cliente</th>
                <th className={cn(th, "w-24")}>Classe</th>
                <th className={cn(th, "w-44")}>Flags</th>
                <th className={cn(th, "w-24")}>Estado</th>
                <th className={cn(th, "w-32")}>Tipo</th>
                <th className={th}>Observações</th>
                <th className="w-10" />
              </tr>
            </thead>
            <tbody>
              {list.map((a, n) => (
                <tr key={a.id} data-account>
                  <td>
                    <input aria-label={`Cliente da conta ${n + 1}`} value={a.client} onChange={(e) => set(a.id, { client: e.target.value })} placeholder="Cliente" className={cell} />
                  </td>
                  <td>
                    <select aria-label={`Classe da conta ${n + 1}`} value={a.tier} onChange={(e) => set(a.id, { tier: e.target.value as Tier | "" })} className={cell}>
                      <option value="">—</option>
                      <option>A</option>
                      <option>B</option>
                      <option>C</option>
                    </select>
                  </td>
                  <td>
                    <div className="flex gap-1.5">
                      <FlagChip on={a.top10} onClick={() => set(a.id, { top10: !a.top10 })} label="TOP 10" />
                      <FlagChip on={a.target} onClick={() => set(a.id, { target: !a.target })} label="Target" />
                    </div>
                  </td>
                  <td>
                    <select aria-label={`Estado da conta ${n + 1}`} value={a.state} onChange={(e) => set(a.id, { state: e.target.value })} className={cell}>
                      <option value="">—</option>
                      {UFS.map((u) => (
                        <option key={u}>{u}</option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <select aria-label={`Tipo da conta ${n + 1}`} value={a.kind} onChange={(e) => set(a.id, { kind: e.target.value as Account["kind"] })} className={cell}>
                      <option value="">—</option>
                      <option value="privada">Privada</option>
                      <option value="governo">Governo</option>
                    </select>
                  </td>
                  <td>
                    <input aria-label={`Observações da conta ${n + 1}`} value={a.notes} onChange={(e) => set(a.id, { notes: e.target.value })} placeholder="Observações" className={cell} />
                  </td>
                  <td>
                    <RemoveBtn onClick={() => f.setAccounts((l) => l.filter((x) => x.id !== a.id))} label={`Remover conta ${n + 1}`} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}

function FlagChip({ on, onClick, label }: { on: boolean; onClick: () => void; label: string }) {
  return (
    <button
      onClick={onClick}
      role="checkbox"
      aria-checked={on}
      className={cn("h-9 rounded-full px-3 text-xs transition-colors", on ? "bg-ink text-acid" : "bg-[#f2f2ee] text-neutral-500 hover:text-ink")}
    >
      {label}
    </button>
  );
}

/* ======================= 5. férias ======================= */
const daysBetween = (a: string, b: string) => {
  if (!a || !b) return null;
  const d = Math.round((new Date(`${b}T12:00:00`).getTime() - new Date(`${a}T12:00:00`).getTime()) / 86400000) + 1;
  return d;
};

function Ferias({ store }: { store: StefaniniStore }) {
  const f = store.fechamento;
  const days = f.vacations.map((v) => daysBetween(v.start, v.end));
  const totalDays = days.reduce<number>((a, d) => a + (d && d > 0 ? d : 0), 0);
  return (
    <section id="fech-ferias" className={cn(whiteCard, "scroll-mt-4")}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SectionTitle icon={<Palmtree />} title={`Férias de ${f.year}`} subtitle="Dois períodos: início, fim e dias (calculado)" />
        <span className="rounded-full bg-acid px-3 py-1 text-sm" data-testid="ferias-total">
          {totalDays} dia(s) no total
        </span>
      </div>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        {f.vacations.map((v, i) => {
          const d = days[i];
          const set = (patch: Partial<typeof v>) => f.setVacations((l) => l.map((x, j) => (j === i ? { ...x, ...patch } : x)));
          return (
            <div key={i} className="rounded-[22px] bg-[#f6f6f3] p-4" data-vacation={i + 1}>
              <p className="text-sm font-medium">{i + 1}º período</p>
              <div className="mt-3 grid grid-cols-[1fr_1fr_auto] items-end gap-2">
                <label className="min-w-0 text-xs text-neutral-500">
                  Início
                  <input type="date" aria-label={`Início do ${i + 1}º período`} value={v.start} onChange={(e) => set({ start: e.target.value })} className={cn(cell, "mt-1 bg-white")} />
                </label>
                <label className="min-w-0 text-xs text-neutral-500">
                  Fim
                  <input type="date" aria-label={`Fim do ${i + 1}º período`} value={v.end} min={v.start || undefined} onChange={(e) => set({ end: e.target.value })} className={cn(cell, "mt-1 bg-white")} />
                </label>
                <div className="text-xs text-neutral-500">
                  Dias
                  <p className={cn("mt-1 grid h-9 min-w-14 place-items-center rounded-xl bg-ink px-3 text-sm text-white", d !== null && d <= 0 && "bg-red-600")} data-testid={`ferias-dias-${i + 1}`}>
                    {d === null ? "—" : d}
                  </p>
                </div>
              </div>
              {d !== null && d <= 0 && <p className="mt-2 text-xs text-red-600">O fim precisa ser depois do início.</p>}
            </div>
          );
        })}
      </div>
    </section>
  );
}

/* ======================= 6. gráficos ======================= */
function Graficos({ store, curGap, nextGap }: { store: StefaniniStore; curGap: number | null; nextGap: number | null }) {
  const f = store.fechamento;
  const rows = f.quarters.map(totals);
  const nq = (f.currentQ + 1) % 4;
  const curOpen = sum(f.pipeCur.filter((i) => isActive(i.status)).map((i) => i.value));
  const nextOpen = sum(f.pipeNext.filter((i) => isActive(i.status)).map((i) => sum(i.monthly)));

  return (
    <section id="fech-graficos" className={cn("grid scroll-mt-4 gap-5 xl:grid-cols-3")} data-testid="graficos">
      {/* realizado x meta */}
      <div className={whiteCard}>
        <p className="text-lg font-light">Realizado x meta</p>
        <Legend items={[["Meta", "#e4e4de"], ["Realizado", "#0d0d0d"]]} />
        {anyFilled(f.quarters.flatMap((q) => [q.goal, q.newV, q.renew])) ? (
          <Bars
            groups={Q.map((q, i) => ({
              label: q,
              bars: [
                { v: f.quarters[i].goal ?? 0, color: "#e4e4de", title: `Meta ${q}` },
                { v: rows[i].real ?? 0, color: "#0d0d0d", title: `Realizado ${q}` },
              ],
              note: pctFmt(rows[i].hit),
            }))}
          />
        ) : (
          <ChartEmpty>Preencha a tabela de trimestres.</ChartEmpty>
        )}
      </div>

      {/* new x renew */}
      <div className={whiteCard}>
        <p className="text-lg font-light">New x Renew</p>
        <Legend items={[["New", NEW_COLOR], ["Renew", RENEW_COLOR]]} />
        {anyFilled(f.quarters.flatMap((q) => [q.newV, q.renew])) ? (
          <Bars
            stacked
            groups={Q.map((q, i) => ({
              label: q,
              bars: [
                { v: f.quarters[i].newV ?? 0, color: NEW_COLOR, title: `New ${q}` },
                { v: f.quarters[i].renew ?? 0, color: RENEW_COLOR, title: `Renew ${q}` },
              ],
              note: rows[i].newShare === null ? "—" : `${Math.round((rows[i].newShare ?? 0) * 100)}% New`,
            }))}
          />
        ) : (
          <ChartEmpty>Preencha New e Renew nos trimestres.</ChartEmpty>
        )}
      </div>

      {/* pipeline x gap */}
      <div className={whiteCard}>
        <p className="text-lg font-light">Pipeline x GAP</p>
        <Legend items={[["Pipeline em aberto", NEW_COLOR], ["GAP", "#e4e4de"]]} />
        {curOpen || nextOpen || (curGap ?? 0) > 0 || (nextGap ?? 0) > 0 ? (
          <Bars
            groups={[
              { label: `${Q[f.currentQ]} (atual)`, bars: [{ v: curOpen, color: NEW_COLOR, title: "Pipeline" }, { v: Math.max(0, curGap ?? 0), color: "#e4e4de", title: "GAP" }], note: cov(curOpen, curGap) },
              { label: `${Q[nq]} (próximo)`, bars: [{ v: nextOpen, color: NEW_COLOR, title: "Pipeline" }, { v: Math.max(0, nextGap ?? 0), color: "#e4e4de", title: "GAP" }], note: cov(nextOpen, nextGap) },
            ]}
          />
        ) : (
          <ChartEmpty>Preencha metas e pipeline.</ChartEmpty>
        )}
      </div>
    </section>
  );
}

const cov = (open: number, gap: number | null) => (gap === null ? "—" : gap <= 0 ? "meta batida" : `${(open / gap).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}x`);

function Legend({ items }: { items: [string, string][] }) {
  return (
    <div className="mt-1 flex flex-wrap gap-3 text-xs text-neutral-600">
      {items.map(([l, c]) => (
        <span key={l} className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-sm" style={{ background: c }} />
          {l}
        </span>
      ))}
    </div>
  );
}

function ChartEmpty({ children }: { children: ReactNode }) {
  return <div className="mt-4 grid h-48 place-items-center rounded-[20px] border border-dashed border-neutral-300 px-4 text-center text-sm text-neutral-500">{children}</div>;
}

type BarGroup = { label: string; bars: { v: number; color: string; title: string }[]; note?: string };
function Bars({ groups, stacked }: { groups: BarGroup[]; stacked?: boolean }) {
  const max = Math.max(1, ...groups.map((g) => (stacked ? g.bars.reduce((a, b) => a + b.v, 0) : Math.max(...g.bars.map((b) => b.v)))));
  return (
    <div className="mt-4 flex h-48 items-end gap-3">
      {groups.map((g) => (
        <div key={g.label} className="flex h-full min-w-0 flex-1 flex-col items-center gap-1.5">
          <span className="text-[11px] text-neutral-500">{g.note}</span>
          <div className={cn("flex w-full flex-1 justify-center", stacked ? "flex-col-reverse items-center" : "items-end gap-1")}>
            {g.bars.map((b) => (
              <div
                key={b.title}
                title={`${b.title}: ${brl.format(b.v)}`}
                className={cn(stacked ? "w-2/3 first:rounded-b-md last:rounded-t-md" : "w-2/5 rounded-t-md")}
                style={{ height: `${(b.v / max) * 100}%`, background: b.color, minHeight: b.v ? 2 : 0 }}
              />
            ))}
          </div>
          <span className="truncate text-xs">{g.label}</span>
        </div>
      ))}
    </div>
  );
}
