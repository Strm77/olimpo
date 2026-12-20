/** Cartões cadastrados: limite, faturas por mês, compras (parceladas) e pagamentos. */
import { useMemo, useState, type FormEvent } from "react";
import { Check, CreditCard, Pencil, Plus, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { BANKS, monthKey, shortDate, todayIso, type BankId, type Card, type Purchase } from "./data";
import { CAT_COLOR, EXPENSE_CATS, fmt, limitUsed, mesNome, purchaseInvoiceMonth, sum, type CardInvoice } from "./engine";
import type { CofrinhoStore } from "./store";
import { Badge, Bar, Btn, C, Empty, IconBtn, inp, lbl, moneyStr, panel, parseMoney, h2, sub, useConfirm, useToast, type Tone } from "./kit";

const ST: Record<CardInvoice["status"], { label: string; tone: Tone }> = {
  paga: { label: "Paga", tone: "verde" },
  parcial: { label: "Paga em parte", tone: "amarelo" },
  aberta: { label: "Fechada", tone: "cinza" },
  vencendo: { label: "Vencendo", tone: "amarelo" },
  atrasada: { label: "Atrasada", tone: "vermelho" },
  futura: { label: "Aberta", tone: "azul" },
};

export function Cartoes({ store }: { store: CofrinhoStore }) {
  const { cards, setCards, cardInvs, setPurchases, setCardPayments, purchases, cardPayments } = store;
  const [editing, setEditing] = useState<Card | "new" | null>(null);
  const [open, setOpen] = useState<number | null>(cards[0]?.id ?? null);
  const { confirm, node } = useConfirm();
  const { toast, node: toastNode } = useToast();

  return (
    <section className={panel} aria-label="Cartões">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className={cn(h2, "flex items-center gap-2")}>
            <CreditCard className="h-5 w-5 text-[#ff4d17]" /> Cartões
          </h2>
          <p className={sub}>Lance as compras no cartão; a fatura de cada mês se monta sozinha. Só o pagamento da fatura sai do saldo.</p>
        </div>
        <Btn kind="primary" onClick={() => setEditing("new")}>
          <Plus /> Novo cartão
        </Btn>
      </div>
      {editing && (
        <CardForm
          card={editing === "new" ? undefined : editing}
          onCancel={() => setEditing(null)}
          onSave={(c) => {
            setCards((l) => (l.some((x) => x.id === c.id) ? l.map((x) => (x.id === c.id ? c : x)) : [...l, c]));
            setEditing(null);
            setOpen(c.id);
            toast("Cartão salvo.");
          }}
        />
      )}
      <div className="mt-4 space-y-3">
        {cards.length === 0 && !editing && <Empty>Nenhum cartão cadastrado. As faturas em PDF continuam funcionando abaixo.</Empty>}
        {cards.map((c) => {
          const invs = cardInvs.filter((i) => i.card.id === c.id);
          const used = limitUsed(invs);
          return (
            <div key={c.id} className="rounded-2xl border border-[#1f1f1f] bg-[#151515]">
              <button type="button" onClick={() => setOpen(open === c.id ? null : c.id)} aria-expanded={open === c.id} className="flex w-full flex-wrap items-center gap-3 p-3 text-left">
                <span className="grid h-9 w-14 shrink-0 place-items-center rounded-md text-[10px] font-bold" style={{ background: BANKS[c.bank]?.bg ?? "#333", color: BANKS[c.bank]?.fg ?? "#fff" }}>
                  {c.last4 ? `•${c.last4}` : BANKS[c.bank]?.name.slice(0, 6)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block break-words font-semibold">{c.name}</span>
                  <span className="block text-xs text-[#8a8a85]">
                    {BANKS[c.bank]?.name} · fecha dia {c.closeDay} · vence dia {c.dueDay} · melhor dia de compra: {(c.closeDay % 28) + 1}
                  </span>
                </span>
                <span className="w-full sm:w-56">
                  <span className="flex justify-between text-xs text-[#8a8a85]">
                    <span>Usado {fmt(used)}</span>
                    <span>Livre {fmt(Math.max(0, c.limit - used))}</span>
                  </span>
                  <span className="mt-1 block">
                    <Bar pct={c.limit ? (used / c.limit) * 100 : 0} color={used > c.limit * 0.8 ? C.vermelho : C.azul} />
                  </span>
                  <span className="mt-0.5 block text-right text-[11px] text-[#5c5c58]">limite {fmt(c.limit)}</span>
                </span>
              </button>
              {open === c.id && (
                <CardDetail
                  store={store}
                  card={c}
                  invs={invs}
                  toast={toast}
                  onEdit={() => setEditing(c)}
                  onDelete={() =>
                    confirm(
                      purchases.some((p) => p.cardId === c.id) || cardPayments.some((p) => p.cardId === c.id)
                        ? `Excluir "${c.name}" com suas compras e pagamentos? Os pagamentos de fatura saem do histórico do saldo.`
                        : `Excluir "${c.name}"?`,
                      () => {
                        setCards((l) => l.filter((x) => x.id !== c.id));
                        setPurchases((l) => l.filter((p) => p.cardId !== c.id));
                        setCardPayments((l) => l.filter((p) => p.cardId !== c.id));
                        toast("Cartão excluído.");
                      }
                    )
                  }
                />
              )}
            </div>
          );
        })}
      </div>
      {node}
      {toastNode}
    </section>
  );
}

function CardDetail({ store, card, invs, toast, onEdit, onDelete }: { store: CofrinhoStore; card: Card; invs: CardInvoice[]; toast: (m: string) => void; onEdit: () => void; onDelete: () => void }) {
  const { setPurchases, addCardPayment, setCardPayments } = store;
  const cur = monthKey(todayIso());
  const def = invs.find((i) => i.status !== "paga" && i.month >= cur)?.month ?? invs.find((i) => i.month >= cur)?.month ?? cur;
  const [month, setMonth] = useState(def);
  const inv = invs.find((i) => i.month === month);
  const [buying, setBuying] = useState(false);
  const [payVal, setPayVal] = useState("");
  const [payDate, setPayDate] = useState(todayIso());
  const months = [...new Set([...invs.map((i) => i.month), cur])].sort();
  const { confirm, node } = useConfirm();

  return (
    <div className="border-t border-[#1f1f1f] p-3">
      <div className="flex flex-wrap items-end gap-2">
        <label className="w-56">
          <span className={lbl}>Fatura de</span>
          <select value={month} onChange={(e) => setMonth(e.target.value)} className={inp}>
            {months.map((m) => (
              <option key={m} value={m}>
                {mesNome(m)}
              </option>
            ))}
          </select>
        </label>
        <div className="ml-auto flex gap-1.5">
          <Btn kind="primary" onClick={() => setBuying((b) => !b)} aria-expanded={buying}>
            <Plus /> Lançar compra
          </Btn>
          <IconBtn label={`Editar ${card.name}`} onClick={onEdit}>
            <Pencil />
          </IconBtn>
          <IconBtn label={`Excluir ${card.name}`} onClick={onDelete}>
            <Trash2 />
          </IconBtn>
        </div>
      </div>
      {buying && (
        <PurchaseForm
          card={card}
          onCancel={() => setBuying(false)}
          onSave={(p) => {
            setPurchases((l) => [...l, p]);
            setBuying(false);
            setMonth(purchaseInvoiceMonth(card, p.date));
            toast(p.installments > 1 ? `Compra em ${p.installments}x lançada nos meses certos.` : "Compra lançada.");
          }}
        />
      )}
      {inv ? (
        <div className="mt-3 grid gap-3 lg:grid-cols-[1fr_1.4fr]">
          <div className="rounded-xl bg-[#0b0b0b] p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm text-[#8a8a85]">Vence {shortDate(inv.due)}</p>
              <Badge tone={ST[inv.status].tone}>{ST[inv.status].label}</Badge>
            </div>
            <p className="mt-1 text-3xl font-extrabold tabular-nums tracking-[-0.03em]">{fmt(inv.amount)}</p>
            <dl className="mt-2 grid grid-cols-2 gap-1 text-xs">
              <dt className="text-[#8a8a85]">Compras</dt>
              <dd className="text-right tabular-nums">{inv.items.filter((i) => i.purchase.installments <= 1).length}</dd>
              <dt className="text-[#8a8a85]">Parcelas</dt>
              <dd className="text-right tabular-nums">{inv.items.filter((i) => i.purchase.installments > 1).length}</dd>
              <dt className="text-[#8a8a85]">Pago</dt>
              <dd className="text-right tabular-nums text-[#4be38d]">{fmt(inv.paid)}</dd>
              <dt className="text-[#8a8a85]">Restante</dt>
              <dd className="text-right font-bold tabular-nums">{fmt(inv.remaining)}</dd>
            </dl>
            {inv.remaining > 0 && (
              <form
                className="mt-3 flex flex-wrap items-end gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  const v = payVal ? parseMoney(payVal) : inv.remaining;
                  if (v === null) return toast("Valor inválido.");
                  if (payDate > todayIso()) return toast("A data não pode ser no futuro.");
                  if (addCardPayment(card.id, inv.month, v, payDate)) {
                    setPayVal("");
                    toast(v >= inv.remaining ? "Fatura paga." : "Pagamento parcial registrado.");
                  }
                }}
              >
                <label className="w-28">
                  <span className={lbl}>Valor</span>
                  <input value={payVal} onChange={(e) => setPayVal(e.target.value)} placeholder={moneyStr(inv.remaining)} className={inp} aria-label="Valor do pagamento da fatura" />
                </label>
                <label className="w-40">
                  <span className={lbl}>Data</span>
                  <input type="date" value={payDate} max={todayIso()} onChange={(e) => setPayDate(e.target.value)} className={inp} />
                </label>
                <Btn kind="ok" type="submit">
                  <Check /> Pagar fatura
                </Btn>
              </form>
            )}
            {inv.payments.length > 0 && (
              <ul className="mt-3 space-y-1 text-xs">
                {inv.payments.map((p) => (
                  <li key={p.id} className="flex items-center gap-2">
                    <span className="flex-1 text-[#bdbdb8]">Pago em {shortDate(p.date)}</span>
                    <span className="tabular-nums">{fmt(p.amount)}</span>
                    <button
                      type="button"
                      className="text-[#8a8a85] hover:text-[#ff6b5a]"
                      aria-label={`Desfazer pagamento de ${shortDate(p.date)}`}
                      onClick={() => confirm(`Desfazer o pagamento de ${fmt(p.amount)} em ${shortDate(p.date)}?`, () => setCardPayments((l) => l.filter((x) => x.id !== p.id)))}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <p className={lbl}>Lançamentos</p>
            <ul className="space-y-1.5">
              {inv.items.length === 0 && <li className="text-sm text-[#8a8a85]">Nenhuma compra nesta fatura.</li>}
              {inv.items.map((it) => (
                <li key={`${it.purchase.id}-${it.k}`} className="flex items-center gap-2 rounded-lg bg-[#0b0b0b] px-3 py-2 text-sm">
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: CAT_COLOR[it.purchase.category] ?? C.cinza }} />
                  <span className="min-w-0 flex-1 break-words">
                    {it.purchase.description}
                    {it.purchase.installments > 1 && <span className="text-xs text-[#8a8a85]"> · {it.k}/{it.purchase.installments}</span>}
                    <span className="block text-[11px] text-[#5c5c58]">
                      {shortDate(it.purchase.date)} · {it.purchase.category}
                    </span>
                  </span>
                  <span className="tabular-nums">{fmt(it.amount)}</span>
                  <button
                    type="button"
                    aria-label={`Excluir compra ${it.purchase.description}`}
                    className="text-[#8a8a85] hover:text-[#ff6b5a]"
                    onClick={() =>
                      confirm(
                        it.purchase.installments > 1 ? `Excluir a compra "${it.purchase.description}" e todas as ${it.purchase.installments} parcelas?` : `Excluir a compra "${it.purchase.description}"?`,
                        () => setPurchases((l) => l.filter((x) => x.id !== it.purchase.id))
                      )
                    }
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : (
        <p className="mt-3 text-sm text-[#8a8a85]">Nenhuma fatura neste mês.</p>
      )}
      <InvoiceHistory invs={invs} onPick={setMonth} />
      {node}
    </div>
  );
}

function InvoiceHistory({ invs, onPick }: { invs: CardInvoice[]; onPick: (m: string) => void }) {
  const past = useMemo(() => invs.filter((i) => i.month < monthKey(todayIso())).reverse(), [invs]);
  if (!past.length) return null;
  return (
    <div className="mt-3">
      <p className={lbl}>Faturas anteriores</p>
      <ul className="flex flex-wrap gap-1.5">
        {past.map((i) => (
          <li key={i.month}>
            <button type="button" onClick={() => onPick(i.month)} className="rounded-full border border-[#2c2c2c] px-3 py-1 text-xs hover:bg-[#1c1c1c]">
              <span className="capitalize">{mesNome(i.month)}</span> · {fmt(i.amount)} · <span style={{ color: C[ST[i.status].tone] }}>{ST[i.status].label}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function CardForm({ card, onSave, onCancel }: { card?: Card; onSave: (c: Card) => void; onCancel: () => void }) {
  const [name, setName] = useState(card?.name ?? "");
  const [bank, setBank] = useState<BankId>(card?.bank ?? "nubank");
  const [last4, setLast4] = useState(card?.last4 ?? "");
  const [limit, setLimit] = useState(card ? moneyStr(card.limit) : "");
  const [closeDay, setClose] = useState(String(card?.closeDay ?? 3));
  const [dueDay, setDue] = useState(String(card?.dueDay ?? 10));
  const [err, setErr] = useState("");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const l = parseMoney(limit, true);
    const c = Number(closeDay);
    const d = Number(dueDay);
    if (!name.trim()) return setErr("Dê um nome ao cartão.");
    if (l === null) return setErr("Informe o limite.");
    if (!(c >= 1 && c <= 31 && d >= 1 && d <= 31)) return setErr("Dias de fechamento e vencimento entre 1 e 31.");
    onSave({ id: card?.id ?? Date.now(), name: name.trim(), bank, last4: last4.replace(/\D/g, "").slice(-4) || undefined, limit: l, closeDay: c, dueDay: d });
  };
  return (
    <form onSubmit={submit} className="mt-4 grid gap-3 rounded-2xl border border-dashed border-[#3a3a3a] bg-[#0b0b0b] p-4 sm:grid-cols-3 lg:grid-cols-6" aria-label={card ? "Editar cartão" : "Novo cartão"}>
      <label className="sm:col-span-2">
        <span className={lbl}>Nome do cartão</span>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Nubank roxinho" className={inp} autoFocus />
      </label>
      <label>
        <span className={lbl}>Instituição</span>
        <select value={bank} onChange={(e) => setBank(e.target.value as BankId)} className={inp}>
          {(Object.keys(BANKS) as BankId[]).map((b) => (
            <option key={b} value={b}>
              {BANKS[b].name}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span className={lbl}>Final</span>
        <input value={last4} onChange={(e) => setLast4(e.target.value)} inputMode="numeric" placeholder="1234" className={inp} />
      </label>
      <label>
        <span className={lbl}>Limite total</span>
        <input value={limit} onChange={(e) => setLimit(e.target.value)} inputMode="decimal" className={inp} />
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label>
          <span className={lbl}>Fecha dia</span>
          <input value={closeDay} onChange={(e) => setClose(e.target.value)} inputMode="numeric" className={inp} />
        </label>
        <label>
          <span className={lbl}>Vence dia</span>
          <input value={dueDay} onChange={(e) => setDue(e.target.value)} inputMode="numeric" className={inp} />
        </label>
      </div>
      {err && (
        <p role="alert" className="text-sm text-[#ff8b7d] sm:col-span-3 lg:col-span-6">
          {err}
        </p>
      )}
      <div className="flex justify-end gap-2 sm:col-span-3 lg:col-span-6">
        <Btn onClick={onCancel}>Cancelar</Btn>
        <Btn kind="primary" type="submit">
          <Check /> Salvar cartão
        </Btn>
      </div>
    </form>
  );
}

function PurchaseForm({ card, onSave, onCancel }: { card: Card; onSave: (p: Purchase) => void; onCancel: () => void }) {
  const [desc, setDesc] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayIso());
  const [n, setN] = useState("1");
  const [category, setCategory] = useState("Compras");
  const [err, setErr] = useState("");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const v = parseMoney(amount);
    const k = Math.round(Number(n));
    if (!desc.trim() || v === null) return setErr("Informe a descrição e o valor total da compra.");
    if (!(k >= 1 && k <= 48)) return setErr("Parcelas entre 1 e 48.");
    onSave({ id: Date.now(), cardId: card.id, date, description: desc.trim(), amount: v, installments: k, category });
  };
  const v = parseMoney(amount);
  const k = Math.max(1, Math.round(Number(n)) || 1);
  return (
    <form onSubmit={submit} className="mt-3 grid gap-3 rounded-xl border border-dashed border-[#3a3a3a] bg-[#0b0b0b] p-3 sm:grid-cols-2 lg:grid-cols-6" aria-label="Nova compra no cartão">
      <label className="sm:col-span-2">
        <span className={lbl}>Descrição</span>
        <input value={desc} onChange={(e) => setDesc(e.target.value)} className={inp} autoFocus />
      </label>
      <label>
        <span className={lbl}>Valor total</span>
        <input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" className={inp} />
      </label>
      <label>
        <span className={lbl}>Data</span>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inp} />
      </label>
      <label>
        <span className={lbl}>Parcelas</span>
        <input value={n} onChange={(e) => setN(e.target.value)} inputMode="numeric" className={inp} />
      </label>
      <label>
        <span className={lbl}>Categoria</span>
        <select value={category} onChange={(e) => setCategory(e.target.value)} className={inp}>
          {EXPENSE_CATS.filter((c) => c !== "Cartão").map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
      <p className="text-xs text-[#8a8a85] sm:col-span-2 lg:col-span-6">
        {v ? `${k}x de ${fmt(sum([v / k], (x) => x))} · 1ª parcela na fatura de ${mesNome(purchaseInvoiceMonth(card, date))}.` : "A compra entra na fatura conforme o dia de fechamento."}
      </p>
      {err && (
        <p role="alert" className="text-sm text-[#ff8b7d] sm:col-span-2 lg:col-span-6">
          {err}
        </p>
      )}
      <div className="flex justify-end gap-2 sm:col-span-2 lg:col-span-6">
        <Btn onClick={onCancel}>Cancelar</Btn>
        <Btn kind="primary" type="submit">
          <Check /> Lançar
        </Btn>
      </div>
    </form>
  );
}
