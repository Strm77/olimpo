import { useState, type FormEvent } from "react";
import { ArrowDownRight, ArrowUpRight, Check, Pencil, PiggyBank, Plus, Trash2, Undo2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  BILL_TYPES,
  STATUS_STYLE,
  addMonths,
  billStatus,
  brl,
  dayInMonth,
  daysUntil,
  debtBills,
  debtDue,
  debtPaidAmount,
  debtPaidCount,
  debtParcel,
  monthKey,
  monthName,
  money,
  parseBRL,
  shortDate,
  todayIso,
  type Bill,
  type BillType,
  type Debt,
} from "./data";
import type { CofrinhoStore } from "./store";
import { BillIcon, Segmented, field, smallLabel, tableSub, tableTitle, whiteCard } from "./ui";

const endOf = (key: string) => dayInMonth(key, 31);

/* ======================= Painel principal ======================= */
export function Painel({ store }: { store: CofrinhoStore }) {
  const { month, bills, incomes, deposits } = store;
  const end = endOf(month);

  const monthBills = bills.filter((b) => monthKey(b.due) === month);
  const totalBills = monthBills.reduce((a, b) => a + b.amount, 0);
  const pendingBills = monthBills.filter((b) => !b.paidAt);
  const toPay = pendingBills.reduce((a, b) => a + b.amount, 0);
  const overdue = pendingBills.filter((b) => billStatus(b) === "atrasada");
  const paidThisMonth = bills.filter((b) => b.paidAt && monthKey(b.paidAt) === month).reduce((a, b) => a + b.amount, 0);
  const income = incomes.filter((i) => monthKey(i.date) === month).reduce((a, i) => a + i.amount, 0);

  /* saldo acumulado até o fim do mês escolhido */
  const balance =
    incomes.filter((i) => i.date <= end).reduce((a, i) => a + i.amount, 0) -
    bills.filter((b) => b.paidAt && b.paidAt <= end).reduce((a, b) => a + b.amount, 0) -
    deposits.filter((d) => d.date <= end).reduce((a, d) => a + d.amount, 0);

  const saving = income - totalBills;
  const savingPct = income > 0 ? Math.round((saving / income) * 100) : 0;
  const available = balance - toPay;
  const paidPct = totalBills ? Math.round(((totalBills - toPay) / totalBills) * 100) : 0;

  return (
    <div className="space-y-5">
      {/* ---------- resumo ---------- */}
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-[1.25fr_1.15fr_1fr]">
        {/* saldo atual (mantido) */}
        <div className="rounded-[26px] bg-ink p-5 text-white sm:p-6">
          <div className="flex items-start justify-between">
            <p className="text-sm text-white/60">Saldo atual</p>
            <PiggyBank className="h-6 w-6 text-acid" />
          </div>
          <p className={cn("mt-2 whitespace-nowrap text-4xl font-light tracking-tight sm:text-5xl xl:text-[clamp(2rem,3vw,3rem)]", balance < 0 && "text-red-300")}>
            {brl.format(balance)}
          </p>
          <div className="mt-5 grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-white/[0.06] p-3">
              <p className="flex items-center gap-1.5 text-xs text-white/60">
                <ArrowUpRight className="h-3.5 w-3.5 text-acid" /> Receitas do mês
              </p>
              <p className="mt-1 text-lg">{brl.format(income)}</p>
            </div>
            <div className="rounded-2xl bg-white/[0.06] p-3">
              <p className="flex items-center gap-1.5 text-xs text-white/60">
                <ArrowDownRight className="h-3.5 w-3.5 text-red-300" /> Pago no mês
              </p>
              <p className="mt-1 text-lg">{brl.format(paidThisMonth)}</p>
            </div>
          </div>
        </div>

        {/* bloco verde: economia, falta pagar e disponível */}
        <div className="rounded-[26px] bg-acid p-5 text-ink sm:p-6" data-testid="bloco-verde">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm text-ink/60">Economia do mês</p>
              <p className={cn("mt-1 text-4xl font-light tracking-tight", saving < 0 && "text-red-700")}>{brl.format(saving)}</p>
              <p className="text-xs text-ink/60">
                {income > 0 ? `${savingPct}% das receitas depois de todas as contas` : "Cadastre suas receitas para calcular"}
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-ink px-3 py-1 text-sm font-medium text-acid">{savingPct}%</span>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2">
            <div className="rounded-2xl bg-white/55 p-3">
              <p className="text-xs text-ink/60">Falta pagar</p>
              <p className="mt-0.5 text-lg font-medium" data-testid="falta-pagar">
                {brl.format(toPay)}
              </p>
              <p className={cn("text-[11px]", overdue.length ? "font-medium text-red-700" : "text-ink/55")}>
                {pendingBills.length} conta(s){overdue.length ? ` · ${overdue.length} atrasada(s)` : ""}
              </p>
            </div>
            <div className={cn("rounded-2xl p-3", available < 0 ? "bg-red-600 text-white" : "bg-ink text-white")}>
              <p className="text-xs opacity-70">Disponível p/ pagar</p>
              <p className="mt-0.5 text-lg font-medium" data-testid="disponivel">
                {brl.format(available)}
              </p>
              <p className="text-[11px] opacity-70">{available < 0 ? "o saldo não cobre as contas" : "saldo − contas em aberto"}</p>
            </div>
          </div>

          <div className="mt-4">
            <div className="flex justify-between text-xs text-ink/60">
              <span>Contas pagas</span>
              <span>
                {brl.format(totalBills - toPay)} de {brl.format(totalBills)}
              </span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-ink/10">
              <div className="h-full rounded-full bg-ink transition-[width] duration-500" style={{ width: `${paidPct}%` }} />
            </div>
          </div>
        </div>

        <Receitas store={store} />
      </div>

      <ControlePagamento store={store} />

      <Dividas store={store} />

      <Metas store={store} />
    </div>
  );
}

/* ======================= Receitas do mês ======================= */
function Receitas({ store }: { store: CofrinhoStore }) {
  const { month, incomes, setIncomes } = store;
  const [desc, setDesc] = useState("");
  const [value, setValue] = useState("");
  const list = incomes.filter((i) => monthKey(i.date) === month);

  const add = (e: FormEvent) => {
    e.preventDefault();
    const v = parseBRL(value);
    if (!desc.trim() || v === null) return;
    const date = monthKey(todayIso()) === month ? todayIso() : dayInMonth(month, 1);
    setIncomes((l) => [...l, { id: Date.now(), description: desc.trim(), amount: v, date }]);
    setDesc("");
    setValue("");
  };

  return (
    <div className={cn(whiteCard, "flex flex-col md:col-span-2 xl:col-span-1")}>
      <div className="flex items-start justify-between gap-3">
        <h2 className={cn(tableTitle, "min-w-0")}>Receitas de {monthName(month).toLowerCase()}</h2>
        <ArrowUpRight className="mt-1 h-5 w-5 shrink-0 text-neutral-400" />
      </div>
      <ul className="mt-3 flex-1 space-y-1.5">
        {list.length === 0 && <li className="py-3 text-sm text-neutral-500">Nenhuma receita neste mês.</li>}
        {list.map((i) => (
          <li key={i.id} className="group flex items-center gap-2 rounded-xl bg-[#f6f6f3] px-3 py-2 text-sm">
            <span className="min-w-0 flex-1 truncate">{i.description}</span>
            <span className="font-medium tabular-nums">{brl.format(i.amount)}</span>
            {i.source === "shark" ? (
              <span title="Pagamento do Shark — edite no menu Shark" className="rounded-full bg-[#ece4ff] px-2 py-0.5 text-[10px] text-[#5b34b8]">
                Shark
              </span>
            ) : (
              <button
                onClick={() => setIncomes((l) => l.filter((x) => x.id !== i.id))}
                aria-label={`Excluir ${i.description}`}
                className="text-neutral-400 hover:text-red-600"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </li>
        ))}
      </ul>
      <form onSubmit={add} className="mt-3 flex gap-2">
        <input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Receita" aria-label="Descrição da receita" className={cn(field, "flex-[1.4]")} />
        <input value={value} onChange={(e) => setValue(e.target.value)} placeholder="R$" inputMode="decimal" aria-label="Valor da receita" className={cn(field, "flex-1")} />
        <button type="submit" aria-label="Adicionar receita" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ink text-acid">
          <Plus className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}

/* ======================= Controle de Pagamento ======================= */
type BillDraft = { name: string; type: BillType; due: string; amount: string; paidAt: string; repeat: boolean };

const toDraft = (b: Bill): BillDraft => ({ name: b.name, type: b.type, due: b.due, amount: money(b.amount), paidAt: b.paidAt ?? "", repeat: false });

function ControlePagamento({ store }: { store: CofrinhoStore }) {
  const { month, bills, saveBill, deleteBill, invoices } = store;
  const [filter, setFilter] = useState<"todas" | "pagar" | "pagas">("todas");
  const [editing, setEditing] = useState<number | null>(null);
  const [creating, setCreating] = useState(false);

  const order = { atrasada: 0, vencendo: 1, aberta: 2, paga: 3 };
  const monthBills = bills
    .filter((b) => monthKey(b.due) === month)
    .sort((a, b) => order[billStatus(a)] - order[billStatus(b)] || (a.due < b.due ? -1 : 1));
  const visible = monthBills.filter((b) => (filter === "todas" ? true : filter === "pagas" ? b.paidAt : !b.paidAt));
  const count = (s: keyof typeof order) => monthBills.filter((b) => billStatus(b) === s).length;
  const bankOf = (b: Bill) => invoices.find((i) => i.id === b.invoiceId)?.bank;

  const togglePaid = (b: Bill) => saveBill({ ...b, paidAt: b.paidAt ? undefined : todayIso() });

  return (
    <section className={whiteCard} aria-labelledby="controle-titulo">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 id="controle-titulo" className={tableTitle}>
            Controle de pagamento
          </h2>
          <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
            <span className="rounded-full bg-acid px-2.5 py-0.5">{count("paga")} pagas</span>
            <span className="rounded-full bg-[#f2f2ee] px-2.5 py-0.5">{count("aberta")} a vencer</span>
            <span className="rounded-full bg-amber-300 px-2.5 py-0.5 text-amber-950">{count("vencendo")} vencendo</span>
            <span className="rounded-full bg-red-600 px-2.5 py-0.5 text-white">{count("atrasada")} atrasadas</span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Segmented
            value={filter}
            onChange={setFilter}
            options={[
              { value: "todas", label: "Todas" },
              { value: "pagar", label: "A pagar" },
              { value: "pagas", label: "Pagas" },
            ]}
          />
          <Button variant="lime" className="h-9 px-4" onClick={() => setCreating((c) => !c)}>
            <Plus /> Nova conta
          </Button>
        </div>
      </div>

      {creating && (
        <BillEditor
          draft={{ name: "", type: "outros", due: dayInMonth(month, monthKey(todayIso()) === month ? new Date().getDate() : 10), amount: "", paidAt: "", repeat: false }}
          isNew
          onCancel={() => setCreating(false)}
          onSave={(d, value) => {
            const base: Bill = { id: Date.now(), name: d.name, type: d.type, due: d.due, amount: value, paidAt: d.paidAt || undefined };
            saveBill(base);
            if (d.repeat) {
              for (let i = 1; i < 12; i++) {
                const key = addMonths(monthKey(d.due), i);
                saveBill({ ...base, id: base.id + i, due: dayInMonth(key, Number(d.due.slice(8))), paidAt: undefined });
              }
            }
            setCreating(false);
          }}
        />
      )}

      {/* cabeçalho da tabela (desktop) */}
      <div className="mt-5 hidden grid-cols-[minmax(0,2.2fr)_repeat(4,minmax(0,1fr))_152px] gap-3 px-3 text-xs font-medium text-neutral-500 lg:grid">
        <span>Conta / tipo</span>
        <span>Vencimento</span>
        <span>Valor</span>
        <span>Status</span>
        <span>Pago em</span>
        <span className="text-right">Ações</span>
      </div>

      <ul className="mt-2 space-y-2" aria-label="Contas do mês">
        {visible.length === 0 && <li className="py-8 text-center text-sm text-neutral-500">Nenhuma conta aqui neste mês.</li>}
        {visible.map((b) => {
          const st = billStatus(b);
          const style = STATUS_STYLE[st];
          const d = daysUntil(b.due);
          const hint =
            st === "atrasada" ? `${-d} dia(s) de atraso` : st === "vencendo" ? (d === 0 ? "vence hoje" : `vence em ${d} dia(s)`) : st === "paga" && b.paidAt && b.paidAt > b.due ? "paga com atraso" : "";

          if (editing === b.id)
            return (
              <li key={b.id}>
                <BillEditor
                  draft={toDraft(b)}
                  mirrored={Boolean(b.invoiceId)}
                  debt={Boolean(b.debtId)}
                  onCancel={() => setEditing(null)}
                  onDelete={b.debtId ? undefined : () => {
                    deleteBill(b);
                    setEditing(null);
                  }}
                  onSave={(dr, value) => {
                    saveBill({ ...b, name: dr.name, type: dr.type, due: dr.due, amount: value, paidAt: dr.paidAt || undefined });
                    setEditing(null);
                  }}
                />
              </li>
            );

          return (
            <li
              key={b.id}
              data-status={st}
              className={cn(
                "grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 rounded-2xl bg-[#f6f6f3] p-3",
                "lg:grid-cols-[minmax(0,2.2fr)_repeat(4,minmax(0,1fr))_152px]",
                style.row
              )}
            >
              {/* conta / tipo */}
              <div className="col-span-2 flex min-w-0 items-center gap-3 lg:col-span-1">
                <BillIcon type={b.type} bank={bankOf(b)} />
                <div className="min-w-0">
                  <p className="truncate font-medium">{b.name}</p>
                  <p className="truncate text-xs text-neutral-500">
                    {BILL_TYPES[b.type]}
                    {b.invoiceId && " · espelhada da fatura"}
                  </p>
                </div>
              </div>

              {/* valor (celular: canto direito) */}
              <p className="text-right font-medium tabular-nums lg:hidden">{brl.format(b.amount)}</p>

              <div className="col-span-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm lg:contents">
                <p className="lg:block">
                  <span className="text-xs text-neutral-500 lg:hidden">Venc. </span>
                  <span className={cn(st === "atrasada" && "font-medium text-red-700", st === "vencendo" && "font-medium text-amber-800")}>{shortDate(b.due)}</span>
                  {hint && <span className={cn("block text-[11px]", st === "atrasada" ? "text-red-700" : st === "vencendo" ? "text-amber-800" : "text-neutral-500")}>{hint}</span>}
                </p>
                <p className="hidden font-medium tabular-nums lg:block">{brl.format(b.amount)}</p>
                <p>
                  <span className={cn("inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium", style.badge)}>{style.label}</span>
                </p>
                <p className="text-neutral-600">
                  <span className="text-xs text-neutral-500 lg:hidden">Pago em </span>
                  {b.paidAt ? shortDate(b.paidAt) : "—"}
                </p>
              </div>

              {/* ações */}
              <div className="col-span-3 flex justify-end gap-1.5 lg:col-span-1">
                <button
                  onClick={() => togglePaid(b)}
                  className={cn(
                    "flex h-9 items-center gap-1.5 rounded-full px-3.5 text-sm transition-colors",
                    b.paidAt ? "bg-white text-neutral-600 hover:bg-neutral-200" : "bg-ink text-acid hover:bg-ink-700"
                  )}
                  aria-label={b.paidAt ? `Desfazer pagamento de ${b.name}` : `Marcar ${b.name} como paga`}
                >
                  {b.paidAt ? <Undo2 className="h-4 w-4" /> : <Check className="h-4 w-4" />}
                  {b.paidAt ? "Desfazer" : "Pago"}
                </button>
                <button
                  onClick={() => setEditing(b.id)}
                  aria-label={`Editar ${b.name}`}
                  className="grid h-9 w-9 place-items-center rounded-full bg-white text-ink transition-colors hover:bg-neutral-200"
                >
                  <Pencil className="h-4 w-4" />
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function BillEditor({
  draft,
  isNew,
  mirrored,
  debt,
  onSave,
  onDelete,
  onCancel,
}: {
  draft: BillDraft;
  isNew?: boolean;
  mirrored?: boolean;
  debt?: boolean;
  onSave: (d: BillDraft, value: number) => void;
  onDelete?: () => void;
  onCancel: () => void;
}) {
  const [d, setD] = useState(draft);
  const [error, setError] = useState("");
  const set = <K extends keyof BillDraft>(k: K, v: BillDraft[K]) => setD((x) => ({ ...x, [k]: v }));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const value = parseBRL(d.amount);
    if (!d.name.trim()) return setError("Informe o nome da conta.");
    if (!d.due) return setError("Informe o vencimento.");
    if (value === null) return setError("Informe um valor válido (ex.: 189,90).");
    onSave({ ...d, name: d.name.trim() }, value);
  };

  return (
    <form onSubmit={submit} className="mt-3 rounded-2xl border-2 border-dashed border-neutral-300 bg-white p-4" aria-label={isNew ? "Nova conta" : "Editar conta"}>
      <p className="mb-3 text-sm font-medium">
        {isNew ? "Nova conta" : "Editar conta"}
        {mirrored && <span className="ml-2 text-xs font-normal text-neutral-500">Conta da fatura: excluir aqui remove a fatura.</span>}
        {debt && <span className="ml-2 text-xs font-normal text-neutral-500">Parcela de dívida: valor e vencimento se alteram na área Dívidas.</span>}
      </p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <label className="lg:col-span-1">
          <span className={smallLabel}>Nome</span>
          <input value={d.name} disabled={mirrored || debt} onChange={(e) => set("name", e.target.value)} placeholder="Ex.: Conta de luz" className={cn(field, "disabled:opacity-60")} />
        </label>
        <label>
          <span className={smallLabel}>Tipo</span>
          <select value={d.type} disabled={mirrored || debt} onChange={(e) => set("type", e.target.value as BillType)} className={cn(field, "disabled:opacity-60")}>
            {Object.entries(BILL_TYPES).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className={smallLabel}>Vencimento</span>
          <input type="date" value={d.due} disabled={debt} onChange={(e) => set("due", e.target.value)} className={cn(field, "disabled:opacity-60")} />
        </label>
        <label>
          <span className={smallLabel}>Valor</span>
          <input value={d.amount} disabled={debt} onChange={(e) => set("amount", e.target.value)} placeholder="0,00" inputMode="decimal" className={cn(field, "disabled:opacity-60")} />
        </label>
        <label>
          <span className={smallLabel}>Pago em</span>
          <input type="date" value={d.paidAt} onChange={(e) => set("paidAt", e.target.value)} className={field} />
        </label>
      </div>
      {isNew && (
        <label className="mt-3 flex items-center gap-2 px-1 text-sm text-neutral-600">
          <input type="checkbox" checked={d.repeat} onChange={(e) => set("repeat", e.target.checked)} className="h-4 w-4 accent-[#0d0d0d]" />
          Conta fixa: repetir nos próximos 11 meses
        </label>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-600">
          {error}
        </p>
      )}
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        {onDelete && (
          <Button type="button" variant="outline" className="mr-auto h-9 border-red-200 px-4 text-red-600 hover:bg-red-50 hover:text-red-700" onClick={onDelete}>
            <Trash2 /> Excluir
          </Button>
        )}
        <Button type="button" variant="ghost" className="h-9 px-4" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" variant="lime" className="h-9 px-5">
          <Check /> Salvar
        </Button>
      </div>
    </form>
  );
}

/* ======================= Dívidas (só controle: as parcelas vão para o Controle de pagamento) ======================= */
type DebtDraft = { name: string; creditor: string; total: string; installments: string; dueDay: string; start: string; paid: number[] };

/**
 * Caixinhas das parcelas: cada uma pode ser marcada como paga, em qualquer ordem
 * (dá para marcar parcelas do fim do contrato que foram adiantadas).
 */
function ParcelGrid({ debt, paid, onToggle, onAll }: { debt: Pick<Debt, "installments" | "start" | "dueDay">; paid: Set<number>; onToggle: (k: number) => void; onAll?: (all: boolean) => void }) {
  const n = debt.installments;
  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-2 px-1 text-xs text-neutral-500">
        <span>
          <b className="text-ink">{paid.size}</b> de {n} pagas. Toque para marcar ou desmarcar.
        </span>
        {onAll && (
          <span className="ml-auto flex gap-1">
            <button type="button" onClick={() => onAll(true)} className="rounded-full bg-[#f2f2ee] px-3 py-1.5 text-neutral-700 hover:bg-ink hover:text-white">
              Marcar todas
            </button>
            <button type="button" onClick={() => onAll(false)} className="rounded-full bg-[#f2f2ee] px-3 py-1.5 text-neutral-700 hover:bg-ink hover:text-white">
              Desmarcar todas
            </button>
          </span>
        )}
      </div>
      <div role="group" aria-label="Parcelas pagas" className="grid max-h-[264px] grid-cols-[repeat(auto-fill,minmax(68px,1fr))] gap-1.5 overflow-y-auto overscroll-contain p-0.5">
        {Array.from({ length: n }, (_, i) => i + 1).map((k) => {
          const on = paid.has(k);
          const due = dayInMonth(addMonths(debt.start, k - 1), debt.dueDay);
          return (
            <label
              key={k}
              className={cn(
                "flex cursor-pointer select-none flex-col items-center rounded-xl border px-1 py-1.5 text-center transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ink/40",
                on ? "border-ink bg-ink text-acid" : "border-black/10 bg-white text-ink hover:border-ink/40"
              )}
            >
              <input type="checkbox" className="sr-only" checked={on} onChange={() => onToggle(k)} aria-label={`Parcela ${k} de ${n}${on ? " paga" : ""}`} />
              <span className="flex items-center gap-1 text-sm font-medium tabular-nums">
                {on && <Check className="h-3.5 w-3.5" />}
                {k}
              </span>
              <span className={cn("text-[10px]", on ? "text-white/70" : "text-neutral-500")}>
                {monthName(monthKey(due), "short").toLowerCase()}/{due.slice(2, 4)}
              </span>
            </label>
          );
        })}
      </div>
    </div>
  );
}

function Dividas({ store }: { store: CofrinhoStore }) {
  const { debts, setDebts, month } = store;
  const [editing, setEditing] = useState<number | "new" | null>(null);
  const [showParcels, setShowParcels] = useState<number | null>(null);
  /** marca/desmarca uma parcela direto no cartão (mesmo efeito de pagar no Controle de pagamento) */
  const toggleParcel = (id: number, k: number) =>
    setDebts((l) =>
      l.map((d) => {
        if (d.id !== id) return d;
        const paid = { ...d.paid };
        if (paid[k]) delete paid[k];
        else paid[k] = todayIso();
        return { ...d, paid };
      })
    );

  const total = debts.reduce((a, d) => a + d.total, 0);
  const paid = debts.reduce((a, d) => a + debtPaidAmount(d), 0);
  const monthParcels = debts.flatMap(debtBills).filter((b) => monthKey(b.due) === month);

  const save = (id: number | "new", dr: DebtDraft) => {
    const t = parseBRL(dr.total);
    const n = Math.max(1, Math.round(Number(dr.installments) || 1));
    const day = Math.min(31, Math.max(1, Math.round(Number(dr.dueDay) || 10)));
    if (!dr.name.trim() || t === null) return "Informe o nome e o valor total.";
    if (!/^\d{4}-\d{2}$/.test(dr.start)) return "Informe o mês da 1ª parcela.";
    const old = id === "new" ? undefined : debts.find((x) => x.id === id);
    const base: Debt = { id: id === "new" ? Date.now() : id, name: dr.name.trim(), creditor: dr.creditor.trim(), total: t, installments: n, dueDay: day, start: dr.start, paid: {} };
    /* parcelas pagas: as marcadas nas caixinhas (qualquer ordem); mantém a data das que já estavam pagas */
    dr.paid.filter((k) => k >= 1 && k <= n).forEach((k) => (base.paid[k] = old?.paid[k] ?? debtDue(base, k)));
    setDebts((l) => (id === "new" ? [...l, base] : l.map((x) => (x.id === id ? base : x))));
    setEditing(null);
    return null;
  };

  return (
    <section className={whiteCard} aria-labelledby="dividas-titulo">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 id="dividas-titulo" className={tableTitle}>
            Dívidas
          </h2>
          <p className={tableSub}>Só o controle. Cada parcela aparece no Controle de pagamento, mês a mês, como uma conta fixa.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="rounded-full bg-[#f2f2ee] px-3 py-1">Total {brl.format(total)}</span>
          <span className="rounded-full bg-acid px-3 py-1">Pago {brl.format(paid)}</span>
          <span className="rounded-full bg-ink px-3 py-1 text-white" data-testid="dividas-falta">
            Falta {brl.format(total - paid)}
          </span>
          <Button variant="lime" className="h-9 px-4" onClick={() => setEditing("new")}>
            <Plus /> Nova dívida
          </Button>
        </div>
      </div>

      {monthParcels.length > 0 && (
        <p className="mt-3 rounded-2xl bg-[#f6f6f3] px-4 py-2.5 text-sm text-neutral-600">
          Em {monthName(month).toLowerCase()}: {monthParcels.length} parcela(s), {brl.format(monthParcels.reduce((a, b) => a + b.amount, 0))} —{" "}
          {monthParcels.filter((b) => b.paidAt).length} paga(s).{" "}
          <button onClick={() => document.getElementById("controle-titulo")?.scrollIntoView({ behavior: "smooth", block: "start" })} className="text-ink underline underline-offset-2">
            Pagar no Controle de pagamento
          </button>
        </p>
      )}

      {editing === "new" && <DebtEditor month={month} onCancel={() => setEditing(null)} onSave={(dr) => save("new", dr)} />}

      <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {debts.length === 0 && editing !== "new" && <p className="py-6 text-sm text-neutral-500">Nenhuma dívida cadastrada. Que ótimo!</p>}
        {debts.map((d) => {
          if (editing === d.id)
            return (
              <div key={d.id} className="md:col-span-2 xl:col-span-3">
                <DebtEditor
                  debt={d}
                  month={month}
                  onCancel={() => setEditing(null)}
                  onDelete={() => {
                    setDebts((l) => l.filter((x) => x.id !== d.id));
                    setEditing(null);
                  }}
                  onSave={(dr) => save(d.id, dr)}
                />
              </div>
            );
          const paidAmount = debtPaidAmount(d);
          const left = Math.max(0, d.total - paidAmount);
          const count = debtPaidCount(d);
          const pct = Math.round((paidAmount / d.total) * 100);
          const done = count >= d.installments;
          const bills = debtBills(d);
          const next = bills.find((b) => !b.paidAt);
          const late = bills.filter((b) => !b.paidAt && billStatus(b) === "atrasada").length;
          const end = bills[bills.length - 1]?.due;
          return (
            <article
              key={d.id}
              data-debt={d.name}
              className={cn("flex flex-col rounded-[22px] p-4", showParcels === d.id && "md:col-span-2 xl:col-span-3", done ? "bg-acid" : late ? "bg-red-50 ring-1 ring-red-300" : "bg-[#f6f6f3]")}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate font-medium">{d.name}</p>
                  <p className="truncate text-xs text-neutral-500">{d.creditor || "Credor não informado"}</p>
                </div>
                <button onClick={() => setEditing(d.id)} aria-label={`Editar ${d.name}`} className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white hover:bg-neutral-200">
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              </div>
              <p className="mt-3 text-xs text-neutral-500">Falta pagar</p>
              <p className="text-3xl font-light tabular-nums">{brl.format(left)}</p>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-black/10">
                <div className="h-full rounded-full bg-ink" style={{ width: `${pct}%` }} />
              </div>
              <div className="mt-1.5 flex justify-between text-xs text-neutral-600">
                <span>
                  {count}/{d.installments} parcelas · {brl.format(debtParcel(d))}
                </span>
                <span>{pct}%</span>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
                {done ? (
                  <span className="rounded-full bg-ink px-2.5 py-0.5 font-medium text-acid">Quitada</span>
                ) : (
                  <>
                    {late > 0 && <span className="rounded-full bg-red-600 px-2.5 py-0.5 font-medium text-white">{late} atrasada(s)</span>}
                    {next && (
                      <span className="rounded-full bg-white px-2.5 py-0.5 text-neutral-700">
                        Próxima: {shortDate(next.due)}
                      </span>
                    )}
                    {end && <span className="text-neutral-500">termina em {monthName(monthKey(end), "short").toLowerCase()}/{end.slice(2, 4)}</span>}
                  </>
                )}
                <button
                  onClick={() => setShowParcels((s) => (s === d.id ? null : d.id))}
                  aria-expanded={showParcels === d.id}
                  className="ml-auto rounded-full bg-ink px-3 py-1 font-medium text-white hover:bg-ink-700"
                >
                  {showParcels === d.id ? "Fechar parcelas" : "Parcelas"}
                </button>
              </div>
              {showParcels === d.id && (
                <div className="mt-3 rounded-2xl bg-white/70 p-3">
                  <ParcelGrid debt={d} paid={new Set(Object.keys(d.paid).map(Number))} onToggle={(k) => toggleParcel(d.id, k)} />
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

function DebtEditor({ debt, month, onSave, onDelete, onCancel }: { debt?: Debt; month: string; onSave: (d: DebtDraft) => string | null; onDelete?: () => void; onCancel: () => void }) {
  const [d, setD] = useState<DebtDraft>({
    name: debt?.name ?? "",
    creditor: debt?.creditor ?? "",
    total: debt ? money(debt.total) : "",
    installments: String(debt?.installments ?? 12),
    dueDay: String(debt?.dueDay ?? 10),
    start: debt?.start ?? month,
    paid: debt ? Object.keys(debt.paid).map(Number) : [],
  });
  const [error, setError] = useState("");
  const set = (k: Exclude<keyof DebtDraft, "paid">, v: string) => setD((x) => ({ ...x, [k]: v }));
  const inputs: [Exclude<keyof DebtDraft, "paid">, string, string][] = [
    ["name", "Nome", "Ex.: Empréstimo"],
    ["creditor", "Credor", "Banco ou loja"],
    ["total", "Valor total", "0,00"],
    ["installments", "Parcelas", "12"],
    ["dueDay", "Dia do vencimento", "10"],
  ];
  const t = parseBRL(d.total);
  const n = Math.min(600, Math.max(1, Math.round(Number(d.installments) || 1)));
  const paidSet = new Set(d.paid.filter((k) => k <= n));
  const startOk = /^\d{4}-\d{2}$/.test(d.start);
  const day = Math.min(31, Math.max(1, Math.round(Number(d.dueDay) || 10)));
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setError(onSave(d) ?? "");
      }}
      className="mt-4 rounded-2xl border-2 border-dashed border-neutral-300 bg-white p-4"
      aria-label={debt ? "Editar dívida" : "Nova dívida"}
    >
      <p className="mb-3 text-sm font-medium">{debt ? "Editar dívida" : "Nova dívida"}</p>
      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {inputs.map(([k, label, ph]) => (
          <label key={k}>
            <span className={smallLabel}>{label}</span>
            <input value={d[k]} onChange={(e) => set(k, e.target.value)} placeholder={ph} className={field} inputMode={k === "name" || k === "creditor" ? undefined : "decimal"} />
          </label>
        ))}
        <label>
          <span className={smallLabel}>1ª parcela</span>
          <input type="month" value={d.start} onChange={(e) => set("start", e.target.value)} className={field} aria-label="Mês da 1ª parcela" />
        </label>
      </div>
      {t !== null && (
        <p className="mt-3 px-1 text-sm text-neutral-600">
          Vai gerar {n} parcela(s) de <b>{brl.format(t / n)}</b> no Controle de pagamento, todo dia {d.dueDay || "?"}.
        </p>
      )}
      {startOk && (
        <div className="mt-4 rounded-2xl bg-[#f6f6f3] p-3">
          <p className="mb-2 px-1 text-sm font-medium">Quais parcelas já foram pagas?</p>
          <ParcelGrid
            debt={{ installments: n, start: d.start, dueDay: day }}
            paid={paidSet}
            onToggle={(k) => setD((x) => ({ ...x, paid: x.paid.includes(k) ? x.paid.filter((p) => p !== k) : [...x.paid, k] }))}
            onAll={(all) => setD((x) => ({ ...x, paid: all ? Array.from({ length: n }, (_, i) => i + 1) : [] }))}
          />
        </div>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-600">
          {error}
        </p>
      )}
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        {onDelete && (
          <Button type="button" variant="outline" className="mr-auto h-9 border-red-200 px-4 text-red-600 hover:bg-red-50 hover:text-red-700" onClick={onDelete}>
            <Trash2 /> Excluir dívida e parcelas
          </Button>
        )}
        <Button type="button" variant="ghost" className="h-9 px-4" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" variant="lime" className="h-9 px-5">
          <Check /> Salvar
        </Button>
      </div>
    </form>
  );
}

/* ======================= Metas (mantidas, versão compacta) ======================= */
function Metas({ store }: { store: CofrinhoStore }) {
  const { goals, setGoals, setDeposits } = store;
  const [values, setValues] = useState<Record<number, string>>({});
  const [name, setName] = useState("");
  const [target, setTarget] = useState("");

  const deposit = (id: number) => {
    const v = parseBRL(values[id] ?? "");
    if (v === null) return;
    setGoals((l) => l.map((g) => (g.id === id ? { ...g, saved: g.saved + v } : g)));
    setDeposits((l) => [...l, { id: Date.now(), goalId: id, amount: v, date: todayIso() }]);
    setValues((x) => ({ ...x, [id]: "" }));
  };

  return (
    <section className={whiteCard}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className={tableTitle}>Metas do cofrinho</h2>
          <p className={tableSub}>Depósitos saem do saldo atual</p>
        </div>
        <p className="text-sm text-neutral-500">Guardado: {brl.format(goals.reduce((a, g) => a + g.saved, 0))}</p>
      </div>
      <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {goals.map((g) => {
          const pct = Math.min(100, Math.round((g.saved / g.target) * 100));
          return (
            <div key={g.id} className={cn("rounded-[22px] p-4", pct >= 100 ? "bg-acid" : "bg-[#f6f6f3]")}>
              <div className="flex items-start justify-between gap-2">
                <p className="font-medium">{g.name}</p>
                <button onClick={() => setGoals((l) => l.filter((x) => x.id !== g.id))} aria-label={`Excluir meta ${g.name}`} className="text-neutral-400 hover:text-red-600">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-1 text-sm text-neutral-600">
                {brl.format(g.saved)} de {brl.format(g.target)}
              </p>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-black/10">
                <div className="h-full rounded-full bg-ink" style={{ width: `${pct}%` }} />
              </div>
              <div className="mt-3 flex gap-2">
                <input
                  value={values[g.id] ?? ""}
                  onChange={(e) => setValues((x) => ({ ...x, [g.id]: e.target.value }))}
                  placeholder="Valor"
                  aria-label={`Valor para ${g.name}`}
                  className={cn(field, "bg-white")}
                />
                <Button variant="dark" className="h-10 px-4" onClick={() => deposit(g.id)}>
                  <PiggyBank /> Guardar
                </Button>
              </div>
            </div>
          );
        })}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const t = parseBRL(target);
            if (!name.trim() || t === null) return;
            setGoals((l) => [...l, { id: Date.now(), name: name.trim(), target: t, saved: 0 }]);
            setName("");
            setTarget("");
          }}
          className="flex flex-col gap-2 rounded-[22px] border-2 border-dashed border-neutral-200 p-4"
        >
          <p className="text-sm font-medium">Nova meta</p>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Curso de inglês" aria-label="Nome da meta" className={field} />
          <input value={target} onChange={(e) => setTarget(e.target.value)} placeholder="Valor alvo" aria-label="Valor alvo" className={field} />
          <Button type="submit" variant="lime" className="h-10">
            <Plus /> Criar meta
          </Button>
        </form>
      </div>
    </section>
  );
}

