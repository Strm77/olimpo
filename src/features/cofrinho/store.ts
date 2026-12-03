import { useMemo, useState } from "react";
import {
  SAMPLE_GOALS,
  SAMPLE_SUBSCRIPTIONS,
  cardKey,
  debtBills,
  detectSubscription,
  invoiceBill,
  monthKey,
  sampleBills,
  sampleDebts,
  sampleIncomes,
  sampleInvoices,
  todayIso,
  type Bill,
  type Debt,
  type Deposit,
  type Goal,
  type Income,
  type Invoice,
  type Subscription,
} from "./data";

/** Estado do Cofrinho. Fica no Dashboard para não se perder ao trocar de menu. */
export function useCofrinhoStore(external: Income[] = []) {
  const [month, setMonth] = useState(monthKey(todayIso()));
  const [tab, setTab] = useState<"painel" | "faturas" | "assinaturas">("painel");
  const [manualBills, setManualBills] = useState<Bill[]>(sampleBills);
  const [debts, setDebts] = useState<Debt[]>(sampleDebts);
  const [ownIncomes, setIncomes] = useState<Income[]>(sampleIncomes);
  /* receitas próprias + espelhadas (pagamentos do Shark) */
  const incomes = useMemo(() => [...ownIncomes, ...external], [ownIncomes, external]);
  const [goals, setGoals] = useState<Goal[]>(SAMPLE_GOALS);
  const [deposits, setDeposits] = useState<Deposit[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>(sampleInvoices);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>(SAMPLE_SUBSCRIPTIONS);
  const [ignoredSubs, setIgnoredSubs] = useState<string[]>([]);

  /* contas = cadastradas + faturas espelhadas + parcelas das dívidas */
  const bills = useMemo(() => [...manualBills, ...invoices.map(invoiceBill), ...debts.flatMap(debtBills)], [manualBills, invoices, debts]);

  /** salva uma conta; se for de fatura, atualiza a fatura (o espelho continua valendo) */
  const saveBill = (bill: Bill) => {
    if (bill.debtId && bill.installment) {
      const k = bill.installment;
      setDebts((list) =>
        list.map((d) => {
          if (d.id !== bill.debtId) return d;
          const paid = { ...d.paid };
          if (bill.paidAt) paid[k] = bill.paidAt;
          else delete paid[k];
          return { ...d, paid };
        })
      );
    } else if (bill.invoiceId) {
      setInvoices((list) =>
        list.map((i) => (i.id === bill.invoiceId ? { ...i, due: bill.due, total: bill.amount, paidAt: bill.paidAt } : i))
      );
    } else {
      setManualBills((list) => (list.some((b) => b.id === bill.id) ? list.map((b) => (b.id === bill.id ? bill : b)) : [...list, bill]));
    }
  };
  const deleteBill = (bill: Bill) => {
    if (bill.debtId) setDebts((list) => list.filter((d) => d.id !== bill.debtId));
    else if (bill.invoiceId) setInvoices((list) => list.filter((i) => i.id !== bill.invoiceId));
    else setManualBills((list) => list.filter((b) => b.id !== bill.id));
  };

  /* assinaturas capturadas automaticamente das faturas */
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

  const reset = (sample: boolean) => {
    setManualBills(sample ? sampleBills() : []);
    setDebts(sample ? sampleDebts() : []);
    setIncomes(sample ? sampleIncomes() : []);
    setGoals(sample ? SAMPLE_GOALS : []);
    setDeposits([]);
    setInvoices(sample ? sampleInvoices() : []);
    setSubscriptions(sample ? SAMPLE_SUBSCRIPTIONS : []);
    setIgnoredSubs([]);
    setMonth(monthKey(todayIso()));
  };

  return {
    tab,
    setTab,
    month,
    setMonth,
    bills,
    saveBill,
    deleteBill,
    debts,
    setDebts,
    incomes,
    setIncomes,
    goals,
    setGoals,
    deposits,
    setDeposits,
    invoices,
    setInvoices,
    subscriptions,
    setSubscriptions,
    autoSubs,
    setIgnoredSubs,
    reset,
    hasData: manualBills.length + debts.length + incomes.length + invoices.length > 0,
  };
}

export type CofrinhoStore = ReturnType<typeof useCofrinhoStore>;
