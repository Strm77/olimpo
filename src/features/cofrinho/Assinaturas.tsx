import { useState, type FormEvent } from "react";
import { Check, Pencil, Plus, Repeat, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { SUB_CATALOG, brl, cardKey, cardLabel, money, parseBRL, shortDate, subColor, type BankId, type Subscription } from "./data";
import type { CofrinhoStore } from "./store";
import { MiniCard, field, smallLabel, tableSub, tableTitle, whiteCard } from "./ui";

const perMonth = (s: Pick<Subscription, "amount" | "cycle">) => (s.cycle === "mensal" ? s.amount : s.amount / 12);
const perYear = (s: Pick<Subscription, "amount" | "cycle">) => (s.cycle === "mensal" ? s.amount * 12 : s.amount);

type Row = Subscription & { auto?: boolean; key?: string; lastSeen?: string };

export function Assinaturas({ store }: { store: CofrinhoStore }) {
  const { subscriptions, setSubscriptions, autoSubs, setIgnoredSubs, invoices } = store;
  const [editing, setEditing] = useState<number | "new" | null>(null);

  const rows: Row[] = [...autoSubs, ...subscriptions];
  const month = rows.reduce((a, s) => a + perMonth(s), 0);
  const year = rows.reduce((a, s) => a + perYear(s), 0);

  /* cartões conhecidos (das faturas) + os já usados nas assinaturas */
  const cards = [...new Set([...invoices.map(cardKey), ...subscriptions.map((s) => s.card), "debito"])];

  const byCard = cards
    .map((c) => ({ card: c, value: rows.filter((r) => r.card === c).reduce((a, r) => a + perMonth(r), 0) }))
    .filter((c) => c.value > 0)
    .sort((a, b) => b.value - a.value);

  const save = (id: number | "new", d: Omit<Subscription, "id">) => {
    setSubscriptions((l) => (id === "new" ? [...l, { ...d, id: Date.now() }] : l.map((s) => (s.id === id ? { ...s, ...d } : s))));
    setEditing(null);
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-3 sm:gap-5">
        <div className="rounded-[26px] bg-ink p-5 text-white sm:p-6">
          <p className="text-sm text-white/60">Total por mês</p>
          <p className="mt-2 text-4xl font-light tracking-tight" data-testid="subs-mes">
            {brl.format(month)}
          </p>
          <p className="text-xs text-white/55">{rows.length} assinaturas ativas</p>
        </div>
        <div className="rounded-[26px] bg-acid p-5 text-ink sm:p-6">
          <p className="text-sm text-ink/60">Total por ano</p>
          <p className="mt-2 text-4xl font-light tracking-tight" data-testid="subs-ano">
            {brl.format(year)}
          </p>
          <p className="text-xs text-ink/60">anuais somadas pelo valor cheio</p>
        </div>
        <div className={whiteCard}>
          <p className="text-sm text-neutral-500">Por cartão (mês)</p>
          <ul className="mt-2 space-y-1.5">
            {byCard.map((c) => (
              <li key={c.card} className="flex items-center gap-2 text-sm">
                {c.card === "debito" ? (
                  <span className="grid h-7 w-11 place-items-center rounded-md bg-[#f2f2ee] text-[9px]">débito</span>
                ) : (
                  <MiniCard small bank={c.card.split(":")[0] as BankId} last4={c.card.split(":")[1]} />
                )}
                <span className="flex-1 truncate">{cardLabel(c.card)}</span>
                <span className="font-medium tabular-nums">{brl.format(c.value)}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <section className={whiteCard}>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <h2 className={tableTitle}>Assinaturas</h2>
            <p className={tableSub}>As encontradas nas faturas entram sozinhas. Você também pode adicionar.</p>
          </div>
          <Button variant="lime" className="h-9 px-4" onClick={() => setEditing("new")}>
            <Plus /> Nova assinatura
          </Button>
        </div>

        {editing === "new" && <SubEditor cards={cards} onCancel={() => setEditing(null)} onSave={(d) => save("new", d)} />}

        <div className="mt-5 hidden grid-cols-[minmax(0,1.6fr)_minmax(0,1.2fr)_90px_110px_110px_110px_80px] gap-3 px-3 text-xs font-medium text-neutral-500 lg:grid">
          <span>Assinatura</span>
          <span>Cartão</span>
          <span>Ciclo</span>
          <span className="text-right">Cobrança</span>
          <span className="text-right">Por mês</span>
          <span className="text-right">Por ano</span>
          <span />
        </div>
        <ul className="mt-2 space-y-2" data-testid="lista-assinaturas">
          {rows.length === 0 && <li className="py-8 text-center text-sm text-neutral-500">Nenhuma assinatura ainda.</li>}
          {rows.map((s) =>
            editing === s.id && !s.auto ? (
              <li key={s.id}>
                <SubEditor
                  sub={s}
                  cards={cards}
                  onCancel={() => setEditing(null)}
                  onDelete={() => {
                    setSubscriptions((l) => l.filter((x) => x.id !== s.id));
                    setEditing(null);
                  }}
                  onSave={(d) => save(s.id, d)}
                />
              </li>
            ) : (
              <li
                key={s.key ?? s.id}
                className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 rounded-2xl bg-[#f6f6f3] p-3 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1.2fr)_90px_110px_110px_110px_80px]"
              >
                <div className="col-span-2 flex min-w-0 items-center gap-3 lg:col-span-1">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-sm font-semibold text-white" style={{ background: subColor(s.name) }}>
                    {s.name.charAt(0).toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-medium">{s.name}</p>
                    <p className="text-xs text-neutral-500">{s.auto ? `Da fatura · visto em ${shortDate(s.lastSeen!)}` : "Adicionada por você"}</p>
                  </div>
                </div>
                <p className="text-right font-medium tabular-nums lg:hidden">{brl.format(perMonth(s))}/mês</p>
                <div className="col-span-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm lg:contents">
                  <span className="flex min-w-0 items-center gap-2">
                    {s.card === "debito" ? (
                      <span className="grid h-7 w-11 shrink-0 place-items-center rounded-md bg-white text-[9px]">débito</span>
                    ) : (
                      <MiniCard small bank={s.card.split(":")[0] as BankId} last4={s.card.split(":")[1]} />
                    )}
                    <span className="truncate text-neutral-600">{cardLabel(s.card)}</span>
                  </span>
                  <span className="flex items-center gap-1 text-neutral-600">
                    <Repeat className="h-3.5 w-3.5" /> {s.cycle}
                  </span>
                  <span className="tabular-nums lg:text-right">
                    <span className="text-xs text-neutral-500 lg:hidden">cobrança </span>
                    {brl.format(s.amount)}
                  </span>
                  <span className="hidden text-right font-medium tabular-nums lg:block">{brl.format(perMonth(s))}</span>
                  <span className="tabular-nums lg:text-right">
                    <span className="text-xs text-neutral-500 lg:hidden">por ano </span>
                    {brl.format(perYear(s))}
                  </span>
                </div>
                <div className="col-span-3 flex justify-end gap-1.5 lg:col-span-1">
                  {s.auto ? (
                    <button
                      onClick={() => setIgnoredSubs((l) => [...l, s.key!])}
                      aria-label={`Ignorar ${s.name}`}
                      title="Não é assinatura? Ignorar"
                      className="grid h-9 w-9 place-items-center rounded-full bg-white text-neutral-500 hover:bg-neutral-200 hover:text-ink"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  ) : (
                    <button onClick={() => setEditing(s.id)} aria-label={`Editar ${s.name}`} className="grid h-9 w-9 place-items-center rounded-full bg-white hover:bg-neutral-200">
                      <Pencil className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </li>
            )
          )}
        </ul>
      </section>
    </div>
  );
}

function SubEditor({
  sub,
  cards,
  onSave,
  onDelete,
  onCancel,
}: {
  sub?: Subscription;
  cards: string[];
  onSave: (d: Omit<Subscription, "id">) => void;
  onDelete?: () => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(sub?.name ?? "");
  const [amount, setAmount] = useState(sub ? money(sub.amount) : "");
  const [cycle, setCycle] = useState<Subscription["cycle"]>(sub?.cycle ?? "mensal");
  const [card, setCard] = useState(sub?.card ?? cards[0] ?? "debito");
  const [error, setError] = useState("");

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const v = parseBRL(amount);
    if (!name.trim() || v === null) return setError("Informe o nome e um valor válido.");
    onSave({ name: name.trim(), amount: v, cycle, card });
  };

  return (
    <form onSubmit={submit} className="mt-3 rounded-2xl border-2 border-dashed border-neutral-300 bg-white p-4" aria-label={sub ? "Editar assinatura" : "Nova assinatura"}>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label>
          <span className={smallLabel}>Nome</span>
          <input value={name} onChange={(e) => setName(e.target.value)} list="catalogo-assinaturas" placeholder="Ex.: Netflix" className={field} />
          <datalist id="catalogo-assinaturas">
            {SUB_CATALOG.map((s) => (
              <option key={s.name} value={s.name} />
            ))}
          </datalist>
        </label>
        <label>
          <span className={smallLabel}>Valor cobrado</span>
          <input value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0,00" inputMode="decimal" className={field} />
        </label>
        <label>
          <span className={smallLabel}>Ciclo</span>
          <select value={cycle} onChange={(e) => setCycle(e.target.value as Subscription["cycle"])} className={field}>
            <option value="mensal">Mensal</option>
            <option value="anual">Anual</option>
          </select>
        </label>
        <label>
          <span className={smallLabel}>Cartão vinculado</span>
          <select value={card} onChange={(e) => setCard(e.target.value)} className={field}>
            {cards.map((c) => (
              <option key={c} value={c}>
                {cardLabel(c)}
              </option>
            ))}
          </select>
        </label>
      </div>
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-600">
          {error}
        </p>
      )}
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        {onDelete && (
          <Button type="button" variant="outline" className={cn("mr-auto h-9 border-red-200 px-4 text-red-600 hover:bg-red-50 hover:text-red-700")} onClick={onDelete}>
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
