import { useMemo, useState } from "react";
import { usePersisted } from "@/lib/storage";
import {
  DEFAULT_CONFIG,
  addMonths,
  cardKey,
  detectSubscription,
  monthKey,
  todayIso,
  type Bill,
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
import { buildBills, cardInvoices, endOfMonth, flows, round2, seriesIncomes, type CardInvoice, type Ledger } from "./engine";

export type CofrinhoTab = "painel" | "movimentacoes" | "contas" | "faturas" | "dividas" | "metas" | "assinaturas";

/** chaves gravadas do Cofrinho (as antigas continuam iguais; as novas só somam) */
export const COFRINHO_KEYS = [
  "cofrinho:contas",
  "cofrinho:dividas",
  "cofrinho:receitas",
  "cofrinho:metas",
  "cofrinho:depositos",
  "cofrinho:faturas",
  "cofrinho:assinaturas",
  "cofrinho:assinaturas-ignoradas",
  "cofrinho:despesas",
  "cofrinho:recorrentes",
  "cofrinho:cartoes",
  "cofrinho:compras",
  "cofrinho:pagamentos-fatura",
  "cofrinho:config",
  "cofrinho:alertas-lidos",
] as const;

const now = () => new Date().toISOString();
const newId = () => Date.now() + Math.floor(Math.random() * 1000);
const log = <T extends { history?: { at: string; what: string }[] }>(x: T, what: string): T => ({ ...x, history: [...(x.history ?? []), { at: now(), what }] });

/** Estado do Cofrinho. Fica no Dashboard (não se perde ao trocar de menu). */
export function useCofrinhoStore(external: Income[] = []) {
  const [month, setMonth] = useState(monthKey(todayIso()));
  const [tab, setTab] = useState<CofrinhoTab>("painel");
  const [manualBills, setManualBills] = usePersisted<Bill[]>("cofrinho:contas", []);
  const [debts, setDebts] = usePersisted<Debt[]>("cofrinho:dividas", []);
  const [ownIncomes, setIncomes] = usePersisted<Income[]>("cofrinho:receitas", []);
  const incomes = useMemo(() => [...ownIncomes, ...external], [ownIncomes, external]);
  const [goals, setGoals] = usePersisted<Goal[]>("cofrinho:metas", []);
  const [deposits, setDeposits] = usePersisted<Deposit[]>("cofrinho:depositos", []);
  const [invoices, setInvoices] = usePersisted<Invoice[]>("cofrinho:faturas", []);
  const [subscriptions, setSubscriptions] = usePersisted<Subscription[]>("cofrinho:assinaturas", []);
  const [ignoredSubs, setIgnoredSubs] = usePersisted<string[]>("cofrinho:assinaturas-ignoradas", []);
  const [expenses, setExpenses] = usePersisted<Expense[]>("cofrinho:despesas", []);
  const [series, setSeries] = usePersisted<Series[]>("cofrinho:recorrentes", []);
  const [cards, setCards] = usePersisted<Card[]>("cofrinho:cartoes", []);
  const [purchases, setPurchases] = usePersisted<Purchase[]>("cofrinho:compras", []);
  const [cardPayments, setCardPayments] = usePersisted<CardPayment[]>("cofrinho:pagamentos-fatura", []);
  const [configRaw, setConfig] = usePersisted<CofrinhoConfig>("cofrinho:config", DEFAULT_CONFIG);
  const config = useMemo<CofrinhoConfig>(() => ({ ...DEFAULT_CONFIG, ...configRaw, alertas: { ...DEFAULT_CONFIG.alertas, ...configRaw?.alertas } }), [configRaw]);
  const [readAlerts, setReadAlerts] = usePersisted<string[]>("cofrinho:alertas-lidos", []);

  const horizon = endOfMonth(addMonths(monthKey(todayIso()), 12));
  const cardInvs = useMemo<CardInvoice[]>(() => cards.flatMap((c) => cardInvoices(c, purchases, cardPayments)), [cards, purchases, cardPayments]);
  const bills = useMemo(
    () => buildBills({ manual: manualBills, invoices, debts, series, subs: subscriptions, cardInvs, horizon }),
    [manualBills, invoices, debts, series, subscriptions, cardInvs, horizon]
  );
  const expected = useMemo(() => seriesIncomes(series, ownIncomes, horizon), [series, ownIncomes, horizon]);
  const ledger = useMemo<Ledger>(
    () => ({ bills, incomes, expected, expenses, deposits, debts, cardPayments, cardInvs, subscriptions, config, goals, invoices }),
    [bills, incomes, expected, expenses, deposits, debts, cardPayments, cardInvs, subscriptions, config, goals, invoices]
  );
  const flowList = useMemo(() => flows(ledger), [ledger]);

  /* ---------- contas ---------- */
  /** grava uma conta: ocorrências virtuais viram registro próprio; parcela vai para a dívida; fatura PDF para a fatura */
  const saveBill = (bill: Bill, what = "Editada") => {
    if (bill.debtId && bill.installment) {
      const k = bill.installment;
      setDebts((list) =>
        list.map((d) => {
          if (d.id !== bill.debtId) return d;
          const paid = { ...d.paid };
          if (bill.paidAt) paid[k] = bill.paidAt;
          else delete paid[k];
          return log({ ...d, paid }, bill.paidAt ? `Parcela ${k} paga em ${bill.paidAt}` : `Pagamento da parcela ${k} desfeito`);
        })
      );
    } else if (bill.invoiceId) {
      setInvoices((list) => list.map((i) => (i.id === bill.invoiceId ? { ...i, due: bill.due, total: bill.amount, paidAt: bill.paidAt } : i)));
    } else if (bill.cardId) {
      return; // fatura de cartão: paga-se pelo cartão (registrarPagamentoFatura)
    } else if (bill.virtual) {
      const { virtual: _v, ...rest } = bill;
      setManualBills((list) => [...list, log({ ...rest, id: newId() }, what)]);
    } else {
      setManualBills((list) => (list.some((b) => b.id === bill.id) ? list.map((b) => (b.id === bill.id ? log(bill, what) : b)) : [...list, log(bill, "Cadastrada")]));
    }
  };
  /** paga uma conta (não paga duas vezes) */
  const payBill = (bill: Bill, date: string) => {
    if (bill.paidAt) return false;
    if (bill.cardId && bill.cardMonth) {
      const inv = cardInvs.find((i) => i.card.id === bill.cardId && i.month === bill.cardMonth);
      if (!inv || inv.remaining <= 0) return false;
      setCardPayments((l) => [...l, { id: newId(), cardId: inv.card.id, month: inv.month, date, amount: inv.remaining }]);
      return true;
    }
    if (!bill.virtual && !bill.debtId && !bill.invoiceId && manualBills.find((b) => b.id === bill.id)?.paidAt) return false;
    saveBill({ ...bill, paidAt: date }, `Paga em ${date}`);
    return true;
  };
  const unpayBill = (bill: Bill) => {
    if (!bill.paidAt) return;
    if (bill.cardId && bill.cardMonth) {
      setCardPayments((l) => l.filter((p) => !(p.cardId === bill.cardId && p.month === bill.cardMonth)));
      return;
    }
    saveBill({ ...bill, paidAt: undefined }, "Pagamento desfeito");
  };
  /** exclui conta cadastrada; ocorrência de recorrência é "pulada" (fica no histórico como cancelada) */
  const deleteBill = (bill: Bill) => {
    if (bill.debtId || bill.cardId) return false; // gerencie na dívida / no cartão
    if (bill.invoiceId) setInvoices((list) => list.filter((i) => i.id !== bill.invoiceId));
    else if (bill.virtual || bill.seriesId || bill.subId) saveBill({ ...bill, canceledAt: todayIso() }, "Ocorrência cancelada");
    else setManualBills((list) => list.filter((b) => b.id !== bill.id));
    return true;
  };
  const restoreBill = (bill: Bill) => saveBill({ ...bill, canceledAt: undefined }, "Restaurada");

  /* ---------- recorrências ---------- */
  const saveSeries = (s: Series) => setSeries((l) => (l.some((x) => x.id === s.id) ? l.map((x) => (x.id === s.id ? s : x)) : [...l, s]));
  const endSeries = (id: number, date = todayIso()) => setSeries((l) => l.map((s) => (s.id === id ? { ...s, endedAt: date } : s)));

  /* ---------- receitas previstas ---------- */
  const confirmIncome = (i: Income & { virtual?: boolean }, date = i.date, amount = i.amount) => {
    const { virtual: _v, ...rest } = i;
    setIncomes((l) => [...l, { ...rest, id: newId(), date, amount }]);
  };

  /* ---------- cartões ---------- */
  const addCardPayment = (cardId: number, month: string, amount: number, date: string) => {
    const inv = cardInvs.find((i) => i.card.id === cardId && i.month === month);
    const max = inv ? inv.remaining : 0;
    const v = round2(Math.min(amount, max));
    if (v <= 0) return false;
    setCardPayments((l) => [...l, { id: newId(), cardId, month, date, amount: v }]);
    return true;
  };

  /* ---------- metas ---------- */
  const moveGoal = (goalId: number, amount: number, date: string, description?: string) => {
    const g = goals.find((x) => x.id === goalId);
    if (!g || !amount) return false;
    if (amount < 0 && -amount > g.saved) return false; // não retira mais do que tem
    setGoals((l) => l.map((x) => (x.id === goalId ? { ...x, saved: round2(x.saved + amount) } : x)));
    setDeposits((l) => [...l, { id: newId(), goalId, amount, date, description }]);
    return true;
  };

  /* ---------- assinaturas capturadas das faturas ---------- */
  const autoSubs = useMemo(() => {
    const map = new Map<string, Subscription & { auto: true; lastSeen: string }>();
    for (const inv of [...invoices].sort((a, b) => (a.due < b.due ? -1 : 1))) {
      for (const it of inv.items) {
        const sub = detectSubscription(it.description);
        if (!sub) continue;
        const key = `${sub.name}|${cardKey(inv)}`;
        if (ignoredSubs.includes(key)) continue;
        map.set(key, { id: -it.id, name: sub.name, amount: it.amount, cycle: "mensal", card: cardKey(inv), auto: true, lastSeen: it.date });
      }
    }
    return [...map.entries()].map(([key, s]) => ({ ...s, key }));
  }, [invoices, ignoredSubs]);

  /* ---------- backup ---------- */
  const exportData = () => ({
    app: "olimpo-cofrinho",
    versao: 2,
    exportadoEm: now(),
    dados: {
      "cofrinho:contas": manualBills,
      "cofrinho:dividas": debts,
      "cofrinho:receitas": ownIncomes,
      "cofrinho:metas": goals,
      "cofrinho:depositos": deposits,
      "cofrinho:faturas": invoices,
      "cofrinho:assinaturas": subscriptions,
      "cofrinho:assinaturas-ignoradas": ignoredSubs,
      "cofrinho:despesas": expenses,
      "cofrinho:recorrentes": series,
      "cofrinho:cartoes": cards,
      "cofrinho:compras": purchases,
      "cofrinho:pagamentos-fatura": cardPayments,
      "cofrinho:config": configRaw,
    },
  });
  /** restaura um backup (substitui os dados do Cofrinho pelos do arquivo) */
  const importData = (raw: unknown): string | null => {
    const r = raw as { app?: string; dados?: Record<string, unknown> };
    if (!r || r.app !== "olimpo-cofrinho" || !r.dados || typeof r.dados !== "object") return "Arquivo não é um backup do Cofrinho.";
    const d = r.dados;
    const arr = (k: string) => (Array.isArray(d[k]) ? (d[k] as never[]) : []);
    setManualBills(arr("cofrinho:contas"));
    setDebts(arr("cofrinho:dividas"));
    setIncomes(arr("cofrinho:receitas"));
    setGoals(arr("cofrinho:metas"));
    setDeposits(arr("cofrinho:depositos"));
    setInvoices(arr("cofrinho:faturas"));
    setSubscriptions(arr("cofrinho:assinaturas"));
    setIgnoredSubs(arr("cofrinho:assinaturas-ignoradas"));
    setExpenses(arr("cofrinho:despesas"));
    setSeries(arr("cofrinho:recorrentes"));
    setCards(arr("cofrinho:cartoes"));
    setPurchases(arr("cofrinho:compras"));
    setCardPayments(arr("cofrinho:pagamentos-fatura"));
    if (d["cofrinho:config"] && typeof d["cofrinho:config"] === "object") setConfig(d["cofrinho:config"] as CofrinhoConfig);
    return null;
  };

  /** apaga todos os dados do Cofrinho (as receitas do Shark continuam, elas vêm do Shark) */
  const clearAll = () => {
    setManualBills([]);
    setDebts([]);
    setIncomes([]);
    setGoals([]);
    setDeposits([]);
    setInvoices([]);
    setSubscriptions([]);
    setIgnoredSubs([]);
    setExpenses([]);
    setSeries([]);
    setCards([]);
    setPurchases([]);
    setCardPayments([]);
    setConfig(DEFAULT_CONFIG);
    setReadAlerts([]);
    setMonth(monthKey(todayIso()));
  };

  const counts = {
    contas: manualBills.length,
    dividas: debts.length,
    receitas: ownIncomes.length,
    despesas: expenses.length,
    recorrencias: series.length,
    faturas: invoices.length,
    cartoes: cards.length,
    compras: purchases.length,
    metas: goals.length,
    assinaturas: subscriptions.length,
  };

  return {
    tab,
    setTab,
    month,
    setMonth,
    bills,
    manualBills,
    saveBill,
    payBill,
    unpayBill,
    deleteBill,
    restoreBill,
    debts,
    setDebts,
    incomes,
    ownIncomes,
    setIncomes,
    expected,
    confirmIncome,
    expenses,
    setExpenses,
    series,
    saveSeries,
    endSeries,
    goals,
    setGoals,
    deposits,
    setDeposits,
    moveGoal,
    invoices,
    setInvoices,
    subscriptions,
    setSubscriptions,
    autoSubs,
    setIgnoredSubs,
    cards,
    setCards,
    purchases,
    setPurchases,
    cardPayments,
    setCardPayments,
    cardInvs,
    addCardPayment,
    config,
    setConfig,
    readAlerts,
    setReadAlerts,
    ledger,
    flows: flowList,
    exportData,
    importData,
    clearAll,
    counts,
    hasData: Object.values(counts).some((n) => n > 0) || deposits.length > 0,
  };
}

export type CofrinhoStore = ReturnType<typeof useCofrinhoStore>;
