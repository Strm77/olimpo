import { useMemo, useState } from "react";
import { usePersisted } from "@/lib/storage";
import {
  cardKey,
  debtBills,
  detectSubscription,
  invoiceBill,
  monthKey,
  todayIso,
  type Bill,
  type Debt,
  type Deposit,
  type Goal,
  type Income,
  type Invoice,
  type Subscription,
} from "./data";

/** Estado do Cofrinho. Fica no Dashboard (não se perde ao trocar de menu) e gravado no navegador. */
export function useCofrinhoStore(external: Income[] = []) {
  const [month, setMonth] = useState(monthKey(todayIso()));
  const [tab, setTab] = useState<"painel" | "faturas" | "assinaturas">("painel");
  const [manualBills, setManualBills] = usePersisted<Bill[]>("cofrinho:contas", []);
  const [debts, setDebts] = usePersisted<Debt[]>("cofrinho:dividas", []);
  const [ownIncomes, setIncomes] = usePersisted<Income[]>("cofrinho:receitas", []);
  /* receitas próprias + espelhadas (pagamentos do Shark) */
  const incomes = useMemo(() => [...ownIncomes, ...external], [ownIncomes, external]);
  const [goals, setGoals] = usePersisted<Goal[]>("cofrinho:metas", []);
  const [deposits, setDeposits] = usePersisted<Deposit[]>("cofrinho:depositos", []);
  const [invoices, setInvoices] = usePersisted<Invoice[]>("cofrinho:faturas", []);
  const [subscriptions, setSubscriptions] = usePersisted<Subscription[]>("cofrinho:assinaturas", []);
  const [ignoredSubs, setIgnoredSubs] = usePersisted<string[]>("cofrinho:assinaturas-ignoradas", []);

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
    clearAll,
    hasData: manualBills.length + debts.length + ownIncomes.length + invoices.length + goals.length + subscriptions.length + deposits.length > 0,
  };
}

export type CofrinhoStore = ReturnType<typeof useCofrinhoStore>;
