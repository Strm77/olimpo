/** Planejamento do ano no Stefanini 3: meta mensal x vendido (oportunidades ganhas) x previsão (abertas pela chance do estágio). */
import { useState } from "react";
import { CalendarRange, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { whiteCard } from "@/features/cofrinho/ui";
import { SectionTitle } from "@/features/stefanini/ClienteDetalhe";
import { MONTHS, brl, brlShort, parseBRL } from "@/features/stefanini/data";
import { clientName, uid } from "@/features/stefanini2/crm/model";
import { useCrm } from "@/features/stefanini2/crm/ui";
import { ActionItem } from "./Inicio3";
import { openOpps, probOf, soldIn, wonIn } from "./vendas";

const monthOf = (iso?: string) => (iso && /^\d{4}-\d{2}/.test(iso) ? { y: Number(iso.slice(0, 4)), m: Number(iso.slice(5, 7)) - 1 } : null);

export function Planejamento3() {
  const { store } = useCrm();
  const { plan, setPlan } = store;
  const [text, setText] = useState<Record<number, string>>({});
  const [client, setClient] = useState<Record<number, string>>({});
  const now = new Date();
  const curMonth = plan.year === now.getFullYear() ? now.getMonth() : -1;
  const sold = soldIn(store, plan.year);

  const realized = MONTHS.map((_, m) => wonIn(store, plan.year).filter((d) => monthOf(d.opp!.encerramento!.data)?.m === m).reduce((a, d) => a + (d.opp!.valor ?? 0), 0));
  const forecast = MONTHS.map((_, m) =>
    openOpps(store)
      .filter((d) => {
        const x = monthOf(d.opp!.fechamentoPrevisto);
        return x && x.y === plan.year && x.m === m;
      })
      .reduce((a, d) => a + ((d.opp!.valor ?? 0) * probOf(store, d)) / 100, 0)
  );
  const max = Math.max(1, ...plan.monthly, ...realized.map((r, i) => r + forecast[i]));
  const monthlySum = plan.monthly.reduce((a, b) => a + b, 0);

  const setMonthly = (m: number, raw: string) => {
    const v = parseBRL(raw);
    if (v === null) return;
    setPlan((p) => ({ ...p, monthly: p.monthly.map((x, i) => (i === m ? v : x)), goal: p.monthly.reduce((a, x, i) => a + (i === m ? v : x), 0) }));
  };
  const addAction = (m: number) => {
    const t = (text[m] ?? "").trim();
    if (!t) return;
    setPlan((p) => ({ ...p, actions: [...p.actions, { id: uid(), month: m, text: t, done: false, clientId: client[m] || undefined }] }));
    setText((x) => ({ ...x, [m]: "" }));
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-4 sm:gap-5">
        <div className="rounded-[26px] bg-ink p-5 text-white">
          <p className="flex items-center justify-between text-sm text-white/60">
            Meta
            <select
              value={plan.year}
              onChange={(e) => setPlan((p) => ({ ...p, year: Number(e.target.value) }))}
              aria-label="Ano do planejamento"
              className="rounded-full bg-white/10 px-2 py-0.5 text-xs text-white outline-none"
            >
              {[now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1].map((y) => (
                <option key={y} value={y} className="text-ink">
                  {y}
                </option>
              ))}
            </select>
          </p>
          <p className="mt-1 text-3xl font-light">{brlShort(plan.goal)}</p>
          <p className="text-xs text-white/55">soma das metas mensais</p>
        </div>
        <div className="rounded-[26px] bg-acid p-5">
          <p className="text-sm text-ink/60">Vendido</p>
          <p className="mt-1 text-3xl font-light">{brlShort(sold)}</p>
          <p className="text-xs text-ink/60">{plan.goal ? Math.round((sold / plan.goal) * 100) : 0}% da meta · oportunidades ganhas</p>
        </div>
        <div className="rounded-[26px] bg-white p-5">
          <p className="text-sm text-neutral-500">Falta</p>
          <p className="mt-1 text-3xl font-light">{brlShort(Math.max(0, plan.goal - sold))}</p>
          <p className="text-xs text-neutral-500">até dezembro</p>
        </div>
        <div className="rounded-[26px] bg-white p-5">
          <p className="text-sm text-neutral-500">Ações planejadas</p>
          <p className="mt-1 text-3xl font-light">
            {plan.actions.filter((a) => a.done).length}/{plan.actions.length}
          </p>
          <p className="text-xs text-neutral-500">concluídas</p>
        </div>
      </div>

      <section className={whiteCard}>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <SectionTitle icon={<CalendarRange />} title={`Planejamento de ${plan.year}`} subtitle="Meta x vendido x previsão (oportunidades abertas pela chance do estágio)" />
          <div className="flex flex-wrap items-center gap-3 text-xs text-neutral-600">
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-sm bg-[#C6BDFF]" /> Meta
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-sm bg-ink" /> Vendido
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-sm bg-[#9B8CFF]" /> Previsão
            </span>
            <Button variant="light" size="sm" className="h-8 px-3" onClick={() => setPlan((p) => ({ ...p, monthly: Array.from({ length: 12 }, () => p.goal / 12) }))}>
              Distribuir meta igualmente
            </Button>
          </div>
        </div>
        <div className="mt-6 overflow-x-auto">
          <div className="flex h-56 min-w-[640px] items-end gap-2">
            {MONTHS.map((m, i) => (
              <div key={m} className="flex h-full flex-1 flex-col items-center gap-1.5">
                <div className="flex w-full flex-1 items-end justify-center gap-1">
                  <div className="w-1/3 self-end rounded-t-md bg-[#C6BDFF]" style={{ height: `${(plan.monthly[i] / max) * 100}%` }} title={`Meta ${brl.format(plan.monthly[i])}`} />
                  <div className="flex h-full w-1/3 flex-col justify-end">
                    <div className="w-full rounded-t-md bg-[#9B8CFF]" style={{ height: `${(forecast[i] / max) * 100}%` }} title={`Previsão ${brl.format(forecast[i])}`} />
                    <div className={cn("w-full bg-ink", !forecast[i] && "rounded-t-md")} style={{ height: `${(realized[i] / max) * 100}%` }} title={`Vendido ${brl.format(realized[i])}`} />
                  </div>
                </div>
                <span className={cn("rounded-full px-2 text-xs", i === curMonth ? "bg-acid font-medium" : "text-neutral-500")}>{m}</span>
              </div>
            ))}
          </div>
        </div>
        {Math.abs(monthlySum - plan.goal) > 1 && <p className="mt-2 text-xs text-amber-700">A soma das metas mensais é {brl.format(monthlySum)}.</p>}
      </section>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {MONTHS.map((m, i) => {
          const actions = plan.actions.filter((a) => a.month === i);
          const pct = plan.monthly[i] ? Math.min(100, Math.round((realized[i] / plan.monthly[i]) * 100)) : 0;
          return (
            <section key={m} className={cn(whiteCard, "flex flex-col p-4 sm:p-5", i === curMonth && "ring-2 ring-acid", i < curMonth && "opacity-80")}>
              <div className="flex items-center justify-between">
                <p className="text-lg font-medium">
                  {m}
                  {i % 3 === 0 && <span className="ml-2 text-xs font-normal text-neutral-400">T{i / 3 + 1}</span>}
                </p>
                {i === curMonth && <span className="rounded-full bg-acid px-2 py-0.5 text-[11px]">mês atual</span>}
              </div>
              <label className="mt-2 flex items-center gap-2 text-xs text-neutral-500">
                Meta
                <input
                  key={plan.monthly[i]}
                  defaultValue={Math.round(plan.monthly[i]).toLocaleString("pt-BR")}
                  onBlur={(e) => setMonthly(i, e.target.value)}
                  aria-label={`Meta de ${m}`}
                  className="h-8 min-w-0 flex-1 rounded-full bg-[#161616] text-white px-3 text-sm text-ink outline-none focus-visible:ring-2 focus-visible:ring-acid"
                />
              </label>
              <div className="mt-2 flex justify-between text-xs text-neutral-600">
                <span>Vendido {brlShort(realized[i])}</span>
                <span>{pct}%</span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#161616] text-white">
                <div className="h-full rounded-full bg-ink" style={{ width: `${pct}%` }} />
              </div>
              <ul className="mt-3 space-y-1.5">
                {actions.map((a) => (
                  <ActionItem key={a.id} id={a.id} />
                ))}
              </ul>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  addAction(i);
                }}
                className="mt-auto pt-3"
              >
                <div className="flex gap-1.5">
                  <input
                    value={text[i] ?? ""}
                    onChange={(e) => setText((x) => ({ ...x, [i]: e.target.value }))}
                    placeholder="Nova ação..."
                    aria-label={`Nova ação em ${m}`}
                    className="h-9 min-w-0 flex-1 rounded-full bg-[#161616] text-white px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-acid"
                  />
                  <button type="submit" aria-label={`Adicionar ação em ${m}`} className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-ink text-acid">
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
                {(text[i] ?? "").trim() && (
                  <select value={client[i] ?? ""} onChange={(e) => setClient((x) => ({ ...x, [i]: e.target.value }))} aria-label="Cliente da ação" className="mt-1.5 h-8 w-full rounded-full bg-[#161616] text-white px-3 text-xs outline-none">
                    <option value="">Sem cliente</option>
                    {store.clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {clientName(c)}
                      </option>
                    ))}
                  </select>
                )}
              </form>
            </section>
          );
        })}
      </div>
    </div>
  );
}
