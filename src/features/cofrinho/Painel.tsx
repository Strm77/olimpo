import { useMemo, useState, type FormEvent } from "react";
import { AlertTriangle, ArrowRight, Bell, CalendarDays, Check, Lightbulb, Pencil, Plus, Settings2, TrendingUp, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { addMonths, dayInMonth, monthKey, monthName, shortDate, todayIso } from "./data";
import {
  alerts as buildAlerts,
  balanceAt,
  calendarItems,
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
  type CalKind,
} from "./engine";
import type { CofrinhoStore, CofrinhoTab } from "./store";
import { Badge, Bar, Btn, C, Chips, Empty, IconBtn, InfoTip, inp, lbl, moneyStr, panel, parseMoney, h2, sub } from "./kit";
import { BN, GRADIENTE, Stat } from "@/components/bento";

export function Painel({ store }: { store: CofrinhoStore }) {
  const { month, ledger, flows, setTab } = store;
  const today = todayIso();
  const cur = monthKey(today);
  const s = useMemo(() => monthSummary(ledger, flows, month), [ledger, flows, month]);
  const saldo = useMemo(() => balanceAt(ledger, flows, today), [ledger, flows, today]);
  /* compromissos até o fim do mês atual: contas em aberto do mês + atrasadas de antes */
  const comprometido = sum(
    ledger.bills.filter((b) => !b.canceledAt && !b.paidAt && b.due <= dayInMonth(cur, 31)),
    (b) => b.amount
  );
  const disponivel = Math.round((saldo - comprometido) * 100) / 100;
  const isCur = month === cur;

  return (
    <div className="space-y-4">
      {/* blocos principais, no padrão da aba Tarefas */}
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4 md:gap-3.5">
        <Stat
          label="Saldo atual"
          value={fmt(saldo)}
          money
          testid="saldo-atual"
          color={saldo < 0 ? BN.rosa : BN.amarelo}
          fill
          minH={300}
          className="md:col-span-2 xl:row-span-2 [&_.bn-big]:!text-[clamp(40px,12cqi,96px)]"
          hint={ledger.config.saldoRef ? `a partir do saldo informado em ${shortDate(ledger.config.saldoRef.data)}` : "receitas − saídas registradas até hoje"}
          extra={
            <InfoTip
              label="Saldo atual"
              text={
                <>
                  Dinheiro disponível <b>hoje</b>. {ledger.config.saldoRef ? "Parte do saldo que você informou e soma" : "Soma"} as receitas e desconta contas pagas, despesas, antecipações, pagamentos de fatura e o que foi guardado em
                  metas (retiradas voltam). Não inclui nada futuro.
                </>
              }
            />
          }
        />
        <Stat
          label={`Receitas ${isCur ? "do mês" : mesCurto(month)}`}
          value={fmt(s.receitas)}
          money
          color={BN.verde}
          fill
          hint={s.previstas > 0 ? `+ ${fmt(s.previstas)} previstas` : "entradas registradas"}
          onClick={() => setTab("movimentacoes")}
        />
        <Stat
          label={`Despesas pagas ${isCur ? "no mês" : mesCurto(month)}`}
          value={fmt(s.despesas)}
          money
          color={BN.rosa}
          hint={s.guardado ? `${fmt(s.guardado)} foram para metas` : "só o que já foi pago"}
          onClick={() => setTab("movimentacoes")}
        />
        <Stat
          label="Contas pendentes"
          value={fmt(s.pendentes)}
          money
          testid="falta-pagar"
          color={BN.amarelo}
          hint={`${s.pendCount} conta(s) em ${mesCurto(month)}`}
          onClick={() => setTab("contas")}
        />
        <Stat
          label="Valores vencidos"
          value={fmt(s.vencidas)}
          money
          color={BN.rosa}
          fill={s.vencidas > 0}
          hint={s.vencCount ? `${s.vencCount} conta(s) atrasada(s)` : "nada atrasado"}
          onClick={() => setTab("contas")}
        />
        <div className="bn-card flex flex-col gap-3 p-4 sm:p-5 md:col-span-2 xl:col-span-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-[13px] font-bold text-[#c9c9c4]">
                <i className="h-2 w-2 rounded-full" style={{ background: BN.lilas }} /> Disponível após compromissos
                <InfoTip label="Disponível após compromissos" text="Saldo atual menos as contas em aberto até o fim do mês atual (incluindo as atrasadas). É uma estimativa: não soma receitas futuras." />
              </p>
              <p data-testid="disponivel" className="bn-big bn-money mt-2" style={{ fontSize: "clamp(36px,5vw,64px)", color: disponivel < 0 ? BN.rosa : BN.texto }}>
                {fmt(disponivel)}
              </p>
            </div>
            <p className="text-right text-[13px] font-semibold text-[#8a8a85]">
              {disponivel < 0 ? "o saldo não cobre o que vence até o fim do mês" : `${fmt(comprometido)} a pagar até ${shortDate(dayInMonth(cur, 31))}`}
            </p>
          </div>
          <div className="relative h-11 rounded-full bg-[#1e1e1e]" role="img" aria-label="Quanto do saldo já está comprometido">
            <i
              className="absolute inset-y-0 left-0 rounded-full"
              style={{ width: `${saldo > 0 ? Math.max(8, Math.min(100, (Math.max(0, disponivel) / saldo) * 100)) : 0}%`, background: GRADIENTE, boxShadow: `0 0 28px ${BN.lilas}66` }}
            />
            {saldo > 0 && <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[13px] font-extrabold text-[#000000]">{Math.round((Math.max(0, disponivel) / saldo) * 100)}% livre</span>}
          </div>
        </div>
      </div>

      <SaldoRef store={store} saldo={saldo} />
      <Conferencia store={store} />

      <div className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <Evolucao store={store} />
        <Receitas store={store} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.25fr_1fr]">
        <Previsao store={store} />
        <Calendario store={store} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Alertas store={store} />
        <Insights store={store} />
      </div>

      <Categorias store={store} />
    </div>
  );
}

/* ======================= saldo de referência ======================= */
function SaldoRef({ store, saldo }: { store: CofrinhoStore; saldo: number }) {
  const { config, setConfig } = store;
  const [open, setOpen] = useState(false);
  const [val, setVal] = useState("");
  const [err, setErr] = useState("");
  const save = (e: FormEvent) => {
    e.preventDefault();
    const neg = val.trim().startsWith("-");
    const v = parseMoney(val.replace("-", ""), true);
    if (v === null) return setErr("Informe um valor, por exemplo 2.350,00.");
    setConfig({ ...config, saldoRef: { valor: neg ? -v : v, data: todayIso() } });
    setOpen(false);
    setErr("");
  };
  if (!open)
    return (
      <div className="flex flex-wrap items-center gap-2 text-xs text-[#8a8a85]">
        <span>{config.saldoRef ? `Saldo de referência: ${fmt(config.saldoRef.valor)} em ${shortDate(config.saldoRef.data)}.` : "O saldo é calculado só pelo que foi registrado aqui."}</span>
        <button type="button" onClick={() => (setVal(moneyStr(saldo)), setOpen(true))} className="inline-flex items-center gap-1 font-semibold text-[#f4f4f0] underline-offset-2 hover:underline">
          <Pencil className="h-3 w-3" /> {config.saldoRef ? "Atualizar saldo de referência" : "Informar quanto tenho hoje"}
        </button>
        {config.saldoRef && (
          <button type="button" onClick={() => setConfig({ ...config, saldoRef: undefined })} className="font-semibold text-[#ff8b7d] hover:underline">
            Remover referência
          </button>
        )}
      </div>
    );
  return (
    <form onSubmit={save} className={cn(panel, "flex flex-wrap items-end gap-3")} aria-label="Saldo de referência">
      <label className="min-w-[200px] flex-1">
        <span className={lbl}>Quanto você tem hoje nas contas?</span>
        <input value={val} onChange={(e) => setVal(e.target.value)} inputMode="decimal" className={inp} autoFocus aria-label="Saldo de hoje" />
      </label>
      <p className="w-full text-xs text-[#8a8a85] sm:w-auto sm:flex-1">O saldo atual passa a partir deste valor e soma só o que for registrado depois de hoje. Nenhum lançamento é alterado.</p>
      {err && (
        <p role="alert" className="w-full text-sm text-[#ff8b7d]">
          {err}
        </p>
      )}
      <Btn onClick={() => setOpen(false)}>Cancelar</Btn>
      <Btn kind="primary" type="submit">
        <Check /> Salvar
      </Btn>
    </form>
  );
}

/* ======================= receitas do mês (atalho) ======================= */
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

/* ======================= calendário ======================= */
const CAL_COLOR: Record<CalKind, string> = { pago: C.verde, recebido: C.verde, pendente: C.cinza, vencendo: C.amarelo, atrasado: C.vermelho, receita: C.azul };
const CAL_LABEL: Record<CalKind, string> = { pago: "Pago", recebido: "Recebido", pendente: "Pendente", vencendo: "Vencendo", atrasado: "Atrasado", receita: "Receita prevista" };
function Calendario({ store }: { store: CofrinhoStore }) {
  const { month, ledger, setTab } = store;
  const items = useMemo(() => calendarItems(ledger, month), [ledger, month]);
  const [day, setDay] = useState<string | null>(null);
  const first = new Date(`${month}-01T12:00:00`);
  const lead = (first.getDay() + 6) % 7; // segunda primeiro
  const days = Number(dayInMonth(month, 31).slice(8, 10));
  const today = todayIso();
  const cells: (string | null)[] = [...Array<null>(lead).fill(null), ...Array.from({ length: days }, (_, i) => dayInMonth(month, i + 1))];
  const dayItems = day ? items.filter((i) => i.date === day) : [];
  return (
    <section className={panel} aria-label="Calendário financeiro">
      <h2 className={cn(h2, "flex items-center gap-2")}>
        <CalendarDays className="h-5 w-5 text-[#ff4d17]" /> Calendário de {monthName(month).toLowerCase()}
      </h2>
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-[#8a8a85]">
        {(["pago", "pendente", "vencendo", "atrasado", "receita"] as CalKind[]).map((k) => (
          <span key={k} className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full" style={{ background: CAL_COLOR[k] }} />
            {CAL_LABEL[k]}
          </span>
        ))}
      </div>
      <div className="mt-3 grid grid-cols-7 gap-1 text-center text-[10px] font-bold uppercase tracking-[0.06em] text-[#5c5c58]">
        {["seg", "ter", "qua", "qui", "sex", "sáb", "dom"].map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {cells.map((d, i) => {
          if (!d) return <span key={`v${i}`} />;
          const its = items.filter((x) => x.date === d);
          const kinds = [...new Set(its.map((x) => x.kind))];
          return (
            <button
              key={d}
              type="button"
              onClick={() => setDay(day === d ? null : d)}
              aria-label={`Dia ${Number(d.slice(8))}: ${its.length} lançamento(s)`}
              aria-pressed={day === d}
              className={cn(
                "flex min-h-[40px] flex-col items-center justify-start rounded-lg border p-1 text-xs transition-colors sm:aspect-square",
                day === d ? "border-[#ffffff] bg-[#1f1f1f]" : "border-[#1f1f1f] hover:bg-[#181818]",
                d === today && "ring-1 ring-[#ff4d17]"
              )}
            >
              <span className={cn("font-bold", its.length ? "text-[#f4f4f0]" : "text-[#5c5c58]")}>{Number(d.slice(8))}</span>
              <span className="mt-auto flex flex-wrap justify-center gap-0.5">
                {kinds.slice(0, 4).map((k) => (
                  <span key={k} className="h-1.5 w-1.5 rounded-full" style={{ background: CAL_COLOR[k] }} />
                ))}
              </span>
            </button>
          );
        })}
      </div>
      {day && (
        <div className="mt-3 rounded-xl bg-[#0b0b0b] p-3">
          <p className="text-sm font-bold">{shortDate(day)}</p>
          {dayItems.length === 0 ? (
            <p className="mt-1 text-xs text-[#8a8a85]">Nada neste dia.</p>
          ) : (
            <ul className="mt-2 space-y-1.5">
              {dayItems.map((it, i) => (
                <li key={i}>
                  <button type="button" onClick={() => setTab(it.tab)} className="flex w-full flex-wrap items-center gap-x-2 text-left text-sm hover:underline">
                    <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: CAL_COLOR[it.kind] }} />
                    <span className="min-w-0 flex-1 break-words">{it.label}</span>
                    <span className="text-xs text-[#8a8a85]">{CAL_LABEL[it.kind]}</span>
                    <span className="tabular-nums">{fmt(it.amount)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}

/* ======================= alertas ======================= */
function Alertas({ store }: { store: CofrinhoStore }) {
  const { ledger, flows, readAlerts, setReadAlerts, config, setConfig, setTab } = store;
  const all = useMemo(() => buildAlerts(ledger, flows), [ledger, flows]);
  const [showRead, setShowRead] = useState(false);
  const [cfg, setCfg] = useState(false);
  const unread = all.filter((a) => !readAlerts.includes(a.id));
  const list = showRead ? all : unread;
  const lead = config.alertas;
  const setLead = (k: keyof typeof lead, v: number) => setConfig({ ...config, alertas: { ...lead, [k]: Math.max(0, Math.min(60, v || 0)) } });
  return (
    <section className={panel} aria-label="Alertas">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className={cn(h2, "flex items-center gap-2")}>
            <Bell className="h-5 w-5 text-[#ffd84d]" /> Alertas
            {unread.length > 0 && <Badge tone="vermelho">{unread.length}</Badge>}
          </h2>
          <p className={sub}>Vencimentos, atrasos, cobranças, metas e projeção</p>
        </div>
        <div className="flex gap-1.5">
          {unread.length > 0 && <Btn onClick={() => setReadAlerts((l) => [...new Set([...l, ...unread.map((a) => a.id)])].slice(-400))}>Marcar todos como lidos</Btn>}
          <IconBtn label="Configurar antecedência dos alertas" aria-expanded={cfg} onClick={() => setCfg((c) => !c)}>
            <Settings2 />
          </IconBtn>
        </div>
      </div>
      {cfg && (
        <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-[#0b0b0b] p-3 sm:grid-cols-5">
          {(
            [
              ["contas", "Contas"],
              ["faturas", "Faturas"],
              ["assinaturas", "Assinaturas"],
              ["dividas", "Parcelas"],
              ["metas", "Metas"],
            ] as const
          ).map(([k, l]) => (
            <label key={k}>
              <span className={lbl}>{l} (dias)</span>
              <input type="number" min={0} max={60} value={lead[k]} onChange={(e) => setLead(k, Number(e.target.value))} className={inp} />
            </label>
          ))}
        </div>
      )}
      <ul className="mt-3 max-h-80 space-y-1.5 overflow-y-auto">
        {list.length === 0 && <li className="py-3 text-sm text-[#8a8a85]">{all.length ? "Tudo lido por aqui." : "Nenhum alerta. Tudo em dia."}</li>}
        {list.map((a) => {
          const read = readAlerts.includes(a.id);
          return (
            <li key={a.id} className={cn("flex items-start gap-2 rounded-xl border p-2.5 text-sm", a.tone === "critico" ? "border-[#5a2a24] bg-[#1d0f0d]" : "border-[#3d3a1c] bg-[#17150b]", read && "opacity-50")}>
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" style={{ color: a.tone === "critico" ? C.vermelho : C.amarelo }} />
              <button type="button" onClick={() => setTab(a.tab as CofrinhoTab)} className="min-w-0 flex-1 text-left hover:underline">
                {a.text}
              </button>
              {!read && (
                <button type="button" onClick={() => setReadAlerts((l) => [...l, a.id].slice(-400))} className="shrink-0 text-xs font-semibold text-[#8a8a85] hover:text-[#f4f4f0]">
                  Lido
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {all.length > unread.length && (
        <button type="button" onClick={() => setShowRead((s) => !s)} className="mt-2 text-xs font-semibold text-[#8a8a85] hover:text-[#f4f4f0]">
          {showRead ? "Esconder lidos" : `Mostrar ${all.length - unread.length} lido(s)`}
        </button>
      )}
    </section>
  );
}

/* ======================= insights ======================= */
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
  const list = useMemo(() => dataChecks(ledger), [ledger]).filter((c) => !readAlerts.includes(`conf:${c.id}`));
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
