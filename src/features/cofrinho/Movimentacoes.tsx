/** Movimentações: histórico único de entradas e saídas (cada valor aparece uma vez, com a origem). */
import { useMemo, useState, type FormEvent } from "react";
import { ArrowDownRight, ArrowUpRight, Check, Copy, ExternalLink, Pencil, PiggyBank, Plus, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { BILL_TYPES, monthKey, monthName, shortDate, todayIso, type BillType, type Expense, type Freq, type Income } from "./data";
import { EXPENSE_CATS, fmt, INCOME_CATS, sum, type Flow } from "./engine";
import type { CofrinhoStore } from "./store";
import { METHODS } from "./Contas";
import { Badge, Btn, Chips, Empty, IconBtn, inp, lbl, moneyStr, panel, parseMoney, h2, sub, useConfirm, useToast } from "./kit";

type Row = Flow & { previsto?: boolean; editable?: "receita" | "despesa"; raw?: Income | Expense };
const KIND_LABEL: Record<Flow["kind"], string> = { receita: "Receita", conta: "Conta paga", despesa: "Despesa", antecipacao: "Antecipação", fatura: "Fatura paga", meta: "Meta" };
const CAT_TO_BILL: Record<string, BillType> = { Moradia: "moradia", Transporte: "transporte", Saúde: "saude", Educação: "educacao", Impostos: "impostos", Dívidas: "divida" };

export function Movimentacoes({ store }: { store: CofrinhoStore }) {
  const { flows, expected, month, ownIncomes, expenses, setIncomes, setExpenses, setTab, confirmIncome } = store;
  const [period, setPeriod] = useState<"mes" | "custom" | "tudo">("mes");
  const [from, setFrom] = useState(`${month}-01`);
  const [to, setTo] = useState(todayIso());
  const [type, setType] = useState<"todos" | "entradas" | "saidas" | "metas">("todos");
  const [status, setStatus] = useState<"todos" | "realizado" | "previsto">("todos");
  const [cat, setCat] = useState("todas");
  const [min, setMin] = useState("");
  const [max, setMax] = useState("");
  const [q, setQ] = useState("");
  const [form, setForm] = useState<{ kind: "receita" | "despesa"; item?: Income | Expense; dup?: boolean } | null>(null);
  const { confirm, node } = useConfirm();
  const { toast, node: toastNode } = useToast();

  const rows = useMemo<Row[]>(() => {
    const ownI = new Set(ownIncomes.map((i) => i.id));
    const ownE = new Set(expenses.map((e) => e.id));
    const real: Row[] = flows.map((f) => {
      const id = f.ref.id ?? 0;
      if (f.kind === "receita" && ownI.has(id)) return { ...f, editable: "receita", raw: ownIncomes.find((i) => i.id === id) };
      if (f.kind === "despesa" && ownE.has(id)) return { ...f, editable: "despesa", raw: expenses.find((e) => e.id === id) };
      return f;
    });
    const prev: Row[] = expected.map((i) => ({ key: `p${i.id}`, date: i.date, amount: i.amount, kind: "receita", label: i.description, category: i.category ?? "Outras receitas", ref: { tab: "movimentacoes" }, previsto: true, raw: i }));
    return [...real, ...prev];
  }, [flows, expected, ownIncomes, expenses]);

  const minV = parseMoney(min, true);
  const maxV = parseMoney(max, true);
  const filtered = rows
    .filter((r) => (period === "mes" ? monthKey(r.date) === month : period === "custom" ? r.date >= from && r.date <= to : true))
    .filter((r) => (type === "entradas" ? r.amount > 0 && r.kind !== "meta" : type === "saidas" ? r.amount < 0 && r.kind !== "meta" : type === "metas" ? r.kind === "meta" : true))
    .filter((r) => (status === "previsto" ? r.previsto : status === "realizado" ? !r.previsto : true))
    .filter((r) => cat === "todas" || r.category === cat)
    .filter((r) => (minV === null || Math.abs(r.amount) >= minV) && (maxV === null || Math.abs(r.amount) <= maxV))
    .filter((r) => !q || r.label.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  const entradas = sum(filtered.filter((r) => r.amount > 0 && !r.previsto && r.kind !== "meta"), (r) => r.amount);
  const saidas = -sum(filtered.filter((r) => r.amount < 0 && r.kind !== "meta"), (r) => r.amount);
  const cats = [...new Set(rows.map((r) => r.category))].sort();

  const remove = (r: Row) =>
    confirm(`Excluir "${r.label}" (${fmt(Math.abs(r.amount))})? O saldo e os gráficos serão recalculados.`, () => {
      if (r.editable === "receita") setIncomes((l) => l.filter((x) => x.id !== r.ref.id));
      else setExpenses((l) => l.filter((x) => x.id !== r.ref.id));
      toast("Movimentação excluída.");
    });

  return (
    <div className="space-y-4">
      <section className={panel} aria-label="Movimentações">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className={h2}>Movimentações</h2>
            <p className={sub}>
              Entradas {fmt(entradas)} · saídas {fmt(saidas)} · resultado <b className={entradas - saidas < 0 ? "text-[#ff4fa3]" : "text-[#f4f4f0]"}>{fmt(entradas - saidas)}</b>
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Btn kind="ok" onClick={() => setForm({ kind: "receita" })}>
              <ArrowUpRight /> Nova receita
            </Btn>
            <Btn kind="primary" onClick={() => setForm({ kind: "despesa" })}>
              <ArrowDownRight /> Nova despesa
            </Btn>
          </div>
        </div>

        {form && <MoveForm store={store} kind={form.kind} item={form.item} dup={form.dup} onDone={(m) => (setForm(null), m && toast(m))} />}

        <div className="mt-4 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Chips
              label="Tipo"
              value={type}
              onChange={setType}
              options={[
                { value: "todos", label: "Tudo" },
                { value: "entradas", label: "Entradas" },
                { value: "saidas", label: "Saídas" },
                { value: "metas", label: "Metas" },
              ]}
            />
            <Chips
              label="Situação"
              value={status}
              onChange={setStatus}
              options={[
                { value: "todos", label: "Todas" },
                { value: "realizado", label: "Realizadas" },
                { value: "previsto", label: "Previstas" },
              ]}
            />
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.4fr)_170px_170px_110px_110px]">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Pesquisar no histórico" aria-label="Pesquisar movimentações" className={inp} />
            <select value={period} onChange={(e) => setPeriod(e.target.value as typeof period)} aria-label="Período" className={inp}>
              <option value="mes">{monthName(month)}</option>
              <option value="custom">Período personalizado</option>
              <option value="tudo">Todo o histórico</option>
            </select>
            <select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Categoria" className={inp}>
              <option value="todas">Todas as categorias</option>
              {cats.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <input value={min} onChange={(e) => setMin(e.target.value)} placeholder="Valor mín." aria-label="Valor mínimo" inputMode="decimal" className={inp} />
            <input value={max} onChange={(e) => setMax(e.target.value)} placeholder="Valor máx." aria-label="Valor máximo" inputMode="decimal" className={inp} />
          </div>
          {period === "custom" && (
            <div className="flex flex-wrap gap-2">
              <label className="w-44">
                <span className={lbl}>De</span>
                <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className={inp} />
              </label>
              <label className="w-44">
                <span className={lbl}>Até</span>
                <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className={inp} />
              </label>
            </div>
          )}
        </div>

        <ul className="mt-4 space-y-1.5" data-testid="lista-movimentacoes">
          {filtered.length === 0 && <Empty>Nenhuma movimentação neste filtro.</Empty>}
          {filtered.map((r) => (
            <li key={r.key} className={cn("flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border px-3 py-2", r.previsto ? "border-dashed border-[#2c4a6e]" : "border-[#1f1f1f] bg-[#151515]")}>
              <span className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-full", r.kind === "meta" ? "bg-[#1d1d2e] text-[#9b8cff]" : r.amount > 0 ? "bg-[#0f2418] text-[#4be38d]" : "bg-[#2a1411] text-[#ff4fa3]")}>
                {r.kind === "meta" ? <PiggyBank className="h-4 w-4" /> : r.amount > 0 ? <ArrowUpRight className="h-4 w-4" /> : <ArrowDownRight className="h-4 w-4" />}
              </span>
              <div className="min-w-0 flex-1">
                <p className="break-words text-sm font-semibold">{r.label}</p>
                <p className="text-xs text-[#8a8a85]">
                  {shortDate(r.date)} · {r.category} · {r.previsto ? "prevista" : KIND_LABEL[r.kind]}
                  {r.raw && "method" in r.raw && r.raw.method ? ` · ${r.raw.method}` : ""}
                  {r.raw && "source" in r.raw && r.raw.source === "shark" ? " · vem do Shark" : ""}
                </p>
                {r.raw && "notes" in r.raw && r.raw.notes && <p className="text-xs text-[#5c5c58]">{r.raw.notes}</p>}
              </div>
              <span className={cn("font-extrabold tabular-nums", r.previsto ? "text-[#9b8cff]" : r.kind === "meta" ? "text-[#9b8cff]" : r.amount > 0 ? "text-[#4be38d]" : "text-[#f4f4f0]")}>
                {r.amount > 0 ? "+" : "−"} {fmt(Math.abs(r.amount))}
              </span>
              <div className="flex gap-1">
                {r.previsto ? (
                  <Btn kind="ok" onClick={() => (confirmIncome(r.raw as Income, r.date > todayIso() ? r.date : todayIso()), toast("Recebimento confirmado."))}>
                    <Check /> Recebi
                  </Btn>
                ) : r.editable ? (
                  <>
                    <IconBtn label={`Editar ${r.label}`} onClick={() => setForm({ kind: r.editable!, item: r.raw })}>
                      <Pencil />
                    </IconBtn>
                    <IconBtn label={`Duplicar ${r.label}`} onClick={() => setForm({ kind: r.editable!, item: r.raw, dup: true })}>
                      <Copy />
                    </IconBtn>
                    <IconBtn label={`Excluir ${r.label}`} onClick={() => remove(r)}>
                      <Trash2 />
                    </IconBtn>
                  </>
                ) : (
                  <IconBtn label={`Abrir origem de ${r.label}`} onClick={() => setTab(r.ref.tab)}>
                    <ExternalLink />
                  </IconBtn>
                )}
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-[#5c5c58]">
          Contas pagas, faturas, antecipações e metas aparecem aqui só para consulta: são editadas na aba de origem, então nenhum valor é contado duas vezes. <Badge tone="cinza">Shark</Badge> receitas do Shark são editadas no Shark.
        </p>
      </section>
      {node}
      {toastNode}
    </div>
  );
}

/* ======================= formulário ======================= */
function MoveForm({ store, kind, item, dup, onDone }: { store: CofrinhoStore; kind: "receita" | "despesa"; item?: Income | Expense; dup?: boolean; onDone: (m?: string) => void }) {
  const { setIncomes, setExpenses, saveSeries, saveBill } = store;
  const editing = item && !dup;
  const it = item as (Income & Expense) | undefined;
  const [desc, setDesc] = useState(it?.description ?? "");
  const [amount, setAmount] = useState(it ? moneyStr(it.amount) : "");
  const [date, setDate] = useState(dup ? todayIso() : (it?.date ?? todayIso()));
  const [category, setCategory] = useState(it?.category ?? (kind === "receita" ? "Salário" : "Alimentação"));
  const [method, setMethod] = useState(it?.method ?? "");
  const [notes, setNotes] = useState(it?.notes ?? "");
  const [rec, setRec] = useState<"unica" | Freq>("unica");
  const [reps, setReps] = useState("12");
  const [forever, setForever] = useState(true);
  const [err, setErr] = useState("");
  const today = todayIso();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const v = parseMoney(amount);
    if (!desc.trim()) return setErr("Informe a descrição.");
    if (v === null) return setErr("Informe um valor maior que zero.");
    if (!date) return setErr("Informe a data.");
    const base = { description: desc.trim(), amount: v, date, category, method: method || undefined, notes: notes.trim() || undefined };
    if (rec !== "unica" && !editing) {
      const n = Math.round(Number(reps));
      if (!forever && !(n >= 2 && n <= 600)) return setErr("Informe de 2 a 600 repetições.");
      saveSeries({
        id: Date.now(),
        kind,
        name: base.description,
        type: CAT_TO_BILL[category] ?? "outros",
        category,
        amount: v,
        start: date,
        freq: rec,
        count: forever ? null : n,
        method: base.method,
        notes: base.notes,
        createdAt: today,
      });
      return onDone(kind === "receita" ? "Receita recorrente criada: as próximas aparecem como previstas." : "Despesa recorrente criada: as ocorrências aparecem em Contas para pagar.");
    }
    if (kind === "receita") {
      if (editing) setIncomes((l) => l.map((x) => (x.id === item!.id ? { ...x, ...base } : x)));
      else setIncomes((l) => [...l, { id: Date.now(), ...base }]);
      return onDone(editing ? "Receita atualizada." : "Receita registrada.");
    }
    if (!editing && date > today) {
      /* despesa futura vira conta a pagar (evita registrar saída que ainda não aconteceu) */
      saveBill({ id: Date.now(), name: base.description, type: CAT_TO_BILL[category] ?? "outros", amount: v, due: date, method: base.method, notes: base.notes });
      return onDone("Data futura: cadastrada como conta a pagar em Contas.");
    }
    if (editing) setExpenses((l) => l.map((x) => (x.id === item!.id ? { ...x, ...base } : x)));
    else setExpenses((l) => [...l, { id: Date.now(), ...base }]);
    onDone(editing ? "Despesa atualizada." : "Despesa registrada.");
  };

  return (
    <form onSubmit={submit} className="mt-4 rounded-2xl border border-dashed border-[#3a3a3a] bg-[#0b0b0b] p-4" aria-label={kind === "receita" ? "Nova receita" : "Nova despesa"}>
      <p className="mb-3 text-sm font-bold">{editing ? "Editar" : dup ? "Duplicar" : "Nova"} {kind === "receita" ? "receita" : "despesa"}</p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="sm:col-span-2">
          <span className={lbl}>Descrição</span>
          <input value={desc} onChange={(e) => setDesc(e.target.value)} className={inp} autoFocus />
        </label>
        <label>
          <span className={lbl}>Valor</span>
          <input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" placeholder="0,00" className={inp} />
        </label>
        <label>
          <span className={lbl}>Data</span>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inp} />
        </label>
        <label>
          <span className={lbl}>Categoria</span>
          <select value={category} onChange={(e) => setCategory(e.target.value)} className={inp}>
            {(kind === "receita" ? INCOME_CATS : EXPENSE_CATS.filter((c) => c !== "Cartão" && c !== "Assinaturas")).map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label>
          <span className={lbl}>{kind === "receita" ? "Conta de entrada" : "Meio de pagamento"}</span>
          <select value={method} onChange={(e) => setMethod(e.target.value)} className={inp}>
            <option value="">—</option>
            {METHODS.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </label>
        {!editing && (
          <label>
            <span className={lbl}>Recorrência</span>
            <select value={rec} onChange={(e) => setRec(e.target.value as typeof rec)} className={inp}>
              <option value="unica">Única</option>
              <option value="mensal">Mensal</option>
              <option value="semanal">Semanal</option>
              <option value="anual">Anual</option>
            </select>
          </label>
        )}
        {!editing && rec !== "unica" && (
          <div>
            <span className={lbl}>Repetições</span>
            <div className="flex items-center gap-2">
              <input value={reps} onChange={(e) => setReps(e.target.value)} disabled={forever} inputMode="numeric" className={inp} aria-label="Repetições" />
              <label className="flex shrink-0 items-center gap-1 text-xs text-[#bdbdb8]">
                <input type="checkbox" checked={forever} onChange={(e) => setForever(e.target.checked)} className="accent-[#ffd84d]" /> sem fim
              </label>
            </div>
          </div>
        )}
        <label className="sm:col-span-2 lg:col-span-4">
          <span className={lbl}>Observações</span>
          <input value={notes} onChange={(e) => setNotes(e.target.value)} className={inp} />
        </label>
      </div>
      {kind === "despesa" && !editing && (
        <p className="mt-2 text-xs text-[#8a8a85]">
          Despesa já paga (mercado, combustível…) entra direto aqui. Com data futura ou recorrente, ela vira conta a pagar em Contas ({BILL_TYPES[CAT_TO_BILL[category] ?? "outros"]}).
        </p>
      )}
      {err && (
        <p role="alert" className="mt-2 text-sm text-[#ff4fa3]">
          {err}
        </p>
      )}
      <div className="mt-3 flex justify-end gap-2">
        <Btn onClick={() => onDone()}>Cancelar</Btn>
        <Btn kind="primary" type="submit">
          <Plus /> Salvar
        </Btn>
      </div>
    </form>
  );
}
