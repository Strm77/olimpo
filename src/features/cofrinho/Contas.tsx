/** Controle de pagamento: contas, ocorrências de recorrência, parcelas, faturas e assinaturas no débito. */
import { useMemo, useState, type FormEvent } from "react";
import { Check, ExternalLink, History, Pencil, Plus, Repeat, RotateCcw, SkipForward, Trash2, Undo2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { BILL_TYPES, billStatus, monthKey, monthName, shortDate, todayIso, type Bill, type BillType, type Freq, type Series } from "./data";
import { addDays, billCat, fmt, occDate, occurrences, sum } from "./engine";

const nextChargeLabel = (d: string) => shortDate(d);
import type { CofrinhoStore } from "./store";
import { Badge, Btn, Chips, Empty, IconBtn, inp, lbl, moneyStr, panel, parseMoney, h2, sub, useConfirm, useToast, type Tone } from "./kit";

export const METHODS = ["PIX", "Boleto", "Débito automático", "Cartão de crédito", "Transferência", "Dinheiro"];
type Quick = "todas" | "apagar" | "pagas" | "atrasadas" | "vencendo" | "7dias";
const STATUS: Record<ReturnType<typeof billStatus>, { label: string; tone: Tone }> = {
  paga: { label: "Paga", tone: "verde" },
  aberta: { label: "A pagar", tone: "cinza" },
  vencendo: { label: "Vencendo", tone: "amarelo" },
  atrasada: { label: "Atrasada", tone: "vermelho" },
};
const origin = (b: Bill) =>
  b.debtId ? "Parcela de dívida" : b.cardId ? "Fatura do cartão" : b.invoiceId ? "Fatura importada (PDF)" : b.subId ? "Assinatura no débito" : b.seriesId ? "Recorrência" : "Conta avulsa";

export function Contas({ store }: { store: CofrinhoStore }) {
  const { bills, month, payBill, unpayBill, deleteBill, restoreBill, setTab, series } = store;
  const today = todayIso();
  const [quick, setQuick] = useState<Quick>("todas");
  const [scope, setScope] = useState<"mes" | "todos">("mes");
  const [cat, setCat] = useState("todas");
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<Bill | "new" | null>(null);
  const [paying, setPaying] = useState<number | null>(null);
  const [payDate, setPayDate] = useState(today);
  const [histOpen, setHistOpen] = useState<number | null>(null);
  const [showCanceled, setShowCanceled] = useState(false);
  const { confirm, node: confirmNode } = useConfirm();
  const { toast, node: toastNode } = useToast();

  const week = addDays(today, 7);
  const inScope = (b: Bill) => quick === "atrasadas" || quick === "7dias" || scope === "todos" || monthKey(b.due) === month;
  const matchQuick = (b: Bill) => {
    const st = billStatus(b);
    if (quick === "apagar") return !b.paidAt;
    if (quick === "pagas") return !!b.paidAt;
    if (quick === "atrasadas") return st === "atrasada";
    if (quick === "vencendo") return st === "vencendo";
    if (quick === "7dias") return !b.paidAt && b.due >= today && b.due <= week;
    return true;
  };
  const base = bills.filter((b) => !b.subId && (showCanceled ? true : !b.canceledAt) && (scope === "todos" ? b.due <= addDays(today, 400) : true));
  const filtered = base
    .filter((b) => inScope(b) && matchQuick(b) && (cat === "todas" || billCat(b) === cat) && (!q || b.name.toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => (a.due === b.due ? a.name.localeCompare(b.name) : a.due < b.due ? -1 : 1));
  const count = (k: Quick) => base.filter((b) => !b.canceledAt && (k === "atrasadas" || k === "7dias" || scope === "todos" || monthKey(b.due) === month)).filter((b) => {
    const st = billStatus(b);
    return k === "todas" ? true : k === "apagar" ? !b.paidAt : k === "pagas" ? !!b.paidAt : k === "atrasadas" ? st === "atrasada" : k === "vencendo" ? st === "vencendo" : !b.paidAt && b.due >= today && b.due <= week;
  }).length;
  const cats = [...new Set(bills.map(billCat))].sort();
  const totalOpen = sum(filtered.filter((b) => !b.paidAt && !b.canceledAt), (b) => b.amount);
  const totalPaid = sum(filtered.filter((b) => b.paidAt && !b.canceledAt), (b) => b.amount);

  const doPay = (b: Bill) => {
    if (payDate > today) return toast("A data do pagamento não pode ser no futuro.");
    if (payBill(b, payDate)) toast(`${b.name} marcada como paga.`);
    else toast("Esta conta já estava paga.");
    setPaying(null);
  };

  const actions = (b: Bill) => (
    <div className="flex flex-wrap justify-end gap-1.5">
      {b.canceledAt ? (
        <Btn onClick={() => restoreBill(b)}>
          <RotateCcw /> Restaurar
        </Btn>
      ) : b.paidAt ? (
        <Btn onClick={() => confirm(`Desfazer o pagamento de "${b.name}" (${fmt(b.amount)})? O saldo e os gráficos voltam a considerar a conta em aberto.`, () => (unpayBill(b), toast("Pagamento desfeito.")))}>
          <Undo2 /> Desfazer
        </Btn>
      ) : (
        <Btn kind="ok" onClick={() => (setPaying(paying === b.id ? null : b.id), setPayDate(today))} aria-expanded={paying === b.id}>
          <Check /> Pagar
        </Btn>
      )}
      {b.debtId ? (
        <IconBtn label={`Abrir dívida de ${b.name}`} onClick={() => setTab("dividas")}>
          <ExternalLink />
        </IconBtn>
      ) : b.cardId ? (
        <IconBtn label={`Abrir cartão de ${b.name}`} onClick={() => setTab("faturas")}>
          <ExternalLink />
        </IconBtn>
      ) : (
        !b.canceledAt && (
          <>
            {!b.subId && (
              <IconBtn label={`Editar ${b.name}`} onClick={() => setEditing(b)}>
                <Pencil />
              </IconBtn>
            )}
            <IconBtn
              label={b.seriesId || b.subId ? `Pular ocorrência de ${b.name}` : `Excluir ${b.name}`}
              onClick={() =>
                confirm(
                  b.seriesId || b.subId
                    ? `Pular "${b.name}" de ${shortDate(b.due)}? A ocorrência fica no histórico como cancelada e pode ser restaurada.`
                    : b.invoiceId
                      ? `Excluir a fatura importada "${b.name}"? Os itens da fatura também saem.`
                      : `Excluir "${b.name}"? Esta conta sai do controle de pagamento.`,
                  () => (deleteBill(b), toast("Feito."))
                )
              }
            >
              {b.seriesId || b.subId ? <SkipForward /> : <Trash2 />}
            </IconBtn>
          </>
        )
      )}
      {(b.history?.length ?? 0) > 0 && (
        <IconBtn label={`Histórico de ${b.name}`} aria-expanded={histOpen === b.id} onClick={() => setHistOpen(histOpen === b.id ? null : b.id)}>
          <History />
        </IconBtn>
      )}
    </div>
  );

  return (
    /* só esta visão é clara (tons de papel, como planilha/Notion), com os destaques roxo e rosa do Olimpo */
    <div className="contas-claro space-y-4" data-testid="contas-claro">
      <section className={panel} aria-label="Controle de pagamento">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className={h2}>Controle de pagamento</h2>
            <p className={sub}>
              {scope === "mes" && quick !== "atrasadas" && quick !== "7dias" ? monthName(month) : "Todos os meses"} · {fmt(totalOpen)} em aberto · {fmt(totalPaid)} pago
            </p>
          </div>
          <Btn kind="primary" onClick={() => setEditing("new")}>
            <Plus /> Nova conta
          </Btn>
        </div>

        {editing && <BillForm store={store} bill={editing === "new" ? undefined : editing} onDone={(m) => (setEditing(null), m && toast(m))} />}

        <div className="mt-4 space-y-2">
          <Chips
            label="Filtro rápido"
            value={quick}
            onChange={setQuick}
            options={[
              { value: "todas", label: "Todas", count: count("todas") },
              { value: "apagar", label: "A pagar", count: count("apagar") },
              { value: "pagas", label: "Pagas", count: count("pagas") },
              { value: "atrasadas", label: "Atrasadas", count: count("atrasadas") },
              { value: "vencendo", label: "Vencendo", count: count("vencendo") },
              { value: "7dias", label: "Próximos 7 dias", count: count("7dias") },
            ]}
          />
          <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_180px_180px]">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar conta" aria-label="Buscar conta" className={inp} />
            <select value={scope} onChange={(e) => setScope(e.target.value as "mes" | "todos")} aria-label="Mês" className={inp}>
              <option value="mes">{monthName(month)}</option>
              <option value="todos">Todos os meses</option>
            </select>
            <select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Categoria" className={inp}>
              <option value="todas">Todas as categorias</option>
              {cats.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-4 hidden lg:grid-cols-[minmax(0,2.2fr)_minmax(0,1fr)_100px_120px_110px_100px_minmax(190px,auto)] gap-3 border-b border-[#262626] px-3 pb-2 text-[11px] font-bold uppercase tracking-[0.08em] text-[#5c5c58] lg:grid">
          <span>Conta</span>
          <span>Categoria</span>
          <span>Vencimento</span>
          <span className="text-right">Valor</span>
          <span>Status</span>
          <span>Pago em</span>
          <span className="text-right">Ações</span>
        </div>
        <ul className="mt-2 space-y-2 lg:space-y-1" data-testid="lista-contas">
          {filtered.length === 0 && <Empty>Nenhuma conta neste filtro.</Empty>}
          {filtered.map((b) => {
            const st = STATUS[billStatus(b)];
            return (
              <li key={`${b.id}`} className={cn("rounded-2xl border p-3 lg:rounded-xl lg:px-3 lg:py-2", b.canceledAt ? "border-[#1f1f1f] opacity-50" : billStatus(b) === "atrasada" ? "border-[#5a2a24] bg-[#170c0a]" : "border-[#1f1f1f] bg-[#151515]")}>
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 lg:grid-cols-[minmax(0,2.2fr)_minmax(0,1fr)_100px_120px_110px_100px_minmax(190px,auto)]">
                  <div className="min-w-0">
                    <p className="break-words font-semibold leading-snug">{b.name}</p>
                    <p className="text-xs text-[#8a8a85]">
                      {origin(b)}
                      {b.method ? ` · ${b.method}` : ""}
                      {b.canceledAt ? " · cancelada" : ""}
                    </p>
                  </div>
                  <p className="text-right font-extrabold tabular-nums lg:hidden">{fmt(b.amount)}</p>
                  <p className="hidden text-sm text-[#bdbdb8] lg:block">{billCat(b)}</p>
                  <p className="hidden text-sm tabular-nums lg:block">{shortDate(b.due)}</p>
                  <p className="hidden text-right font-bold tabular-nums lg:block">{fmt(b.amount)}</p>
                  <div className="hidden lg:block">
                    <Badge tone={st.tone}>{st.label}</Badge>
                  </div>
                  <p className="hidden text-sm tabular-nums text-[#8a8a85] lg:block">{b.paidAt ? shortDate(b.paidAt) : "—"}</p>
                  {/* celular: linha de detalhes */}
                  <div className="col-span-2 flex flex-wrap items-center gap-2 text-xs text-[#bdbdb8] lg:hidden">
                    <Badge tone={st.tone}>{st.label}</Badge>
                    <span>vence {shortDate(b.due)}</span>
                    <span>· {billCat(b)}</span>
                    {b.paidAt && <span>· pago em {shortDate(b.paidAt)}</span>}
                  </div>
                  <div className="col-span-2 lg:col-span-1">{actions(b)}</div>
                </div>
                {paying === b.id && (
                  <div className="mt-3 flex flex-wrap items-end gap-2 rounded-xl bg-[#0b0b0b] p-3">
                    <label className="w-44">
                      <span className={lbl}>Data do pagamento</span>
                      <input type="date" value={payDate} max={today} onChange={(e) => setPayDate(e.target.value)} className={inp} />
                    </label>
                    <p className="min-w-0 flex-1 text-xs text-[#8a8a85]">
                      {b.cardId ? "Paga o restante da fatura. As compras já lançadas não contam de novo." : `Registra a saída de ${fmt(b.amount)} nesta data.`}
                    </p>
                    <Btn onClick={() => setPaying(null)}>Cancelar</Btn>
                    <Btn kind="ok" onClick={() => doPay(b)}>
                      <Check /> Confirmar pagamento
                    </Btn>
                  </div>
                )}
                {histOpen === b.id && (
                  <ul className="mt-2 space-y-0.5 rounded-xl bg-[#0b0b0b] p-3 text-xs text-[#bdbdb8]">
                    {(b.history ?? []).map((h, i) => (
                      <li key={i}>
                        {new Date(h.at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })} — {h.what}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
        <label className="mt-3 flex items-center gap-2 text-xs text-[#8a8a85]">
          <input type="checkbox" checked={showCanceled} onChange={(e) => setShowCanceled(e.target.checked)} className="accent-[#ff4fa3]" /> Mostrar ocorrências canceladas
        </label>
      </section>

      <Recorrencias store={store} series={series} onToast={toast} confirm={confirm} />
      {confirmNode}
      {toastNode}
    </div>
  );
}

/* ======================= formulário de conta ======================= */
type Rec = "unica" | Freq | "parcelada";
function BillForm({ store, bill, onDone }: { store: CofrinhoStore; bill?: Bill; onDone: (msg?: string) => void }) {
  const { saveBill, saveSeries, month } = store;
  const [name, setName] = useState(bill?.name ?? "");
  const [type, setType] = useState<BillType>(bill?.type ?? "outros");
  const [amount, setAmount] = useState(bill ? moneyStr(bill.amount) : "");
  const [due, setDue] = useState(bill?.due ?? (monthKey(todayIso()) === month ? todayIso() : `${month}-10`));
  const [rec, setRec] = useState<Rec>("unica");
  const [reps, setReps] = useState("12");
  const [forever, setForever] = useState(false);
  const [method, setMethod] = useState(bill?.method ?? "");
  const [notes, setNotes] = useState(bill?.notes ?? "");
  const [err, setErr] = useState("");

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const v = parseMoney(amount, true);
    if (!name.trim()) return setErr("Dê um nome para a conta.");
    if (v === null) return setErr("Informe um valor válido (ex.: 189,90).");
    if (!due) return setErr("Informe o vencimento.");
    if (bill) {
      saveBill({ ...bill, name: name.trim(), type, amount: v, due, method: method || undefined, notes: notes.trim() || undefined }, "Editada");
      return onDone("Conta atualizada.");
    }
    if (rec === "unica") {
      saveBill({ id: Date.now(), name: name.trim(), type, amount: v, due, method: method || undefined, notes: notes.trim() || undefined });
      return onDone("Conta cadastrada.");
    }
    const n = Math.round(Number(reps));
    if ((rec === "parcelada" || !forever) && (!Number.isFinite(n) || n < 2 || n > 600)) return setErr("Informe de 2 a 600 repetições.");
    const s: Series = {
      id: Date.now(),
      kind: "despesa",
      name: name.trim(),
      type,
      amount: v,
      start: due,
      freq: rec === "parcelada" ? "mensal" : rec,
      count: rec !== "parcelada" && forever ? null : n,
      parcelada: rec === "parcelada",
      method: method || undefined,
      notes: notes.trim() || undefined,
      createdAt: todayIso(),
    };
    saveSeries(s);
    onDone(rec === "parcelada" ? `${n} parcelas criadas.` : "Recorrência criada. As ocorrências aparecem sozinhas, sem cópias.");
  };

  return (
    <form onSubmit={submit} className="mt-4 rounded-2xl border border-dashed border-[#3a3a3a] bg-[#0b0b0b] p-4" aria-label={bill ? "Editar conta" : "Nova conta"}>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="sm:col-span-2">
          <span className={lbl}>Nome da conta</span>
          <input value={name} onChange={(e) => setName(e.target.value)} className={inp} placeholder="Ex.: Aluguel" autoFocus />
        </label>
        <label>
          <span className={lbl}>Categoria</span>
          <select value={type} onChange={(e) => setType(e.target.value as BillType)} className={inp}>
            {(Object.keys(BILL_TYPES) as BillType[]).filter((t) => t !== "divida" && t !== "cartao").map((t) => (
              <option key={t} value={t}>
                {BILL_TYPES[t]}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className={lbl}>Valor</span>
          <input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" placeholder="0,00" className={inp} />
        </label>
        <label>
          <span className={lbl}>{bill ? "Vencimento" : "Vencimento (1ª)"}</span>
          <input type="date" value={due} onChange={(e) => setDue(e.target.value)} className={inp} />
        </label>
        {!bill && (
          <label>
            <span className={lbl}>Recorrência</span>
            <select value={rec} onChange={(e) => setRec(e.target.value as Rec)} className={inp}>
              <option value="unica">Única</option>
              <option value="mensal">Mensal</option>
              <option value="semanal">Semanal</option>
              <option value="anual">Anual</option>
              <option value="parcelada">Parcelada</option>
            </select>
          </label>
        )}
        {!bill && rec !== "unica" && (
          <div>
            <span className={lbl}>{rec === "parcelada" ? "Nº de parcelas" : "Repetições"}</span>
            <div className="flex items-center gap-2">
              <input value={reps} onChange={(e) => setReps(e.target.value)} inputMode="numeric" disabled={rec !== "parcelada" && forever} className={inp} aria-label="Repetições" />
              {rec !== "parcelada" && (
                <label className="flex shrink-0 items-center gap-1 text-xs text-[#bdbdb8]">
                  <input type="checkbox" checked={forever} onChange={(e) => setForever(e.target.checked)} className="accent-[#ff4fa3]" /> sem fim
                </label>
              )}
            </div>
          </div>
        )}
        <label>
          <span className={lbl}>Forma de pagamento</span>
          <select value={method} onChange={(e) => setMethod(e.target.value)} className={inp}>
            <option value="">—</option>
            {METHODS.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </label>
        <label className="sm:col-span-2 lg:col-span-4">
          <span className={lbl}>Observações</span>
          <input value={notes} onChange={(e) => setNotes(e.target.value)} className={inp} />
        </label>
      </div>
      {!bill && rec !== "unica" && (
        <p className="mt-2 text-xs text-[#8a8a85]">
          {rec === "parcelada"
            ? "Cada parcela aparece no mês certo, com o nome “(1/n)”."
            : forever
              ? "Ocorrências aparecem até 12 meses à frente, sempre a partir da regra (não são cópias)."
              : `${reps || 0} ocorrências a partir de ${due ? shortDate(due) : "—"}.`}
        </p>
      )}
      {err && (
        <p role="alert" className="mt-2 text-sm text-[#ff8b7d]">
          {err}
        </p>
      )}
      <div className="mt-3 flex justify-end gap-2">
        <Btn onClick={() => onDone()}>Cancelar</Btn>
        <Btn kind="primary" type="submit">
          <Check /> Salvar
        </Btn>
      </div>
    </form>
  );
}

/* ======================= recorrências ======================= */
function Recorrencias({ store, series, onToast, confirm }: { store: CofrinhoStore; series: Series[]; onToast: (m: string) => void; confirm: (t: string, run: () => void) => void }) {
  const { endSeries, saveSeries, manualBills, ownIncomes } = store;
  const [edit, setEdit] = useState<number | null>(null);
  const [val, setVal] = useState("");
  const today = todayIso();
  const rows = useMemo(
    () =>
      series.map((s) => {
        const done = (s.kind === "despesa" ? manualBills : ownIncomes).filter((x) => x.seriesId === s.id).length;
        const total = s.count;
        const nxt = occurrences(s, `${Number(today.slice(0, 4)) + 3}-12-31`).find((o) => o.date >= today);
        return { s, done, total, next: nxt?.date ?? null, ended: !!s.endedAt || (total !== null && occDate(s, total) < today) };
      }),
    [series, manualBills, ownIncomes, today]
  );
  if (!series.length) return null;
  return (
    <section className={panel} aria-label="Recorrências">
      <h2 className={cn(h2, "flex items-center gap-2")}>
        <Repeat className="h-5 w-5 text-[#6aa8ff]" /> Recorrências e parcelamentos
      </h2>
      <p className={sub}>As ocorrências são geradas pela regra; só a ocorrência paga ou editada é gravada. Encerrar não apaga o que já aconteceu.</p>
      <ul className="mt-3 space-y-2">
        {rows.map(({ s, done, total, next, ended }) => (
          <li key={s.id} className={cn("flex flex-wrap items-center gap-3 rounded-xl border border-[#1f1f1f] bg-[#151515] p-3", ended && "opacity-60")}>
            <div className="w-full min-w-0 sm:w-auto sm:flex-1">
              <p className="break-words font-semibold">
                {s.name} <span className="text-xs font-normal text-[#8a8a85]">· {s.kind === "receita" ? "receita" : BILL_TYPES[s.type]}</span>
              </p>
              <p className="text-xs text-[#8a8a85]">
                {s.parcelada ? "Parcelada" : s.freq} · {total === null ? "sem fim" : `${total}x`} · {done} registrada(s) · {ended ? "encerrada" : next ? `próxima ${nextChargeLabel(next)}` : "—"}
              </p>
            </div>
            {edit === s.id ? (
              <form
                className="flex items-center gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  const v = parseMoney(val);
                  if (v === null) return;
                  saveSeries({ ...s, amount: v });
                  setEdit(null);
                  onToast("Valor atualizado para as próximas ocorrências.");
                }}
              >
                <input value={val} onChange={(e) => setVal(e.target.value)} aria-label={`Novo valor de ${s.name}`} className={cn(inp, "w-28")} autoFocus />
                <Btn kind="primary" type="submit">
                  Salvar
                </Btn>
              </form>
            ) : (
              <>
                <span className="font-bold tabular-nums">{fmt(s.amount)}</span>
                {!ended && (
                  <>
                    <IconBtn label={`Alterar valor de ${s.name}`} onClick={() => (setEdit(s.id), setVal(moneyStr(s.amount)))}>
                      <Pencil />
                    </IconBtn>
                    <Btn kind="danger" onClick={() => confirm(`Encerrar "${s.name}"? Nada novo será gerado a partir de amanhã; o histórico continua.`, () => (endSeries(s.id), onToast("Recorrência encerrada.")))}>
                      Encerrar
                    </Btn>
                  </>
                )}
              </>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
