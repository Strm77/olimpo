import { useMemo, useState, type FormEvent } from "react";
import { AlertTriangle, ArrowRight, Check, Lightbulb, Plus, TrendingUp, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { addMonths, dayInMonth, monthKey, monthName, shortDate, todayIso } from "./data";
import {
  categoryTotals,
  CAT_COLOR,
  dataChecks,
  forecast,
  fmt,
  insights as buildInsights,
  mesCurto,
  mesNome,
  monthSummary,
  monthlySeries,
  sum,
} from "./engine";
import type { CofrinhoStore } from "./store";
import { Badge, Bar, Btn, C, Chips, Empty, IconBtn, InfoTip, inp, lbl, panel, parseMoney, h2, sub } from "./kit";
import { BN, GRADIENTE, Stat } from "@/components/bento";

export function Painel({ store }: { store: CofrinhoStore }) {
  const { month, ledger, flows, setTab } = store;
  const today = todayIso();
  const cur = monthKey(today);
  const s = useMemo(() => monthSummary(ledger, flows, month), [ledger, flows, month]);
  const isCur = month === cur;
  const nomeMes = monthName(month).toLowerCase();
  const tudoPago = s.contasMes > 0 && s.pendCount === 0;
  const pct = s.totalMesValor > 0 ? Math.round((s.pagasMesValor / s.totalMesValor) * 100) : 0;
  const vencido = s.vencMes + s.vencAntes;

  return (
    <div className="space-y-4">
      {/* resposta direta: o mês está pago ou o que falta */}
      <section data-testid="situacao-mes" className="bn-card flex flex-col gap-4 p-5 sm:p-6" aria-label={`Situação de ${nomeMes}`}>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="bn-label text-[#8a8a85]">Contas de {nomeMes}</p>
            <p className="bn-title mt-1 text-[clamp(28px,4.2vw,52px)] leading-[0.95]" style={{ color: tudoPago ? BN.verde : BN.texto }}>
              {s.contasMes === 0
                ? "Nenhuma conta neste mês"
                : tudoPago
                  ? "Tudo pago."
                  : <>Falta pagar <span style={{ color: vencido > 0 ? BN.rosa : BN.amarelo }}>{fmt(s.pendentes)}</span></>}
            </p>
            <p className="mt-2 text-[14px] font-semibold text-[#8a8a85]">
              {s.contasMes === 0
                ? "cadastre as contas na aba Contas"
                : `${s.pagasMes} de ${s.contasMes} contas pagas${s.vencMesCount ? ` · ${s.vencMesCount} vencida(s)` : ""}${s.pendCount - s.vencMesCount > 0 ? ` · ${s.pendCount - s.vencMesCount} a vencer` : ""}`}
            </p>
          </div>
          {s.pendCount > 0 && (
            <Btn kind="primary" onClick={() => setTab("contas")}>
              Ver o que falta <ArrowRight />
            </Btn>
          )}
        </div>
        {s.contasMes > 0 && (
          <div className="relative h-11 rounded-full bg-[#1e1e1e]" role="img" aria-label={`${pct}% do valor das contas de ${nomeMes} já foi pago`}>
            <i className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${Math.max(pct ? 8 : 0, pct)}%`, background: tudoPago ? BN.verde : GRADIENTE }} />
            <span className={cn("absolute top-1/2 -translate-y-1/2 text-[13px] font-extrabold", pct >= 25 ? "left-4 text-[#000000]" : "right-4 text-[#c9c9c4]")}>
              {fmt(s.pagasMesValor)} pagos de {fmt(s.totalMesValor)} · {pct}%
            </span>
          </div>
        )}
      </section>

      {/* os quatro números do mês */}
      <div className="grid grid-cols-2 gap-2.5 xl:grid-cols-4 md:gap-3.5 max-sm:[&_.bn-card]:!min-h-[136px] max-sm:[&_.truncate]:whitespace-normal">
        <Stat
          label={`Receita ${isCur ? "do mês" : `de ${mesCurto(month)}`}`}
          value={fmt(s.receitas)}
          money
          testid="receita-mes"
          color={BN.verde}
          fill
          hint={s.previstas > 0 ? `+ ${fmt(s.previstas)} ainda previstas` : "o que entrou no mês"}
          extra={<InfoTip label="Receita do mês" text="Soma das receitas registradas com data neste mês. Receitas previstas (ainda não confirmadas) aparecem à parte." />}
          onClick={() => setTab("movimentacoes")}
        />
        <Stat
          label={`Despesas pagas ${isCur ? "no mês" : `em ${mesCurto(month)}`}`}
          value={fmt(s.despesas)}
          money
          testid="despesas-pagas"
          color={BN.lilas}
          fill
          hint={s.guardado ? `não inclui ${fmt(s.guardado)} guardados em metas` : "tudo o que já saiu no mês"}
          extra={<InfoTip label="Despesas pagas no mês" text="Soma de tudo que foi pago com data neste mês: contas pagas, despesas lançadas, parcelas antecipadas e pagamentos de fatura. Compras no cartão entram quando a fatura é paga." />}
          onClick={() => setTab("movimentacoes")}
        />
        <Stat
          label="Contas pendentes"
          value={fmt(s.pendentes)}
          money
          testid="falta-pagar"
          color={BN.amarelo}
          fill={s.pendentes > 0}
          hint={s.pendCount ? `${s.pendCount} conta(s) de ${mesCurto(month)} sem pagamento` : "nenhuma conta em aberto"}
          extra={<InfoTip label="Contas pendentes" text="Contas com vencimento neste mês que ainda não foram marcadas como pagas, incluindo as já vencidas." />}
          onClick={() => setTab("contas")}
        />
        <Stat
          label="Valores vencidos"
          value={fmt(vencido)}
          money
          testid="vencidos"
          color={BN.rosa}
          fill={vencido > 0}
          hint={
            vencido === 0
              ? "nada atrasado"
              : s.vencAntesCount
                ? `${s.vencMesCount} de ${mesCurto(month)} + ${s.vencAntesCount} de meses anteriores (${fmt(s.vencAntes)})`
                : `${s.vencMesCount} conta(s) passaram do vencimento`
          }
          extra={<InfoTip label="Valores vencidos" text="Contas que passaram do vencimento sem pagamento: as deste mês e as que ficaram em aberto de meses anteriores." />}
          onClick={() => setTab("contas")}
        />
      </div>

      <Conferencia store={store} />

      <div className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <Evolucao store={store} />
        <Receitas store={store} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.25fr_1fr]">
        <Previsao store={store} />
        <Insights store={store} />
      </div>

      <Categorias store={store} />
    </div>
  );
}

/* ======================= saldo de referência ======================= */
function Receitas({ store }: { store: CofrinhoStore }) {
  const { month, incomes, setIncomes, expected, confirmIncome } = store;
  const [desc, setDesc] = useState("");
  const [value, setValue] = useState("");
  const [err, setErr] = useState("");
  const list = incomes.filter((i) => monthKey(i.date) === month).sort((a, b) => (a.date < b.date ? 1 : -1));
  const prev = expected.filter((i) => monthKey(i.date) === month);
  const add = (e: FormEvent) => {
    e.preventDefault();
    const v = parseMoney(value);
    if (!desc.trim() || v === null) return setErr("Informe a descrição e um valor maior que zero.");
    const date = monthKey(todayIso()) === month ? todayIso() : dayInMonth(month, 1);
    setIncomes((l) => [...l, { id: Date.now(), description: desc.trim(), amount: v, date, category: "Outras receitas" }]);
    setDesc("");
    setValue("");
    setErr("");
  };
  return (
    <section className={cn(panel, "flex flex-col")} aria-label="Receitas do mês">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className={h2}>Receitas de {monthName(month).toLowerCase()}</h2>
          <p className={sub}>{fmt(sum(list, (i) => i.amount))} recebidos</p>
        </div>
        <Btn onClick={() => store.setTab("movimentacoes")}>
          Todas <ArrowRight />
        </Btn>
      </div>
      <form onSubmit={add} className="mt-3 grid grid-cols-[minmax(0,1fr)_110px_auto] gap-2">
        <input aria-label="Descrição da receita" placeholder="Ex.: salário" value={desc} onChange={(e) => setDesc(e.target.value)} className={inp} />
        <input aria-label="Valor da receita" placeholder="0,00" inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} className={inp} />
        <IconBtn label="Adicionar receita" type="submit" className="border-[#4be38d] text-[#4be38d]">
          <Plus />
        </IconBtn>
      </form>
      {err && (
        <p role="alert" className="mt-2 text-xs text-[#ff8b7d]">
          {err}
        </p>
      )}
      <ul className="mt-3 max-h-64 flex-1 space-y-1.5 overflow-y-auto">
        {list.length + prev.length === 0 && <li className="py-3 text-sm text-[#8a8a85]">Nenhuma receita neste mês.</li>}
        {prev.map((i) => (
          <li key={i.id} className="flex items-center gap-2 rounded-xl border border-dashed border-[#2c4a6e] px-3 py-2 text-sm">
            <span className="min-w-0 flex-1 break-words">
              {i.description} <span className="text-xs text-[#6aa8ff]">prevista · {shortDate(i.date)}</span>
            </span>
            <span className="tabular-nums text-[#6aa8ff]">{fmt(i.amount)}</span>
            <IconBtn label={`Confirmar recebimento de ${i.description}`} onClick={() => confirmIncome(i, i.date > todayIso() ? i.date : todayIso())}>
              <Check />
            </IconBtn>
          </li>
        ))}
        {list.map((i) => (
          <li key={i.id} className="flex items-center gap-2 rounded-xl bg-[#1a1a1a] px-3 py-2 text-sm">
            <span className="min-w-0 flex-1 break-words">{i.description}</span>
            <span className="font-bold tabular-nums text-[#4be38d]">{fmt(i.amount)}</span>
            {i.source === "shark" ? (
              <Badge tone="cinza">Shark</Badge>
            ) : (
              <button onClick={() => setIncomes((l) => l.filter((x) => x.id !== i.id))} aria-label={`Excluir ${i.description}`} className="text-[#8a8a85] hover:text-[#ff6b5a]">
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ======================= evolução (gráfico) ======================= */
type Periodo = "6" | "12" | "ano" | "custom";
function Evolucao({ store }: { store: CofrinhoStore }) {
  const { ledger, flows } = store;
  const cur = monthKey(todayIso());
  const [per, setPer] = useState<Periodo>("12");
  const [from, setFrom] = useState(addMonths(cur, -5));
  const [to, setTo] = useState(cur);
  const [sel, setSel] = useState<number | null>(null);
  const [show, setShow] = useState({ receitas: true, despesas: true, saldo: true });
  const [a, b] = per === "6" ? [addMonths(cur, -5), cur] : per === "12" ? [addMonths(cur, -11), cur] : per === "ano" ? [`${cur.slice(0, 4)}-01`, cur] : from <= to ? [from, to] : [to, from];
  const data = useMemo(() => monthlySeries(ledger, flows, a, b), [ledger, flows, a, b]);
  const max = Math.max(1, ...data.flatMap((d) => [show.receitas ? d.receitas : 0, show.despesas ? d.despesas : 0, show.saldo ? d.saldo : 0]));
  const min = Math.min(0, ...data.map((d) => (show.saldo ? d.saldo : 0)));
  const W = 640;
  const H = 220;
  const top = 10;
  const bottom = 22;
  const y = (v: number) => top + ((max - v) / (max - min)) * (H - top - bottom);
  const bw = (W - 20) / Math.max(1, data.length);
  const x = (i: number) => 10 + bw * i + bw / 2;
  const active = sel !== null ? data[sel] : data.at(-1);
  const empty = data.every((d) => d.receitas === 0 && d.despesas === 0);

  return (
    <section className={panel} aria-label="Evolução financeira">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className={cn(h2, "flex items-center gap-2")}>
            <TrendingUp className="h-5 w-5 text-[#6aa8ff]" /> Evolução financeira
          </h2>
          <p className={sub}>Receitas, despesas pagas e saldo no fim de cada mês</p>
        </div>
        <Chips
          label="Período do gráfico"
          value={per}
          onChange={setPer}
          options={[
            { value: "6", label: "6 meses" },
            { value: "12", label: "12 meses" },
            { value: "ano", label: "Ano atual" },
            { value: "custom", label: "Personalizado" },
          ]}
        />
      </div>
      {per === "custom" && (
        <div className="mt-3 flex flex-wrap gap-2">
          <label className="w-40">
            <span className={lbl}>De</span>
            <input type="month" value={from} onChange={(e) => e.target.value && setFrom(e.target.value)} className={inp} />
          </label>
          <label className="w-40">
            <span className={lbl}>Até</span>
            <input type="month" value={to} onChange={(e) => e.target.value && setTo(e.target.value)} className={inp} />
          </label>
        </div>
      )}
      <div className="mt-3 flex flex-wrap gap-3 text-xs">
        {(
          [
            ["receitas", "Receitas", C.verde],
            ["despesas", "Despesas", C.vermelho],
            ["saldo", "Saldo", C.azul],
          ] as const
        ).map(([k, l, c]) => (
          <label key={k} className="flex cursor-pointer items-center gap-1.5 text-[#bdbdb8]">
            <input type="checkbox" checked={show[k]} onChange={(e) => setShow((s) => ({ ...s, [k]: e.target.checked }))} className="accent-[#ff4d17]" />
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: c }} /> {l}
          </label>
        ))}
      </div>
      {empty ? (
        <div className="mt-3">
          <Empty>Ainda não há movimentos neste período.</Empty>
        </div>
      ) : (
        <>
          <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 h-auto w-full touch-pan-y" role="img" aria-label="Gráfico de receitas, despesas e saldo por mês" onMouseLeave={() => setSel(null)}>
            <line x1={0} x2={W} y1={y(0)} y2={y(0)} stroke="#333" />
            {data.map((d, i) => {
              const w = Math.min(18, bw / 3);
              return (
                <g key={d.month} onMouseEnter={() => setSel(i)} onClick={() => setSel(i)} className="cursor-pointer">
                  <rect x={x(i) - bw / 2} y={0} width={bw} height={H} fill={sel === i ? "#1a1a1a" : "transparent"} />
                  {show.receitas && <rect x={x(i) - w - 1} y={y(d.receitas)} width={w} height={Math.max(0, y(0) - y(d.receitas))} rx={3} fill={C.verde} />}
                  {show.despesas && <rect x={x(i) + 1} y={y(d.despesas)} width={w} height={Math.max(0, y(0) - y(d.despesas))} rx={3} fill={C.vermelho} />}
                  <text x={x(i)} y={H - 4} textAnchor="middle" fontSize={11} fill="#8a8a85">
                    {mesCurto(d.month)}
                  </text>
                </g>
              );
            })}
            {show.saldo && (
              <>
                <polyline fill="none" stroke={C.azul} strokeWidth={2.5} points={data.map((d, i) => `${x(i)},${y(d.saldo)}`).join(" ")} pointerEvents="none" />
                {data.map((d, i) => (
                  <circle key={d.month} cx={x(i)} cy={y(d.saldo)} r={sel === i ? 5 : 3} fill={C.azul} pointerEvents="none" />
                ))}
              </>
            )}
          </svg>
          {active && (
            <div className="mt-2 grid grid-cols-2 gap-2 rounded-xl bg-[#0b0b0b] p-3 text-xs sm:grid-cols-4" aria-live="polite">
              <p className="col-span-2 font-bold capitalize text-[#f4f4f0] sm:col-span-4">{mesNome(active.month)}</p>
              <p>
                <span className="text-[#8a8a85]">Receitas </span>
                <b className="tabular-nums text-[#4be38d]">{fmt(active.receitas)}</b>
              </p>
              <p>
                <span className="text-[#8a8a85]">Despesas </span>
                <b className="tabular-nums text-[#ff6b5a]">{fmt(active.despesas)}</b>
              </p>
              <p>
                <span className="text-[#8a8a85]">Resultado </span>
                <b className={cn("tabular-nums", active.resultado < 0 ? "text-[#ff6b5a]" : "text-[#f4f4f0]")}>{fmt(active.resultado)}</b>
              </p>
              <p>
                <span className="text-[#8a8a85]">Saldo no fim </span>
                <b className="tabular-nums text-[#6aa8ff]">{fmt(active.saldo)}</b>
              </p>
            </div>
          )}
        </>
      )}
    </section>
  );
}

/* ======================= previsão ======================= */
function Previsao({ store }: { store: CofrinhoStore }) {
  const { ledger, flows } = store;
  const [n, setN] = useState<"3" | "6" | "12">("6");
  const fc = useMemo(() => forecast(ledger, flows, Number(n)), [ledger, flows, n]);
  const max = Math.max(1, ...fc.flatMap((m) => [m.compromissos, m.receitas]));
  const peak = fc.reduce((a, m) => (m.compromissos > a.compromissos ? m : a), fc[0]);
  const partial = fc.some((m) => m.semReceita);
  return (
    <section className={panel} aria-label="Previsão dos próximos meses">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className={h2}>Previsão dos próximos meses</h2>
          <p className={sub}>Do saldo de hoje, somando receitas previstas e descontando compromissos</p>
        </div>
        <Chips
          label="Meses da previsão"
          value={n}
          onChange={setN}
          options={[
            { value: "3", label: "3 meses" },
            { value: "6", label: "6 meses" },
            { value: "12", label: "12 meses" },
          ]}
        />
      </div>
      {partial && (
        <p className="mt-3 flex items-start gap-2 rounded-xl border border-[#3d3a1c] bg-[#1c1a0d] p-3 text-xs text-[#ffd84d]">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          Projeção parcial: há meses sem receitas previstas. Cadastre receitas recorrentes (ex.: salário) em Movimentações para uma previsão completa. Nada é inventado.
        </p>
      )}
      <ul className="mt-3 max-h-[560px] space-y-2 overflow-y-auto">
        {fc.map((m) => (
          <li key={m.month} className={cn("rounded-xl border p-3", m === peak && m.compromissos > 0 ? "border-[#5a4a1c]" : "border-[#222]")}>
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="font-bold capitalize">
                {mesNome(m.month)}
                {m === peak && m.compromissos > 0 && (
                  <span className="ml-2 align-middle">
                    <Badge tone="amarelo">mais compromissos</Badge>
                  </span>
                )}
              </span>
              <span className={cn("font-extrabold tabular-nums", m.saldo < 0 ? "text-[#ff6b5a]" : "text-[#6aa8ff]")} title="Saldo projetado no fim do mês">
                {fmt(m.saldo)}
              </span>
            </div>
            <div className="mt-2 space-y-1">
              {(
                [
                  ["Receitas", m.receitas, C.verde],
                  ["Comprometido", m.compromissos, C.amarelo],
                ] as const
              ).map(([l, v, c]) => (
                <div key={l} className="flex items-center gap-2 text-[11px] text-[#8a8a85]">
                  <span className="w-24 shrink-0">{l}</span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#1f1f1f]">
                    <div className="h-full rounded-full" style={{ width: `${(v / max) * 100}%`, background: c }} />
                  </div>
                  <span className="w-24 shrink-0 text-right tabular-nums text-[#d6d6d1]">{fmt(v)}</span>
                </div>
              ))}
            </div>
            {m.compromissos > 0 && (
              <p className="mt-1.5 text-[11px] text-[#8a8a85]">
                {[m.contas && `contas ${fmt(m.contas)}`, m.dividas && `dívidas ${fmt(m.dividas)}`, m.cartoes && `faturas ${fmt(m.cartoes)}`, m.assinaturas && `assinaturas ${fmt(m.assinaturas)}`]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            )}
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[11px] text-[#5c5c58]">O saldo de cada mês é projetado: não é o saldo atual.</p>
    </section>
  );
}

function Insights({ store }: { store: CofrinhoStore }) {
  const { ledger, flows, setTab } = store;
  const list = useMemo(() => buildInsights(ledger, flows), [ledger, flows]);
  const toneColor = { info: C.azul, bom: C.verde, atencao: C.amarelo, critico: C.vermelho };
  return (
    <section className={panel} aria-label="Inteligência financeira">
      <h2 className={cn(h2, "flex items-center gap-2")}>
        <Lightbulb className="h-5 w-5 text-[#6aa8ff]" /> Inteligência financeira
      </h2>
      <p className={sub}>Calculado a partir dos seus registros</p>
      <ul className="mt-3 space-y-1.5">
        {list.length === 0 && <li className="py-3 text-sm text-[#8a8a85]">Ainda não há dados suficientes para análises.</li>}
        {list.map((i) => (
          <li key={i.id}>
            <button type="button" onClick={() => i.tab !== "painel" && setTab(i.tab)} className="flex w-full items-start gap-2 rounded-xl bg-[#1a1a1a] p-2.5 text-left text-sm hover:bg-[#202020]">
              <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: toneColor[i.tone] }} />
              <span className="min-w-0 flex-1">{i.text}</span>
              {i.tab !== "painel" && <ArrowRight className="mt-0.5 h-4 w-4 shrink-0 text-[#5c5c58]" />}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ======================= despesas por categoria ======================= */
function Categorias({ store }: { store: CofrinhoStore }) {
  const { flows, month } = store;
  const cats = categoryTotals(flows, month);
  const total = sum(cats, (c) => c.value);
  if (!cats.length) return null;
  return (
    <section className={panel} aria-label="Despesas por categoria">
      <h2 className={h2}>Para onde foi o dinheiro em {monthName(month).toLowerCase()}</h2>
      <p className={sub}>Despesas pagas, por categoria · {fmt(total)}</p>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {cats.map((c) => (
          <li key={c.category} className="rounded-xl bg-[#1a1a1a] p-3">
            <div className="flex items-center justify-between gap-2 text-sm">
              <span className="flex items-center gap-2 font-semibold">
                <span className="h-2.5 w-2.5 rounded-sm" style={{ background: CAT_COLOR[c.category] ?? C.cinza }} />
                {c.category}
              </span>
              <span className="tabular-nums">{fmt(c.value)}</span>
            </div>
            <div className="mt-2">
              <Bar pct={(c.value / total) * 100} color={CAT_COLOR[c.category] ?? C.cinza} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ======================= conferência dos dados ======================= */
function Conferencia({ store }: { store: CofrinhoStore }) {
  const { ledger, setTab, readAlerts, setReadAlerts } = store;
  const list = useMemo(() => dataChecks(ledger), [ledger]).filter((c) => c.id !== "sem-ref" && !readAlerts.includes(`conf:${c.id}`));
  if (!list.length) return null;
  return (
    <section className="rounded-[22px] border border-[#3d3a1c] bg-[#14120a] p-4" aria-label="Conferência dos dados">
      <p className="flex items-center gap-2 text-sm font-bold text-[#ffd84d]">
        <AlertTriangle className="h-4 w-4" /> Conferência dos dados · nada foi alterado
      </p>
      <ul className="mt-2 space-y-1.5">
        {list.map((c) => (
          <li key={c.id} className="flex flex-wrap items-start gap-2 text-sm text-[#e8e4c8]">
            <span className="min-w-0 flex-1">{c.text}</span>
            <button type="button" onClick={() => setTab(c.tab)} className="text-xs font-semibold text-[#f4f4f0] hover:underline">
              Ver
            </button>
            <button type="button" onClick={() => setReadAlerts((l) => [...l, `conf:${c.id}`].slice(-400))} className="text-xs font-semibold text-[#8a8a85] hover:text-[#f4f4f0]">
              Está certo, ocultar
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
