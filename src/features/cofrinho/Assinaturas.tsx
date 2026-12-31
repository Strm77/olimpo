import { useState, type FormEvent } from "react";
import { Check, Pause, Pencil, Play, Plus, Repeat, Scissors, Trash2, X, Ban } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { SUB_CATALOG, brl, cardKey, cardLabel, money, parseBRL, shortDate, subColor, type BankId, type Subscription } from "./data";
import type { CofrinhoStore } from "./store";
import { MiniCard, field, smallLabel, tableSub, tableTitle, whiteCard } from "./ui";
import { nextCharge, subActive } from "./engine";
import { todayIso } from "./data";

const STATUS_TXT = { ativa: "Ativa", pausada: "Pausada", cancelada: "Cancelada" } as const;

const perMonth = (s: Pick<Subscription, "amount" | "cycle">) => (s.cycle === "mensal" ? s.amount : s.amount / 12);
const perYear = (s: Pick<Subscription, "amount" | "cycle">) => (s.cycle === "mensal" ? s.amount * 12 : s.amount);

type Row = Subscription & { auto?: boolean; key?: string; lastSeen?: string };

export function Assinaturas({ store }: { store: CofrinhoStore }) {
  const { subscriptions, setSubscriptions, autoSubs, setIgnoredSubs, invoices } = store;
  const [editing, setEditing] = useState<number | "new" | null>(null);

  const rows: Row[] = [...autoSubs, ...subscriptions];
  const activeRows = rows.filter(subActive);
  const month = activeRows.reduce((a, s) => a + perMonth(s), 0);
  const year = activeRows.reduce((a, s) => a + perYear(s), 0);
  const upcoming = activeRows
    .filter((s) => !s.auto)
    .map((s) => ({ s, d: nextCharge(s) }))
    .filter((x): x is { s: Row; d: string } => !!x.d)
    .sort((a, b) => (a.d < b.d ? -1 : 1))
    .slice(0, 4);
  /* "dá pra cancelar": quanto sobraria se cortasse */
  const cortar = activeRows.filter((s) => !s.auto && s.podeCancelar);
  const cortarMes = cortar.reduce((a, s) => a + perMonth(s), 0);
  const toggleCortar = (id: number) => setSubscriptions((l) => l.map((s) => (s.id === id ? { ...s, podeCancelar: !s.podeCancelar } : s)));
  const setStatus = (id: number, status: NonNullable<Subscription["status"]>) =>
    setSubscriptions((l) => l.map((s) => (s.id === id ? { ...s, status, statusAt: todayIso() } : s)));

  /* cartões conhecidos (das faturas) + os já usados nas assinaturas */
  const cards = [...new Set([...invoices.map(cardKey), ...subscriptions.map((s) => s.card), "debito"])];

  const byCard = cards
    .map((c) => ({ card: c, value: activeRows.filter((r) => r.card === c).reduce((a, r) => a + perMonth(r), 0) }))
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
          <p className="text-xs text-white/55">{activeRows.length} assinatura(s) ativa(s){rows.length > activeRows.length ? ` · ${rows.length - activeRows.length} pausada(s)/cancelada(s)` : ""}</p>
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

      <p className="rounded-2xl bg-[#f6f6f3] px-4 py-3 text-xs text-neutral-600">
        Esta aba é só um medidor: mostra quanto vai em assinaturas e em qual cartão. Elas não entram em Contas a pagar nem somam nas faturas, porque já vêm dentro da fatura do cartão.
      </p>

      <section className={whiteCard} aria-label="Dá pra cancelar">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <h2 className={tableTitle}>Dá pra cancelar</h2>
            <p className={tableSub}>Marque na lista com a tesoura o que dá pra cortar.</p>
          </div>
          <div className="text-right">
            <p className="text-3xl font-light tabular-nums" data-testid="subs-cortar">{brl.format(cortarMes)}<span className="text-sm text-neutral-500">/mês</span></p>
            <p className="text-xs text-neutral-500">{brl.format(cortarMes * 12)} por ano · {cortar.length} de {activeRows.length} ativas</p>
          </div>
        </div>
        {cortar.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-2">
            {cortar.map((s) => (
              <li key={s.id} className="rounded-full bg-[#ffe1ef] px-3 py-1.5 text-sm font-medium text-[#a3135a]">
                {s.name} · {brl.format(perMonth(s))}/mês
              </li>
            ))}
          </ul>
        )}
      </section>

      {upcoming.length > 0 && (
        <section className={whiteCard} aria-label="Próximas cobranças">
          <p className="text-sm text-neutral-500">Próximas cobranças</p>
          <ul className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {upcoming.map(({ s, d }) => (
              <li key={s.id} className="rounded-2xl bg-[#f6f6f3] p-3 text-sm">
                <p className="break-words font-medium">{s.name}</p>
                <p className="text-xs text-neutral-500">
                  {shortDate(d)} · {brl.format(s.amount)}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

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

        <div className="mt-5 hidden lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1.2fr)_90px_110px_110px_110px_190px] gap-3 px-3 text-xs font-medium text-neutral-500 lg:grid">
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
                className={cn("grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 rounded-2xl bg-[#f6f6f3] p-3 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1.2fr)_90px_110px_110px_110px_190px]", !subActive(s) && "opacity-55")}
              >
                <div className="col-span-2 flex min-w-0 items-center gap-3 lg:col-span-1">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-sm font-semibold text-white" style={{ background: subColor(s.name) }}>
                    {s.name.charAt(0).toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <p className="break-words font-medium">{s.name}</p>
                    <p className="text-xs text-neutral-500">
                      {s.auto ? `Da fatura · visto em ${shortDate(s.lastSeen!)}` : `${STATUS_TXT[s.status ?? "ativa"]}${s.category ? ` · ${s.category}` : ""}${subActive(s) && nextCharge(s) ? ` · próxima ${shortDate(nextCharge(s)!)}` : ""}`}
                    </p>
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
                    <>
                      {subActive(s) && (
                        <button
                          onClick={() => toggleCortar(s.id)}
                          aria-pressed={!!s.podeCancelar}
                          aria-label={`${s.podeCancelar ? "Desmarcar" : "Marcar"} ${s.name} como dá pra cancelar`}
                          title="Dá pra cancelar?"
                          className={cn("grid h-9 w-9 place-items-center rounded-full", s.podeCancelar ? "bg-[#ff4fa3] text-white" : "bg-white hover:bg-neutral-200")}
                        >
                          <Scissors className="h-4 w-4" />
                        </button>
                      )}
                      {(s.status ?? "ativa") === "ativa" ? (
                        <button onClick={() => setStatus(s.id, "pausada")} aria-label={`Pausar ${s.name}`} title="Pausar" className="grid h-9 w-9 place-items-center rounded-full bg-white hover:bg-neutral-200">
                          <Pause className="h-4 w-4" />
                        </button>
                      ) : (
                        <button onClick={() => setStatus(s.id, "ativa")} aria-label={`Reativar ${s.name}`} title="Reativar" className="grid h-9 w-9 place-items-center rounded-full bg-white hover:bg-neutral-200">
                          <Play className="h-4 w-4" />
                        </button>
                      )}
                      {s.status !== "cancelada" && (
                        <button
                          onClick={() => window.confirm(`Cancelar ${s.name}? Ela sai do total do medidor.`) && setStatus(s.id, "cancelada")}
                          aria-label={`Cancelar ${s.name}`}
                          title="Cancelar assinatura"
                          className="grid h-9 w-9 place-items-center rounded-full bg-white hover:bg-neutral-200"
                        >
                          <Ban className="h-4 w-4" />
                        </button>
                      )}
                      <button onClick={() => setEditing(s.id)} aria-label={`Editar ${s.name}`} className="grid h-9 w-9 place-items-center rounded-full bg-white hover:bg-neutral-200">
                        <Pencil className="h-4 w-4" />
                      </button>
                    </>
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
  const [day, setDay] = useState(String(sub?.chargeDay ?? new Date().getDate()));
  const [category, setCategory] = useState(sub?.category ?? "Streaming");
  const [error, setError] = useState("");

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const v = parseBRL(amount);
    if (!name.trim() || v === null) return setError("Informe o nome e um valor válido.");
    const d = Math.round(Number(day));
    if (!(d >= 1 && d <= 31)) return setError("Dia da cobrança entre 1 e 31.");
    onSave({ name: name.trim(), amount: v, cycle, card, chargeDay: d, category, status: sub?.status ?? "ativa", start: sub?.start ?? todayIso().slice(0, 8) + String(d).padStart(2, "0") });
  };

  return (
    <form onSubmit={submit} className="mt-3 rounded-2xl border-2 border-dashed border-neutral-300 bg-white p-4" aria-label={sub ? "Editar assinatura" : "Nova assinatura"}>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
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
          <span className={smallLabel}>Meio de pagamento</span>
          <select value={card} onChange={(e) => setCard(e.target.value)} className={field}>
            {cards.map((c) => (
              <option key={c} value={c}>
                {cardLabel(c)}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className={smallLabel}>Dia da cobrança</span>
          <input value={day} onChange={(e) => setDay(e.target.value)} inputMode="numeric" className={field} />
        </label>
        <label>
          <span className={smallLabel}>Categoria</span>
          <select value={category} onChange={(e) => setCategory(e.target.value)} className={field}>
            {["Streaming", "Aplicativos", "Softwares", "Serviços", "Telefonia", "Internet", "Outros"].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
      </div>
      {card === "debito" && <p className="mt-2 text-xs text-neutral-500">Assinaturas são só medidas aqui: não entram em Contas a pagar nem nas faturas.</p>}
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
