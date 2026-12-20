import { useMemo, useRef, useState, type DragEvent } from "react";
import { CalendarClock, CheckCircle2, FileUp, Layers, Loader2, Trash2, TriangleAlert, Wallet } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  BANKS,
  SPEND_CATEGORIES,
  addMonths,
  brl,
  cardKey,
  monthKey,
  monthName,
  shortDate,
  type BankId,
  type Invoice,
  type InvoiceItem,
} from "./data";
import { readInvoicePdf } from "./parser";
import type { CofrinhoStore } from "./store";
import { Donut, MiniCard, Segmented, field, tableSub, tableTitle, whiteCard } from "./ui";

type Row = InvoiceItem & { invoice: Invoice };

export function Faturas({ store }: { store: CofrinhoStore }) {
  const { month, invoices, setInvoices } = store;
  const [selected, setSelected] = useState<number | "todos">("todos");
  const [kind, setKind] = useState<"todos" | "avista" | "parcelado">("todos");
  const [busy, setBusy] = useState(false);
  const [log, setLog] = useState<{ ok: boolean; text: string }[]>([]);
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const ofMonth = invoices.filter((i) => monthKey(i.due) === month);
  const sel = selected === "todos" ? null : ofMonth.find((i) => i.id === selected) ?? null;
  const scope = sel ? [sel] : ofMonth;

  const rows: Row[] = useMemo(
    () => scope.flatMap((inv) => inv.items.map((it) => ({ ...it, invoice: inv }))).sort((a, b) => (a.date < b.date ? -1 : 1)),
    [scope]
  );
  const total = rows.reduce((a, r) => a + r.amount, 0);
  const avista = rows.filter((r) => !r.installment).reduce((a, r) => a + r.amount, 0);
  const parcelado = total - avista;
  const continuing = rows.filter((r) => r.installment && r.installment.n < r.installment.of);
  const nextMonth = continuing.reduce((a, r) => a + r.amount, 0);
  const remainingAll = continuing.reduce((a, r) => a + r.amount * (r.installment!.of - r.installment!.n), 0);

  /* previsão quando o mês ainda não tem fatura: parcelas da fatura anterior */
  const prevForecast = invoices
    .filter((i) => monthKey(i.due) === addMonths(month, -1))
    .flatMap((i) => i.items)
    .filter((it) => it.installment && it.installment.n < it.installment.of)
    .reduce((a, it) => a + it.amount, 0);

  const byCategory = useMemo(() => {
    const map = new Map<string, number>();
    rows.forEach((r) => map.set(r.category, (map.get(r.category) ?? 0) + r.amount));
    return [...map.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([label, value]) => ({ label, value, color: SPEND_CATEGORIES[label]?.color ?? "#a3a3a3" }));
  }, [rows]);

  const visibleRows = rows.filter((r) => (kind === "todos" ? true : kind === "avista" ? !r.installment : r.installment));

  /* ---------- upload ---------- */
  const handleFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    const out: { ok: boolean; text: string }[] = [];
    let lastId: number | null = null;
    for (const file of Array.from(files)) {
      if (!/\.pdf$/i.test(file.name) && file.type !== "application/pdf") {
        out.push({ ok: false, text: `${file.name}: envie um arquivo PDF.` });
        continue;
      }
      try {
        const { invoice, warnings } = await readInvoicePdf(file, month);
        if (!invoice.items.length) {
          out.push({ ok: false, text: `${file.name}: ${warnings.join(" ")}` });
          continue;
        }
        const id = Date.now() + Math.floor(Math.random() * 1000);
        lastId = id;
        setInvoices((l) => [...l.filter((i) => !(cardKey(i) === cardKey(invoice) && i.due === invoice.due)), { ...invoice, id }]);
        out.push({
          ok: true,
          text: `${file.name}: ${BANKS[invoice.bank].name} •${invoice.last4}, ${invoice.items.length} lançamentos, total ${brl.format(invoice.total)}, vence ${shortDate(invoice.due)}.${warnings.length ? " " + warnings.join(" ") : ""}`,
        });
        if (monthKey(invoice.due) !== month) store.setMonth(monthKey(invoice.due));
      } catch (err) {
        out.push({ ok: false, text: `${file.name}: não consegui ler o PDF (${(err as Error).message}).` });
      }
    }
    if (lastId) setSelected(lastId);
    setLog(out);
    setBusy(false);
    if (fileRef.current) fileRef.current.value = "";
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    handleFiles(e.dataTransfer.files);
  };

  const updateInvoice = (id: number, patch: Partial<Invoice>) => setInvoices((l) => l.map((i) => (i.id === id ? { ...i, ...patch } : i)));
  const setCategory = (row: Row, category: string) =>
    updateInvoice(row.invoice.id, { items: row.invoice.items.map((it) => (it.id === row.id ? { ...it, category } : it)) });

  return (
    <div className="space-y-5">
      {/* ---------- envio do PDF + cartões ---------- */}
      <div className="grid gap-5 xl:grid-cols-[320px_minmax(0,1fr)]">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={cn(
            "flex flex-col items-center justify-center rounded-[26px] border-2 border-dashed p-6 text-center transition-colors",
            dragging ? "border-ink bg-acid/40" : "border-neutral-300 bg-white"
          )}
        >
          <span className="grid h-12 w-12 place-items-center rounded-full bg-ink text-acid">{busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <FileUp className="h-5 w-5" />}</span>
          <p className="mt-3 font-medium">{busy ? "Lendo a fatura..." : "Envie a fatura em PDF"}</p>
          <p className="mt-1 text-xs text-neutral-500">Arraste aqui ou escolha o arquivo. A leitura acontece no seu navegador.</p>
          <label className="mt-4 inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-acid px-5 text-sm font-medium text-ink hover:bg-acid-600">
            <FileUp className="h-4 w-4" /> Escolher PDF
            <input ref={fileRef} type="file" accept="application/pdf,.pdf" multiple className="sr-only" onChange={(e) => handleFiles(e.target.files)} data-testid="upload-fatura" />
          </label>
          {log.length > 0 && (
            <ul className="mt-4 w-full space-y-1.5 text-left text-xs" aria-live="polite">
              {log.map((l, i) => (
                <li key={i} className={cn("flex gap-2 rounded-xl p-2", l.ok ? "bg-acid/50" : "bg-red-50 text-red-700")}>
                  {l.ok ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <TriangleAlert className="h-4 w-4 shrink-0" />}
                  <span>{l.text}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className={cn(whiteCard, "min-w-0")}>
          <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-1">
            <h2 className={cn(tableTitle, "min-w-0")}>Cartões em {monthName(month).toLowerCase()}</h2>
            <p className="text-sm text-neutral-500">{ofMonth.length} fatura(s)</p>
          </div>
          <div className="-mx-2 mt-3 flex gap-4 overflow-x-auto px-2 pb-3 pt-2 [scrollbar-width:thin]">
            <button
              type="button"
              onClick={() => setSelected("todos")}
              aria-pressed={selected === "todos"}
              className={cn(
                "flex aspect-[1.586] w-56 shrink-0 flex-col justify-between rounded-[18px] bg-ink p-4 text-left text-white",
                selected === "todos" && "ring-2 ring-ink ring-offset-2 ring-offset-white"
              )}
            >
              <span className="flex items-center gap-2 text-sm">
                <Layers className="h-4 w-4 text-acid" /> Todos os cartões
              </span>
              <span>
                <span className="block text-xs text-white/60">Total das faturas</span>
                <span className="text-xl font-light">{brl.format(ofMonth.reduce((a, i) => a + i.total, 0))}</span>
              </span>
            </button>
            {ofMonth.map((inv) => (
              <MiniCard
                key={inv.id}
                bank={inv.bank}
                last4={inv.last4}
                title={brl.format(inv.total)}
                subtitle={`vence ${shortDate(inv.due)}${inv.paidAt ? " · paga" : ""}`}
                selected={selected === inv.id}
                onClick={() => setSelected(inv.id)}
              />
            ))}
            {ofMonth.length === 0 && (
              <div className="grid aspect-[1.586] w-56 shrink-0 place-items-center rounded-[18px] border-2 border-dashed border-neutral-200 p-4 text-center text-sm text-neutral-500">
                Nenhuma fatura neste mês
              </div>
            )}
          </div>

          {sel && (
            <div className="mt-2 flex flex-wrap items-end gap-3 rounded-2xl bg-[#f6f6f3] p-3 text-sm">
              <label>
                <span className="mb-1 block px-1 text-xs text-neutral-500">Banco</span>
                <select value={sel.bank} onChange={(e) => updateInvoice(sel.id, { bank: e.target.value as BankId })} className={cn(field, "w-44 bg-white")}>
                  {Object.entries(BANKS).map(([k, b]) => (
                    <option key={k} value={k}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span className="mb-1 block px-1 text-xs text-neutral-500">Final</span>
                <input value={sel.last4} maxLength={4} onChange={(e) => updateInvoice(sel.id, { last4: e.target.value.replace(/\D/g, "") })} className={cn(field, "w-24 bg-white")} />
              </label>
              <p className="pb-2 text-xs text-neutral-500">
                {sel.fileName} · {sel.items.length} lançamentos · espelhada em Controle de pagamento
              </p>
              <button
                onClick={() => {
                  setInvoices((l) => l.filter((i) => i.id !== sel.id));
                  setSelected("todos");
                }}
                className="ml-auto flex h-9 items-center gap-1.5 rounded-full px-3 text-red-600 hover:bg-red-50"
              >
                <Trash2 className="h-4 w-4" /> Remover fatura
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ---------- números ---------- */}
      <div className="grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-4">
        <Stat dark icon={<Wallet />} label="Tudo que foi gasto" value={brl.format(total)} note={`${rows.length} lançamentos`} testid="total-gasto" />
        <Stat icon={<CheckCircle2 />} label="Compras à vista" value={brl.format(avista)} note={total ? `${Math.round((avista / total) * 100)}% do total` : "—"} testid="avista" />
        <Stat icon={<Layers />} label="Compras parceladas" value={brl.format(parcelado)} note={total ? `${Math.round((parcelado / total) * 100)}% do total` : "—"} testid="parcelado" />
        <Stat
          lime
          icon={<CalendarClock />}
          label={`Previsão ${monthName(addMonths(month, 1), "short").toLowerCase()} (parcelas)`}
          value={brl.format(nextMonth)}
          note={rows.length ? `${continuing.length} parcelas continuam` : prevForecast ? `Este mês já tem ${brl.format(prevForecast)} previstos` : "Sem parcelas futuras"}
          testid="previsao"
        />
      </div>

      {/* ---------- pizza + parcelamentos ---------- */}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <div className={whiteCard}>
          <h2 className={tableTitle}>Onde você mais gasta</h2>
          <p className={tableSub}>{sel ? `${BANKS[sel.bank].name} •${sel.last4}` : "Todos os cartões"}</p>
          {byCategory.length === 0 ? (
            <p className="py-10 text-center text-sm text-neutral-500">Envie uma fatura para ver o gráfico.</p>
          ) : (
            <div className="mt-4 flex flex-col items-center gap-6 sm:flex-row sm:items-center">
              <Donut
                data={byCategory}
                size={200}
                center={
                  <div>
                    <p className="text-xs text-neutral-500">Total</p>
                    <p className="text-lg font-medium">{brl.format(total)}</p>
                  </div>
                }
              />
              <ul className="w-full flex-1 space-y-2">
                {byCategory.map((c) => (
                  <li key={c.label} className="flex items-center gap-2 text-sm">
                    <span className="h-3 w-3 shrink-0 rounded-full ring-1 ring-black/10" style={{ background: c.color }} />
                    <span className="flex-1">{c.label}</span>
                    <span className="text-xs text-neutral-500">{Math.round((c.value / total) * 100)}%</span>
                    <span className="w-24 text-right font-medium tabular-nums">{brl.format(c.value)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className={whiteCard}>
          <div className="flex items-end justify-between gap-3">
            <div className="min-w-0">
              <h2 className={tableTitle}>Parcelamentos</h2>
              <p className={tableSub}>Ainda faltam {brl.format(remainingAll)} no total</p>
            </div>
          </div>
          <ul className="mt-4 space-y-2">
            {rows.filter((r) => r.installment).length === 0 && <li className="py-8 text-center text-sm text-neutral-500">Nenhuma compra parcelada.</li>}
            {rows
              .filter((r) => r.installment)
              .map((r) => {
                const { n, of } = r.installment!;
                return (
                  <li key={`${r.invoice.id}-${r.id}`} className="rounded-2xl bg-[#f6f6f3] p-3">
                    <div className="flex items-center gap-3">
                      <MiniCard small bank={r.invoice.bank} last4={r.invoice.last4} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{r.description}</p>
                        <p className="text-xs text-neutral-500">
                          Parcela {n} de {of} · {n < of ? `faltam ${of - n} (${brl.format(r.amount * (of - n))})` : "última parcela"}
                        </p>
                      </div>
                      <p className="text-sm font-medium tabular-nums">{brl.format(r.amount)}</p>
                    </div>
                    <div className="mt-2 flex gap-0.5" aria-hidden>
                      {Array.from({ length: of }, (_, i) => (
                        <span key={i} className={cn("h-1.5 flex-1 rounded-full", i < n ? "bg-ink" : "bg-neutral-300")} />
                      ))}
                    </div>
                  </li>
                );
              })}
          </ul>
        </div>
      </div>

      {/* ---------- descritivo ---------- */}
      <div className={whiteCard}>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <h2 className={tableTitle}>Descritivo</h2>
            <p className={tableSub}>
              {sel ? `${BANKS[sel.bank].name} •${sel.last4}` : "Todos os cartões"} · ajuste a categoria se a leitura errar
            </p>
          </div>
          <Segmented
            value={kind}
            onChange={setKind}
            options={[
              { value: "todos", label: "Tudo" },
              { value: "avista", label: "À vista" },
              { value: "parcelado", label: "Parcelado" },
            ]}
          />
        </div>
        <div className="mt-4 hidden md:grid-cols-[80px_minmax(0,1fr)_160px_110px_110px] gap-3 px-3 text-xs font-medium text-neutral-500 md:grid">
          <span>Data</span>
          <span>Descrição</span>
          <span>Categoria</span>
          <span>Tipo</span>
          <span className="text-right">Valor</span>
        </div>
        <ul className="mt-2 space-y-1.5" data-testid="descritivo">
          {visibleRows.length === 0 && <li className="py-8 text-center text-sm text-neutral-500">Nada por aqui.</li>}
          {visibleRows.map((r) => (
            <li
              key={`${r.invoice.id}-${r.id}`}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 rounded-xl bg-[#f6f6f3] px-3 py-2.5 text-sm md:grid-cols-[80px_minmax(0,1fr)_160px_110px_110px]"
            >
              <span className="hidden text-neutral-500 md:block">{shortDate(r.date).slice(0, 5)}</span>
              <span className="flex min-w-0 items-center gap-2">
                {!sel && <MiniCard small bank={r.invoice.bank} last4={r.invoice.last4} />}
                <span className="truncate">{r.description}</span>
              </span>
              <span className="text-right font-medium tabular-nums md:hidden">{brl.format(r.amount)}</span>
              <span className="col-span-2 flex items-center gap-2 md:contents">
                <span className="text-xs text-neutral-500 md:hidden">{shortDate(r.date).slice(0, 5)}</span>
                <select
                  value={r.category}
                  onChange={(e) => setCategory(r, e.target.value)}
                  aria-label={`Categoria de ${r.description}`}
                  className="h-8 w-fit max-w-full justify-self-start rounded-full border-0 bg-white px-3 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acid"
                  style={{ boxShadow: `inset 4px 0 0 ${SPEND_CATEGORIES[r.category]?.color ?? "#a3a3a3"}` }}
                >
                  {Object.keys(SPEND_CATEGORIES).map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
                <span className={cn("w-fit justify-self-start rounded-full px-2.5 py-0.5 text-xs", r.installment ? "bg-ink text-acid" : "bg-white text-neutral-600")}>
                  {r.installment ? `${r.installment.n}/${r.installment.of}` : "À vista"}
                </span>
              </span>
              <span className="hidden text-right font-medium tabular-nums md:block">{brl.format(r.amount)}</span>
            </li>
          ))}
        </ul>
      </div>

      <p className="px-1 text-xs text-neutral-500">
        O leitor da fatura procura linhas com data, descrição e valor, e parcelas como “3/10”. Se alguma linha vier errada, ajuste a categoria no Descritivo. Sem fatura em {monthName(month).toLowerCase()}? A previsão vem das parcelas de{" "}
        {monthName(addMonths(month, -1)).toLowerCase()}.
      </p>
    </div>
  );
}

function Stat({ label, value, note, icon, dark, lime, testid }: { label: string; value: string; note: string; icon: React.ReactNode; dark?: boolean; lime?: boolean; testid?: string }) {
  return (
    <div className={cn("rounded-[26px] p-4 sm:p-5", dark ? "bg-ink text-white" : lime ? "bg-acid text-ink" : "bg-white")}>
      <div className="flex items-start justify-between gap-2">
        <p className={cn("text-sm", dark ? "text-white/60" : "text-neutral-500", lime && "text-ink/60")}>{label}</p>
        <span className={cn("[&_svg]:h-5 [&_svg]:w-5", dark ? "text-acid" : "text-neutral-400", lime && "text-ink")}>{icon}</span>
      </div>
      <p className="mt-2 whitespace-nowrap text-2xl font-light tracking-tight sm:text-3xl" data-testid={testid}>
        {value}
      </p>
      <p className={cn("text-xs", dark ? "text-white/55" : "text-neutral-500", lime && "text-ink/60")}>{note}</p>
    </div>
  );
}
