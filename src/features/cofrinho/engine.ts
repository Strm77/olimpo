/**
 * Motor financeiro do Cofrinho — cálculos puros, sem estado.
 *
 * Regra de ouro: cada saída de dinheiro tem UMA fonte só.
 *  - conta paga ............ Bill.paidAt (contas, parcelas de dívida, assinaturas no débito, faturas em PDF)
 *  - despesa avulsa ........ Expense
 *  - antecipação de dívida . Prepayment (as parcelas antecipadas deixam de ser contas)
 *  - fatura de cartão ...... CardPayment (as compras só servem para categoria e limite; não saem do saldo)
 *  - meta .................. Deposit (positivo sai do saldo, negativo volta)
 * Receitas entram por Income. Ocorrências de recorrência são "virtuais" até serem pagas/confirmadas.
 */
import {
  addMonths,
  antecipadas,
  billStatus,
  dayInMonth,
  daysUntil,
  debtBills,
  debtDue,
  debtParcel,
  fromIso,
  invoiceBill,
  monthKey,
  todayIso,
  toIso,
  type Bill,
  type BillType,
  type Card,
  type CardPayment,
  type CofrinhoConfig,
  type Debt,
  type Deposit,
  type Expense,
  type Goal,
  type Income,
  type Invoice,
  type Purchase,
  type Series,
  type Subscription,
} from "./data";

export const round2 = (n: number) => Math.round(n * 100) / 100;
export const sum = <T,>(l: T[], f: (x: T) => number) => round2(l.reduce((a, x) => a + f(x), 0));
export const endOfMonth = (key: string) => dayInMonth(key, 31);
const addDays = (iso: string, n: number) => {
  const d = fromIso(iso);
  d.setDate(d.getDate() + n);
  return toIso(d);
};

/* ======================= categorias ======================= */
export const EXPENSE_CATS = ["Moradia", "Alimentação", "Transporte", "Saúde", "Educação", "Lazer", "Compras", "Dívidas", "Cartão", "Assinaturas", "Impostos", "Outros"] as const;
export const INCOME_CATS = ["Salário", "Freelance", "Serviços", "Rendimentos", "Outras receitas"] as const;
export const CAT_COLOR: Record<string, string> = {
  Moradia: "#6aa8ff",
  Alimentação: "#ff9ccf",
  Transporte: "#4fd1c5",
  Saúde: "#4be38d",
  Educação: "#9b8cff",
  Lazer: "#ff8ad8",
  Compras: "#ff9a52",
  Dívidas: "#ff6b5a",
  Cartão: "#c7c7c2",
  Assinaturas: "#b18cff",
  Impostos: "#e6b35a",
  Outros: "#8a8a85",
  Mercado: "#ff9ccf",
  Viagem: "#f5b301",
};
const BILL_CAT: Record<BillType, string> = {
  moradia: "Moradia",
  energia: "Moradia",
  agua: "Moradia",
  internet: "Moradia",
  telefone: "Moradia",
  cartao: "Cartão",
  saude: "Saúde",
  educacao: "Educação",
  seguro: "Outros",
  impostos: "Impostos",
  transporte: "Transporte",
  divida: "Dívidas",
  outros: "Outros",
};
export const billCat = (b: Bill) => (b.subId ? "Assinaturas" : BILL_CAT[b.type] ?? "Outros");
export const incomeCat = (i: Income) => i.category ?? (i.source === "shark" ? "Serviços" : "Outras receitas");

/* ======================= recorrências ======================= */
/** data da k-ésima ocorrência (1..n) de uma série */
export function occDate(s: Pick<Series, "start" | "freq">, k: number) {
  if (s.freq === "semanal") return addDays(s.start, 7 * (k - 1));
  const day = Number(s.start.slice(8, 10));
  const months = s.freq === "anual" ? 12 * (k - 1) : k - 1;
  return dayInMonth(addMonths(monthKey(s.start), months), day);
}
/** ocorrências até `until` (inclusive), respeitando quantidade e encerramento */
export function occurrences(s: Series, until: string) {
  const out: { k: number; date: string }[] = [];
  for (let k = 1; k <= (s.count ?? 5000); k++) {
    const date = occDate(s, k);
    if (date > until || (s.endedAt && date > s.endedAt)) break;
    out.push({ k, date });
  }
  return out;
}
export const seriesLabel = (s: Series, k: number) => (s.parcelada && s.count ? `${s.name} (${k}/${s.count})` : s.name);
const seriesBillId = (sid: number, k: number) => -(3e12 + sid * 1000 + k);

/** contas virtuais das séries de despesa ainda não gravadas */
export function seriesBills(series: Series[], stored: Bill[], until: string): Bill[] {
  const done = new Set(stored.filter((b) => b.seriesId).map((b) => `${b.seriesId}:${b.occurrence}`));
  /* conta avulsa com o mesmo nome no mesmo mês (ex.: cópias antigas de "repetir 12 meses") já cobre a ocorrência */
  const loose = new Set(stored.filter((b) => !b.seriesId).map((b) => `${b.name.trim().toLowerCase()}|${monthKey(b.due)}`));
  return series
    .filter((s) => s.kind === "despesa")
    .flatMap((s) =>
      occurrences(s, until)
        .filter((o) => !done.has(`${s.id}:${o.k}`) && !loose.has(`${seriesLabel(s, o.k).trim().toLowerCase()}|${monthKey(o.date)}`))
        .map<Bill>((o) => ({
          id: seriesBillId(s.id, o.k),
          name: seriesLabel(s, o.k),
          type: s.type,
          due: o.date,
          amount: s.amount,
          method: s.method,
          notes: s.notes,
          seriesId: s.id,
          occurrence: o.k,
          virtual: true,
        }))
    );
}
/** receitas previstas (virtuais) das séries de receita ainda não confirmadas */
export function seriesIncomes(series: Series[], stored: Income[], until: string): (Income & { virtual: true })[] {
  const done = new Set(stored.filter((i) => i.seriesId).map((i) => `${i.seriesId}:${i.occurrence}`));
  /* receita já lançada à mão com a mesma descrição no mesmo mês não vira "prevista" de novo */
  const loose = new Set(stored.filter((i) => !i.seriesId).map((i) => `${i.description.trim().toLowerCase()}|${monthKey(i.date)}`));
  return series
    .filter((s) => s.kind === "receita")
    .flatMap((s) =>
      occurrences(s, until)
        .filter((o) => !done.has(`${s.id}:${o.k}`) && !loose.has(`${s.name.trim().toLowerCase()}|${monthKey(o.date)}`))
        .map((o) => ({
          id: -(4e12 + s.id * 1000 + o.k),
          description: seriesLabel(s, o.k),
          amount: s.amount,
          date: o.date,
          category: s.category,
          method: s.method,
          seriesId: s.id,
          occurrence: o.k,
          virtual: true as const,
        }))
    );
}

/* ======================= assinaturas ======================= */
export const subActive = (s: Subscription) => (s.status ?? "ativa") === "ativa";
export const subPerMonth = (s: Pick<Subscription, "amount" | "cycle">) => (s.cycle === "mensal" ? s.amount : s.amount / 12);
/** datas de cobrança de uma assinatura entre `from` e `until` */
export function subCharges(s: Subscription, from: string, until: string) {
  if (!subActive(s)) return [];
  const day = s.chargeDay ?? (s.start ? Number(s.start.slice(8, 10)) : 10);
  const first = s.start ?? dayInMonth(monthKey(from), day);
  const out: string[] = [];
  for (let k = 0; k < 400; k++) {
    const date = dayInMonth(addMonths(monthKey(first), s.cycle === "anual" ? 12 * k : k), day);
    if (date > until) break;
    if (date >= from && date >= first) out.push(date);
  }
  return out;
}
export const nextCharge = (s: Subscription, today = todayIso()) => subCharges(s, today, addMonths(monthKey(today), 13) + "-31")[0];
/** assinaturas no débito viram contas a pagar (virtuais até pagar) */
export function subBills(subs: Subscription[], stored: Bill[], until: string): Bill[] {
  const done = new Set(stored.filter((b) => b.subId).map((b) => `${b.subId}:${b.due}`));
  return subs
    .filter((s) => s.card === "debito" && subActive(s))
    .flatMap((s) =>
      subCharges(s, s.start ?? s.statusAt ?? todayIso().slice(0, 8) + "01", until)
        .filter((d) => !done.has(`${s.id}:${d}`))
        .map<Bill>((d) => ({ id: -(5e12 + s.id * 10000 + Number(d.replace(/-/g, "").slice(2))), name: s.name, type: "outros", due: d, amount: s.amount, subId: s.id, virtual: true }))
    );
}

/* ======================= cartões e compras ======================= */
/** mês (AAAA-MM) do vencimento da fatura em que cai a parcela `k` (1..n) de uma compra */
export function purchaseInvoiceMonth(card: Pick<Card, "closeDay" | "dueDay">, date: string, k = 1) {
  const day = Number(date.slice(8, 10));
  let closeMonth = monthKey(date);
  if (day > card.closeDay) closeMonth = addMonths(closeMonth, 1); // depois do fechamento: próxima fatura
  const dueMonth = card.dueDay > card.closeDay ? closeMonth : addMonths(closeMonth, 1);
  return addMonths(dueMonth, k - 1);
}
export interface CardInvoice {
  card: Card;
  month: string;
  due: string;
  items: { purchase: Purchase; k: number; amount: number }[];
  amount: number;
  paid: number;
  remaining: number;
  payments: CardPayment[];
  status: "paga" | "aberta" | "atrasada" | "vencendo" | "futura" | "parcial";
}
export function cardInvoices(card: Card, purchases: Purchase[], payments: CardPayment[]): CardInvoice[] {
  const map = new Map<string, CardInvoice["items"]>();
  for (const p of purchases.filter((x) => x.cardId === card.id)) {
    const n = Math.max(1, p.installments);
    const base = round2(Math.floor((p.amount / n) * 100) / 100);
    for (let k = 1; k <= n; k++) {
      const m = purchaseInvoiceMonth(card, p.date, k);
      const amount = k === n ? round2(p.amount - base * (n - 1)) : base; // centavos na última parcela
      map.set(m, [...(map.get(m) ?? []), { purchase: p, k, amount }]);
    }
  }
  for (const pay of payments.filter((x) => x.cardId === card.id)) if (!map.has(pay.month)) map.set(pay.month, []);
  const today = todayIso();
  return [...map.entries()]
    .map(([month, items]) => {
      const due = dayInMonth(month, card.dueDay);
      const pays = payments.filter((x) => x.cardId === card.id && x.month === month);
      const amount = sum(items, (i) => i.amount);
      const paid = sum(pays, (p) => p.amount);
      const remaining = round2(Math.max(0, amount - paid));
      const closed = dayInMonth(card.dueDay > card.closeDay ? month : addMonths(month, -1), card.closeDay) < today;
      const st = billStatus({ due });
      const status: CardInvoice["status"] =
        amount > 0 && remaining <= 0 ? "paga" : paid > 0 ? "parcial" : !closed ? "futura" : st === "atrasada" ? "atrasada" : st === "vencendo" ? "vencendo" : "aberta";
      return { card, month, due, items, amount, paid, remaining, payments: pays, status };
    })
    .sort((a, b) => (a.month < b.month ? -1 : 1));
}
/** fatura de cartão como conta (só para listas/calendário; o pagamento sai pelo CardPayment) */
export const cardInvoiceBill = (inv: CardInvoice): Bill => ({
  id: -(2e12 + inv.card.id * 10000 + Number(inv.month.replace("-", "").slice(2))),
  name: `Fatura ${inv.card.name}`,
  type: "cartao",
  due: inv.due,
  amount: inv.remaining > 0 ? inv.remaining : inv.amount,
  paidAt: inv.status === "paga" ? inv.payments.map((p) => p.date).sort().at(-1) : undefined,
  cardId: inv.card.id,
  cardMonth: inv.month,
});
export const limitUsed = (invs: CardInvoice[]) => sum(invs, (i) => i.remaining);

/* ======================= dívidas ======================= */
export function debtInfo(d: Debt, today = todayIso()) {
  const parcel = debtParcel(d);
  const ant = antecipadas(d);
  const paidN = Object.keys(d.paid).length;
  const prepaid = sum(d.prepayments ?? [], (p) => p.paid);
  const totalPaid = round2(Math.min(d.total, paidN * parcel) + prepaid);
  const settledN = paidN + ant.size;
  const balance = round2(Math.max(0, d.total - Math.min(d.total, settledN * parcel)));
  const open = Array.from({ length: d.installments }, (_, i) => i + 1).filter((k) => !d.paid[k] && !ant.has(k));
  const next = open[0];
  const last = open.at(-1);
  return {
    parcel,
    paidN,
    antN: ant.size,
    settledN,
    remainingN: open.length,
    totalPaid,
    balance,
    pct: d.total ? Math.round((Math.min(d.total, settledN * parcel) / d.total) * 100) : 0,
    next: next ? { k: next, due: debtDue(d, next), late: debtDue(d, next) < today } : null,
    payoff: last ? debtDue(d, last) : null,
    open,
    done: open.length === 0,
  };
}
/** saldo devedor de uma dívida ao fim de uma data (pelas datas reais de pagamento) */
export function debtBalanceAt(d: Debt, date: string) {
  const parcel = debtParcel(d);
  if (`${d.start}-01` > date) return 0;
  const paid = Object.values(d.paid).filter((x) => x <= date).length;
  const ant = (d.prepayments ?? []).filter((p) => p.date <= date).reduce((a, p) => a + p.parcels.length, 0);
  return round2(Math.max(0, d.total - Math.min(d.total, (paid + ant) * parcel)));
}

/* ======================= livro-caixa ======================= */
export interface Ledger {
  bills: Bill[]; // todas as contas (gravadas + virtuais + dívidas + faturas)
  incomes: Income[]; // só as reais (gravadas + Shark)
  expected: Income[]; // receitas previstas (virtuais)
  expenses: Expense[];
  deposits: Deposit[];
  debts: Debt[];
  cardPayments: CardPayment[];
  cardInvs: CardInvoice[];
  subscriptions: Subscription[];
  config: CofrinhoConfig;
  goals: Goal[];
  invoices: Invoice[];
}
export type FlowKind = "receita" | "conta" | "despesa" | "antecipacao" | "fatura" | "meta";
export interface Flow {
  key: string;
  date: string;
  amount: number; // + entra, − sai
  kind: FlowKind;
  label: string;
  category: string;
  ref: { tab: "movimentacoes" | "contas" | "dividas" | "metas"; id?: number };
}
const live = (b: Bill) => !b.canceledAt;
/** assinaturas já vêm dentro das faturas dos cartões: não contam como conta a pagar (evita duplicidade) */
export const isSubBill = (b: Pick<Bill, "subId">) => !!b.subId;
const conta = (b: Bill) => live(b) && !isSubBill(b);

/** todos os movimentos de dinheiro realizados (sem duplicar nada) */
export function flows(l: Ledger): Flow[] {
  const out: Flow[] = [];
  for (const i of l.incomes) out.push({ key: `r${i.id}`, date: i.date, amount: i.amount, kind: "receita", label: i.description, category: incomeCat(i), ref: { tab: "movimentacoes", id: i.id } });
  for (const b of l.bills)
    if (b.paidAt && live(b) && !b.cardId)
      out.push({ key: `c${b.id}`, date: b.paidAt, amount: -b.amount, kind: "conta", label: b.name, category: billCat(b), ref: { tab: b.debtId ? "dividas" : "contas", id: b.debtId ?? b.id } });
  for (const e of l.expenses) out.push({ key: `d${e.id}`, date: e.date, amount: -e.amount, kind: "despesa", label: e.description, category: e.category, ref: { tab: "movimentacoes", id: e.id } });
  for (const d of l.debts)
    for (const p of d.prepayments ?? [])
      out.push({ key: `a${p.id}`, date: p.date, amount: -p.paid, kind: "antecipacao", label: `Antecipação · ${d.name} (${p.parcels.length} parcela${p.parcels.length > 1 ? "s" : ""})`, category: "Dívidas", ref: { tab: "dividas", id: d.id } });
  for (const p of l.cardPayments) {
    const inv = l.cardInvs.find((i) => i.card.id === p.cardId && i.month === p.month);
    out.push({ key: `f${p.id}`, date: p.date, amount: -p.amount, kind: "fatura", label: `Pagamento fatura ${inv?.card.name ?? "cartão"}`, category: "Cartão", ref: { tab: "contas", id: p.cardId } });
  }
  for (const d of l.deposits) {
    const g = l.goals.find((x) => x.id === d.goalId);
    out.push({ key: `m${d.id}`, date: d.date, amount: -d.amount, kind: "meta", label: `${d.amount >= 0 ? "Guardado em" : "Retirado de"} ${g?.name ?? "meta"}`, category: "Metas", ref: { tab: "metas", id: d.goalId } });
  }
  return out.sort((a, b) => (a.date < b.date ? 1 : -1));
}

/** saldo ao fim de uma data: saldo de referência (se houver) + movimentos depois dele */
export function balanceAt(l: Ledger, fl: Flow[], date: string) {
  const ref = l.config.saldoRef;
  if (ref && ref.data <= date) return round2(ref.valor + sum(fl.filter((f) => f.date > ref.data && f.date <= date), (f) => f.amount));
  if (ref) return round2(ref.valor - sum(fl.filter((f) => f.date > date && f.date <= ref.data), (f) => f.amount));
  return sum(fl.filter((f) => f.date <= date), (f) => f.amount);
}

/** números de um mês */
export function monthSummary(l: Ledger, fl: Flow[], month: string, today = todayIso()) {
  const inMonth = fl.filter((f) => monthKey(f.date) === month);
  const receitas = sum(inMonth.filter((f) => f.amount > 0 && f.kind === "receita"), (f) => f.amount);
  const despesas = -sum(inMonth.filter((f) => f.amount < 0 && f.kind !== "meta"), (f) => f.amount) || 0;
  const guardado = -sum(inMonth.filter((f) => f.kind === "meta"), (f) => f.amount) || 0;
  const pend = l.bills.filter((b) => conta(b) && !b.paidAt && monthKey(b.due) === month);
  const pendentes = sum(pend, (b) => b.amount);
  const vencidas = l.bills.filter((b) => conta(b) && !b.paidAt && b.due < today);
  const previstas = sum(
    l.expected.filter((i) => monthKey(i.date) === month),
    (i) => i.amount
  );
  /* do mês: contas com vencimento no mês (pagas, atrasadas) e atrasos de meses anteriores */
  const doMes = l.bills.filter((b) => conta(b) && monthKey(b.due) === month);
  const pagasMes = doMes.filter((b) => b.paidAt);
  const vencMes = pend.filter((b) => b.due < today);
  const vencAntes = vencidas.filter((b) => monthKey(b.due) < month);
  return {
    receitas, despesas, guardado, resultado: round2(receitas - despesas), pendentes, pendCount: pend.length,
    vencidas: sum(vencidas, (b) => b.amount), vencCount: vencidas.length, previstas,
    contasMes: doMes.length, pagasMes: pagasMes.length, pagasMesValor: sum(pagasMes, (b) => b.amount), totalMesValor: sum(doMes, (b) => b.amount),
    vencMes: sum(vencMes, (b) => b.amount), vencMesCount: vencMes.length, vencAntes: sum(vencAntes, (b) => b.amount), vencAntesCount: vencAntes.length,
  };
}

/** série mensal (gráfico de evolução) */
export function monthlySeries(l: Ledger, fl: Flow[], from: string, to: string) {
  const out: { month: string; receitas: number; despesas: number; resultado: number; saldo: number }[] = [];
  for (let m = from; m <= to; m = addMonths(m, 1)) {
    const s = monthSummary(l, fl, m);
    out.push({ month: m, receitas: s.receitas, despesas: s.despesas, resultado: s.resultado, saldo: balanceAt(l, fl, endOfMonth(m)) });
  }
  return out;
}

/** previsão dos próximos meses a partir do saldo atual (sem inventar valores) */
export function forecast(l: Ledger, fl: Flow[], months: number, today = todayIso()) {
  const cur = monthKey(today);
  let saldo = balanceAt(l, fl, today);
  const out: { month: string; receitas: number; compromissos: number; contas: number; dividas: number; cartoes: number; assinaturas: number; saldo: number; semReceita: boolean }[] = [];
  for (let i = 0; i < months; i++) {
    const m = addMonths(cur, i);
    const end = endOfMonth(m);
    const open = l.bills.filter((b) => live(b) && !b.paidAt && (monthKey(b.due) === m || (i === 0 && b.due < `${m}-01`)));
    const dividas = sum(open.filter((b) => b.debtId), (b) => b.amount);
    const cartoesInv = sum(open.filter((b) => b.cardId || b.invoiceId), (b) => b.amount);
    const assinaturasDeb = sum(open.filter((b) => b.subId), (b) => b.amount);
    const contas = round2(sum(open, (b) => b.amount) - dividas - cartoesInv - assinaturasDeb);
    /* assinaturas no cartão só entram em meses sem fatura lançada para não contar duas vezes */
    const hasInvoice = (key: string) =>
      l.invoices.some((iv) => `${iv.bank}:${iv.last4}` === key && monthKey(iv.due) === m) || l.cardInvs.some((ci) => ci.month === m && ci.amount > 0);
    const subsCard = i === 0 ? 0 : sum(l.subscriptions.filter((s) => s.card !== "debito" && subActive(s) && !hasInvoice(s.card)), (s) => subCharges(s, `${m}-01`, end).length * s.amount);
    const receitas = round2(
      sum(l.incomes.filter((x) => monthKey(x.date) === m && x.date > today), (x) => x.amount) + sum(l.expected.filter((x) => monthKey(x.date) === m), (x) => x.amount)
    );
    const compromissos = round2(contas + dividas + cartoesInv + assinaturasDeb + subsCard);
    saldo = round2(saldo + receitas - compromissos);
    out.push({ month: m, receitas, compromissos, contas, dividas, cartoes: cartoesInv, assinaturas: round2(assinaturasDeb + subsCard), saldo, semReceita: receitas === 0 && i > 0 });
  }
  return out;
}

/* ======================= calendário ======================= */
export type CalKind = "pago" | "pendente" | "vencendo" | "atrasado" | "receita" | "recebido";
export interface CalItem {
  date: string;
  label: string;
  amount: number;
  kind: CalKind;
  tab: Flow["ref"]["tab"];
}
export function calendarItems(l: Ledger, month: string): CalItem[] {
  const items: CalItem[] = [];
  for (const b of l.bills.filter((x) => live(x) && monthKey(x.due) === month)) {
    const st = billStatus(b);
    items.push({ date: b.due, label: b.name, amount: b.amount, kind: st === "paga" ? "pago" : st === "atrasada" ? "atrasado" : st === "vencendo" ? "vencendo" : "pendente", tab: b.debtId ? "dividas" : "contas" });
  }
  for (const i of l.incomes.filter((x) => monthKey(x.date) === month)) items.push({ date: i.date, label: i.description, amount: i.amount, kind: i.date > todayIso() ? "receita" : "recebido", tab: "movimentacoes" });
  for (const i of l.expected.filter((x) => monthKey(x.date) === month)) items.push({ date: i.date, label: `${i.description} (prevista)`, amount: i.amount, kind: "receita", tab: "movimentacoes" });
  for (const s of l.subscriptions.filter((x) => x.card !== "debito"))
    for (const d of subCharges(s, `${month}-01`, endOfMonth(month))) items.push({ date: d, label: `${s.name} (no cartão)`, amount: s.amount, kind: d < todayIso() ? "pago" : "pendente", tab: "contas" });
  return items.sort((a, b) => (a.date < b.date ? -1 : 1));
}

/* ======================= insights ======================= */
export interface Insight {
  id: string;
  tone: "info" | "bom" | "atencao" | "critico";
  text: string;
  tab: Flow["ref"]["tab"] | "painel";
}
export function categoryTotals(fl: Flow[], month: string) {
  const map = new Map<string, number>();
  for (const f of fl.filter((x) => x.amount < 0 && x.kind !== "meta" && monthKey(x.date) === month)) map.set(f.category, round2((map.get(f.category) ?? 0) - f.amount));
  return [...map.entries()].map(([category, value]) => ({ category, value })).sort((a, b) => b.value - a.value);
}
export function insights(l: Ledger, fl: Flow[], today = todayIso()): Insight[] {
  const out: Insight[] = [];
  const cur = monthKey(today);
  const prev = addMonths(cur, -1);
  const catsCur = categoryTotals(fl, cur);
  const catsPrev = new Map(categoryTotals(fl, prev).map((c) => [c.category, c.value]));
  if (catsCur[0]) out.push({ id: `top-${cur}`, tone: "info", text: `Sua maior despesa neste mês é ${catsCur[0].category}: ${fmt(catsCur[0].value)}.`, tab: "movimentacoes" });
  for (const c of catsCur) {
    const p = catsPrev.get(c.category) ?? 0;
    if (p > 0 && c.value - p >= 50 && c.value / p >= 1.2)
      out.push({ id: `sobe-${c.category}-${cur}`, tone: "atencao", text: `Seus gastos com ${c.category.toLowerCase()} subiram ${Math.round((c.value / p - 1) * 100)}% em relação ao mês passado (${fmt(p)} → ${fmt(c.value)}).`, tab: "movimentacoes" });
  }
  const week = addDays(today, 7);
  const soon = l.bills.filter((b) => live(b) && !b.paidAt && b.due >= today && b.due <= week);
  if (soon.length >= 3) out.push({ id: `semana-${today}`, tone: "atencao", text: `Você tem ${soon.length} compromissos nos próximos 7 dias, somando ${fmt(sum(soon, (b) => b.amount))}.`, tab: "contas" });
  const fc = forecast(l, fl, 3, today);
  const neg = fc.find((m) => m.saldo < 0);
  if (neg) out.push({ id: `neg-${neg.month}`, tone: "critico", text: `O saldo projetado para ${mesNome(neg.month)} fica negativo (${fmt(neg.saldo)}).`, tab: "painel" });
  const peak = forecast(l, fl, 6, today).reduce((a, m) => (m.compromissos > (a?.compromissos ?? 0) ? m : a), null as null | ReturnType<typeof forecast>[number]);
  if (peak && peak.compromissos > 0) out.push({ id: `pico-${peak.month}`, tone: "info", text: `${cap(mesNome(peak.month))} é o mês com mais compromissos nos próximos 6 meses: ${fmt(peak.compromissos)}.`, tab: "painel" });
  const debtNow = sum(l.debts, (d) => debtBalanceAt(d, today));
  const debt3 = sum(l.debts, (d) => debtBalanceAt(d, endOfMonth(addMonths(cur, -3))));
  if (debt3 > 0 && debtNow < debt3) out.push({ id: `div-${cur}`, tone: "bom", text: `Seu saldo devedor caiu ${fmt(debt3 - debtNow)} nos últimos 3 meses.`, tab: "dividas" });
  const saved = sum(l.deposits.filter((d) => monthKey(d.date) === cur), (d) => d.amount);
  if (saved > 0) out.push({ id: `meta-${cur}`, tone: "bom", text: `Você guardou ${fmt(saved)} nas metas neste mês.`, tab: "metas" });
  const recurring = l.bills.filter((b) => (b.seriesId || b.subId) && monthKey(b.due) === cur && live(b));
  if (recurring.length) out.push({ id: `rec-${cur}`, tone: "info", text: `${recurring.length} conta(s) recorrente(s) neste mês somam ${fmt(sum(recurring, (b) => b.amount))}.`, tab: "contas" });
  return out;
}

/* ======================= alertas ======================= */
export interface Alert {
  id: string;
  tone: "atencao" | "critico";
  text: string;
  tab: Flow["ref"]["tab"] | "painel" | "assinaturas";
}
export function alerts(l: Ledger, fl: Flow[], today = todayIso()): Alert[] {
  const a = l.config.alertas;
  const out: Alert[] = [];
  for (const b of l.bills.filter((x) => live(x) && !x.paidAt)) {
    const d = daysUntil(b.due);
    const lead = b.cardId || b.invoiceId ? a.faturas : b.debtId ? a.dividas : b.subId ? a.assinaturas : a.contas;
    const what = b.cardId || b.invoiceId ? "Fatura" : b.debtId ? "Parcela" : b.subId ? "Assinatura" : "Conta";
    if (d < 0) out.push({ id: `atr-${b.id}`, tone: "critico", text: `${what} atrasada: ${b.name} (${fmt(b.amount)}), venceu há ${-d} dia(s).`, tab: b.debtId ? "dividas" : "contas" });
    else if (d <= lead) out.push({ id: `vence-${b.id}-${b.due}`, tone: "atencao", text: `${what} ${d === 0 ? "vence hoje" : `vence em ${d} dia(s)`}: ${b.name} (${fmt(b.amount)}).`, tab: b.debtId ? "dividas" : "contas" });
  }
  for (const s of l.subscriptions.filter((x) => x.card !== "debito" && subActive(x))) {
    const n = nextCharge(s, today);
    if (n && daysUntil(n) <= a.assinaturas) out.push({ id: `sub-${s.id}-${n}`, tone: "atencao", text: `Assinatura ${s.name} será cobrada ${daysUntil(n) === 0 ? "hoje" : `em ${daysUntil(n)} dia(s)`} (${fmt(s.amount)}).`, tab: "assinaturas" });
  }
  for (const g of l.goals.filter((x) => x.deadline && x.saved < x.target)) {
    const d = daysUntil(g.deadline!);
    if (d >= 0 && d <= a.metas) out.push({ id: `meta-${g.id}-${g.deadline}`, tone: "atencao", text: `Meta ${g.name}: faltam ${fmt(g.target - g.saved)} e o prazo acaba em ${d} dia(s).`, tab: "metas" });
  }
  const neg = forecast(l, fl, 3, today).find((m) => m.saldo < 0);
  if (neg) out.push({ id: `proj-${neg.month}`, tone: "critico", text: `Projeção de saldo negativo em ${mesNome(neg.month)}: ${fmt(neg.saldo)}.`, tab: "painel" });
  return out;
}

/* ======================= metas ======================= */
export function goalInfo(g: Goal, deposits: Deposit[], today = todayIso()) {
  const restante = round2(Math.max(0, g.target - g.saved));
  const pct = g.target > 0 ? Math.min(100, Math.round((g.saved / g.target) * 100)) : 0;
  let mensal: number | null = null;
  let mesesPrazo: number | null = null;
  if (g.deadline && restante > 0) {
    const dm = (Number(g.deadline.slice(0, 4)) - Number(today.slice(0, 4))) * 12 + Number(g.deadline.slice(5, 7)) - Number(today.slice(5, 7));
    mesesPrazo = Math.max(1, dm);
    mensal = round2(restante / mesesPrazo);
  }
  const mine = deposits.filter((d) => d.goalId === g.id);
  /* ritmo: média dos últimos 3 meses com movimento */
  const byMonth = new Map<string, number>();
  for (const d of mine) byMonth.set(monthKey(d.date), round2((byMonth.get(monthKey(d.date)) ?? 0) + d.amount));
  const last3 = [0, 1, 2].map((i) => byMonth.get(addMonths(monthKey(today), -i)) ?? 0);
  const ritmo = round2(last3.reduce((a, b) => a + b, 0) / 3);
  const estimativa = restante > 0 && ritmo > 0 ? addMonths(monthKey(today), Math.ceil(restante / ritmo)) : null;
  return { restante, pct, mensal, mesesPrazo, ritmo, estimativa, byMonth, history: mine.sort((a, b) => (a.date < b.date ? 1 : -1)), atingida: g.saved >= g.target && g.target > 0 };
}

/* ======================= monta tudo ======================= */
export function buildBills(opts: { manual: Bill[]; invoices: Invoice[]; debts: Debt[]; series: Series[]; subs: Subscription[]; cardInvs: CardInvoice[]; horizon: string }) {
  const { manual, invoices, debts, series, cardInvs, horizon } = opts;
  return [
    /* pagamentos antigos de assinatura ficam no histórico; só os pendentes saem da lista */
    ...manual.filter((b) => !b.subId || b.paidAt),
    ...seriesBills(series, manual, horizon),
    /* assinaturas não viram contas a pagar: já estão embutidas nas faturas dos cartões (aba Assinaturas) */
    ...invoices.map(invoiceBill),
    ...debts.flatMap(debtBills),
    ...cardInvs.filter((i) => i.amount > 0).map(cardInvoiceBill),
  ];
}

/* ---------- formatação ---------- */
const brlF = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
export const fmt = (n: number) => brlF.format(n);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const mesNome = (m: string) => fromIso(`${m}-01`).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
export const mesCurto = (m: string) => fromIso(`${m}-01`).toLocaleDateString("pt-BR", { month: "short" }).replace(".", "");
export { addDays };

/* ======================= conferência dos dados (só avisa, não altera nada) ======================= */
export interface DataCheck {
  id: string;
  text: string;
  tab: Flow["ref"]["tab"];
}
export function dataChecks(l: Ledger, today = todayIso()): DataCheck[] {
  const out: DataCheck[] = [];
  /* conta avulsa de dívida paga no mesmo mês e pelo mesmo valor de uma parcela já marcada como paga */
  const parcels = l.bills.filter((b) => b.debtId && b.paidAt);
  for (const b of l.bills.filter((x) => !x.debtId && !x.canceledAt && x.paidAt && x.type === "divida")) {
    const twin = parcels.find((p) => monthKey(p.paidAt!) === monthKey(b.paidAt!) && Math.abs(p.amount - b.amount) < 0.05);
    if (twin)
      out.push({
        id: `dup-${b.id}-${twin.id}`,
        text: `Possível duplicidade: a conta "${b.name}" (${fmt(b.amount)}, paga em ${b.paidAt!.split("-").reverse().join("/")}) e a parcela "${twin.name}" pagas no mesmo mês. As duas saem do saldo.`,
        tab: "contas",
      });
  }
  /* parcelas marcadas como pagas com data no futuro */
  for (const d of l.debts) {
    const fut = Object.entries(d.paid).filter(([, date]) => date > today);
    if (fut.length)
      out.push({
        id: `fut-${d.id}-${fut.length}`,
        text: `A dívida "${d.name}" tem ${fut.length} parcela(s) marcada(s) como paga(s) com data futura (${fut.map(([k]) => k).join(", ")}). Elas contam como pagas no saldo devedor, mas só saem do saldo nas datas registradas.`,
        tab: "dividas",
      });
  }
  if (!l.config.saldoRef && (l.incomes.length || l.bills.some((b) => b.paidAt)))
    out.push({ id: "sem-ref", text: "O saldo atual é calculado só pelo que foi registrado aqui. Para ele bater com o banco, informe quanto você tem hoje no topo do Painel.", tab: "movimentacoes" });
  return out;
}
