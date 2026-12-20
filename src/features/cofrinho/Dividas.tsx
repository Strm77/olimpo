/** Dívidas e parcelamentos: visão consolidada, detalhe com cronograma, pagamentos e antecipações. */
import { useMemo, useState, type FormEvent } from "react";
import { Check, FastForward, Pencil, Plus, Trash2, Undo2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { addMonths, debtDue, monthKey, shortDate, todayIso, type Debt } from "./data";
import { debtBalanceAt, debtInfo, endOfMonth, fmt, mesCurto, mesNome, round2, sum } from "./engine";
import type { CofrinhoStore } from "./store";
import { Badge, Bar, Btn, C, Empty, IconBtn, inp, Kpi, lbl, moneyStr, panel, parseMoney, h2, sub, Sheet, useConfirm, useToast } from "./kit";

const now = () => new Date().toISOString();
const logD = (d: Debt, what: string): Debt => ({ ...d, history: [...(d.history ?? []), { at: now(), what }] });

export function Dividas({ store }: { store: CofrinhoStore }) {
  const { debts, setDebts } = store;
  const today = todayIso();
  const [editing, setEditing] = useState<Debt | "new" | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const { toast, node: toastNode } = useToast();
  const infos = useMemo(() => debts.map((d) => ({ d, i: debtInfo(d, today) })), [debts, today]);
  const active = infos.filter((x) => !x.i.done);
  const total = sum(debts, (d) => d.total);
  const pago = sum(infos, (x) => x.i.totalPaid);
  const restante = sum(infos, (x) => x.i.balance);
  const mensal = sum(active, (x) => (x.i.next ? x.i.parcel : 0));
  const quitacao = active.map((x) => x.i.payoff!).filter(Boolean).sort().at(-1);
  const openDebt = debts.find((d) => d.id === open);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 2xl:grid-cols-6">
        <Kpi label="Total das dívidas" value={fmt(total)} info="Soma do valor total a pagar de todas as dívidas cadastradas." />
        <Kpi label="Já pago" value={fmt(pago)} tone="verde" info="Parcelas marcadas como pagas mais o valor efetivamente pago em antecipações." />
        <Kpi label="Restante" value={fmt(restante)} tone={restante > 0 ? "vermelho" : "cinza"} info="Saldo devedor: o total menos as parcelas pagas e antecipadas (pelo valor da parcela)." />
        <Kpi label="Dívidas ativas" value={String(active.length)} info="Dívidas com pelo menos uma parcela em aberto." />
        <Kpi label="Parcelas no mês" value={fmt(mensal)} tone="amarelo" info="Quanto as dívidas ativas comprometem por mês (uma parcela de cada)." />
        <Kpi label="Previsão de quitação" value={quitacao ? mesCurto(monthKey(quitacao)) + "/" + quitacao.slice(2, 4) : "—"} tone="azul" info="Vencimento da última parcela em aberto entre todas as dívidas, se tudo for pago em dia." />
      </div>

      <Evolucao debts={debts} />

      <section className={panel} aria-label="Dívidas">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className={h2}>Dívidas e parcelamentos</h2>
            <p className={sub}>Toque numa dívida para ver o cronograma, pagar, antecipar e o histórico.</p>
          </div>
          <Btn kind="primary" onClick={() => setEditing("new")}>
            <Plus /> Nova dívida
          </Btn>
        </div>
        {editing && (
          <DebtForm
            debt={editing === "new" ? undefined : editing}
            onCancel={() => setEditing(null)}
            onSave={(d, msg) => {
              setDebts((l) => (l.some((x) => x.id === d.id) ? l.map((x) => (x.id === d.id ? d : x)) : [...l, d]));
              setEditing(null);
              toast(msg);
            }}
          />
        )}
        <ul className="mt-4 grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
          {debts.length === 0 && !editing && (
            <li className="md:col-span-2 2xl:col-span-3">
              <Empty>Nenhuma dívida cadastrada.</Empty>
            </li>
          )}
          {infos.map(({ d, i }) => (
            <li key={d.id}>
              <button type="button" onClick={() => setOpen(d.id)} className="block w-full rounded-2xl border border-[#1f1f1f] bg-[#151515] p-4 text-left transition-colors hover:border-[#3a3a3a]">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="break-words font-bold">{d.name}</p>
                    <p className="text-xs text-[#8a8a85]">{d.creditor || "—"}</p>
                  </div>
                  {i.done ? <Badge tone="verde">Quitada</Badge> : i.next?.late ? <Badge tone="vermelho">Atrasada</Badge> : <Badge tone="cinza">{i.pct}%</Badge>}
                </div>
                <div className="mt-3">
                  <Bar pct={i.pct} color={i.done ? C.verde : C.azul} />
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                  <dt className="text-[#8a8a85]">Contratado</dt>
                  <dd className="text-right tabular-nums">{fmt(d.original ?? d.total)}</dd>
                  <dt className="text-[#8a8a85]">Já pago</dt>
                  <dd className="text-right tabular-nums text-[#4be38d]">{fmt(i.totalPaid)}</dd>
                  <dt className="text-[#8a8a85]">Saldo devedor</dt>
                  <dd className="text-right font-bold tabular-nums">{fmt(i.balance)}</dd>
                  <dt className="text-[#8a8a85]">Parcelas</dt>
                  <dd className="text-right tabular-nums">
                    {i.settledN}/{d.installments} · faltam {i.remainingN}
                  </dd>
                  <dt className="text-[#8a8a85]">Próxima</dt>
                  <dd className={cn("text-right tabular-nums", i.next?.late && "text-[#ff6b5a]")}>{i.next ? `${i.next.k}ª · ${shortDate(i.next.due)} · ${fmt(i.parcel)}` : "—"}</dd>
                  <dt className="text-[#8a8a85]">Quitação</dt>
                  <dd className="text-right tabular-nums">{i.payoff ? shortDate(i.payoff) : "quitada"}</dd>
                </dl>
              </button>
            </li>
          ))}
        </ul>
      </section>

      {openDebt && <DebtSheet store={store} debt={openDebt} onClose={() => setOpen(null)} onEdit={() => (setEditing(openDebt), setOpen(null))} toast={toast} />}
      {toastNode}
    </div>
  );
}

/* ======================= evolução do endividamento ======================= */
function Evolucao({ debts }: { debts: Debt[] }) {
  const cur = monthKey(todayIso());
  const data = useMemo(() => {
    if (!debts.length) return [];
    const start = debts.map((d) => d.start).sort()[0];
    const from = start < addMonths(cur, -11) ? addMonths(cur, -11) : start;
    const out: { m: string; v: number; proj: boolean }[] = [];
    for (let m = from; m <= addMonths(cur, 6); m = addMonths(m, 1)) {
      if (m <= cur) out.push({ m, v: sum(debts, (d) => debtBalanceAt(d, endOfMonth(m))), proj: false });
      else {
        /* projeção: saldo devedor se as parcelas forem pagas em dia */
        const v = sum(debts, (d) => {
          const i = debtInfo(d);
          const due = i.open.filter((k) => monthKey(debtDue(d, k)) <= m).length;
          return round2(Math.max(0, i.balance - due * i.parcel));
        });
        out.push({ m, v, proj: true });
      }
    }
    return out;
  }, [debts, cur]);
  if (!data.length) return null;
  const max = Math.max(1, ...data.map((d) => d.v));
  return (
    <section className={panel} aria-label="Evolução do endividamento">
      <h2 className={h2}>Evolução do endividamento</h2>
      <p className={sub}>Saldo devedor no fim de cada mês · as barras claras são projeção com pagamentos em dia</p>
      <div className="mt-4 flex h-40 items-end gap-1" role="img" aria-label="Gráfico do saldo devedor por mês">
        {data.map((d) => (
          <div key={d.m} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1" title={`${mesNome(d.m)}: ${fmt(d.v)}`}>
            <div className="w-full rounded-t-md" style={{ height: `${(d.v / max) * 100}%`, background: d.proj ? "#3a2420" : C.vermelho, minHeight: d.v ? 2 : 0 }} />
            <span className={cn("text-[9px]", d.m === cur ? "font-bold text-[#f4f4f0]" : "text-[#5c5c58]")}>{mesCurto(d.m)}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ======================= detalhe ======================= */
function DebtSheet({ store, debt, onClose, onEdit, toast }: { store: CofrinhoStore; debt: Debt; onClose: () => void; onEdit: () => void; toast: (m: string) => void }) {
  const { setDebts } = store;
  const today = todayIso();
  const i = debtInfo(debt, today);
  const { confirm, node } = useConfirm();
  const [ant, setAnt] = useState(false);
  const set = (fn: (d: Debt) => Debt) => setDebts((l) => l.map((x) => (x.id === debt.id ? fn(x) : x)));
  const antSet = new Set((debt.prepayments ?? []).flatMap((p) => p.parcels));
  const payParcel = (k: number, date = today) =>
    set((d) => (d.paid[k] ? d : logD({ ...d, paid: { ...d.paid, [k]: date } }, `Parcela ${k} paga em ${shortDate(date)}`)));
  const unpay = (k: number) =>
    confirm(`Desfazer o pagamento da parcela ${k}?`, () =>
      set((d) => {
        const paid = { ...d.paid };
        delete paid[k];
        return logD({ ...d, paid }, `Pagamento da parcela ${k} desfeito`);
      })
    );
  const payments = [
    ...Object.entries(debt.paid).map(([k, date]) => ({ date, text: `Parcela ${k}`, value: i.parcel, id: 0 })),
    ...(debt.prepayments ?? []).map((p) => ({ date: p.date, text: `Antecipação de ${p.parcels.length} parcela(s)${p.discount ? ` · desconto informado ${fmt(p.discount)}` : ""}`, value: p.paid, id: p.id })),
  ].sort((a, b) => (a.date < b.date ? 1 : -1));
  const next3 = i.open.slice(0, 3);

  return (
    <Sheet title={debt.name} onClose={onClose} wide>
      <div className="space-y-5">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {(
            [
              ["Contratado", fmt(debt.original ?? debt.total)],
              ["Total a pagar", fmt(debt.total)],
              ["Já pago", fmt(i.totalPaid)],
              ["Saldo devedor", fmt(i.balance)],
              ["Parcela", fmt(i.parcel)],
              ["Pagas", `${i.paidN}${i.antN ? ` + ${i.antN} antec.` : ""}`],
              ["Restantes", String(i.remainingN)],
              ["Quitação", i.payoff ? shortDate(i.payoff) : "quitada"],
            ] as const
          ).map(([k, v]) => (
            <div key={k} className="rounded-xl bg-[#151515] p-3">
              <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#8a8a85]">{k}</p>
              <p className="mt-1 font-extrabold tabular-nums">{v}</p>
            </div>
          ))}
        </div>
        <div>
          <Bar pct={i.pct} color={i.done ? C.verde : C.azul} />
          <p className="mt-1 text-xs text-[#8a8a85]">
            {i.pct}% quitado · {debt.creditor || "sem instituição"}
            {debt.rate ? ` · juros ${String(debt.rate).replace(".", ",")}% a.m.` : ""}
          </p>
          {debt.notes && <p className="mt-1 text-sm text-[#bdbdb8]">{debt.notes}</p>}
        </div>

        <div className="flex flex-wrap gap-2">
          {i.next && (
            <Btn kind="ok" onClick={() => (payParcel(i.next!.k), toast(`Parcela ${i.next!.k} paga.`))}>
              <Check /> Pagar parcela {i.next.k}
            </Btn>
          )}
          {i.remainingN > 0 && (
            <Btn onClick={() => setAnt((a) => !a)} aria-expanded={ant}>
              <FastForward /> Antecipar parcelas
            </Btn>
          )}
          <Btn onClick={onEdit}>
            <Pencil /> Editar
          </Btn>
          <Btn
            kind="danger"
            onClick={() =>
              confirm(`Excluir a dívida "${debt.name}" inteira? Pagamentos e antecipações dela saem do saldo e do histórico.`, () => {
                setDebts((l) => l.filter((x) => x.id !== debt.id));
                onClose();
                toast("Dívida excluída.");
              })
            }
          >
            <Trash2 /> Excluir dívida
          </Btn>
        </div>

        {ant && (
          <Antecipar
            debt={debt}
            open={i.open}
            parcel={i.parcel}
            onCancel={() => setAnt(false)}
            onSave={(parcels, paid, date, discount) => {
              set((d) =>
                logD(
                  { ...d, prepayments: [...(d.prepayments ?? []), { id: Date.now(), date, parcels, paid, discount }] },
                  `Antecipou ${parcels.length} parcela(s) (${parcels.join(", ")}) pagando ${fmt(paid)}${discount ? `, desconto ${fmt(discount)}` : ""}`
                )
              );
              setAnt(false);
              toast("Antecipação registrada. Cronograma atualizado.");
            }}
          />
        )}

        {next3.length > 0 && (
          <div>
            <p className={lbl}>Próximos vencimentos</p>
            <ul className="space-y-1">
              {next3.map((k) => (
                <li key={k} className="flex items-center justify-between rounded-lg bg-[#151515] px-3 py-2 text-sm">
                  <span>
                    {k}ª parcela · {shortDate(debtDue(debt, k))}
                  </span>
                  <span className={cn("tabular-nums", debtDue(debt, k) < today && "text-[#ff6b5a]")}>{fmt(i.parcel)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div>
          <p className={lbl}>Cronograma de parcelas</p>
          <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
            {Array.from({ length: debt.installments }, (_, n) => n + 1).map((k) => {
              const paid = debt.paid[k];
              const isAnt = antSet.has(k);
              const due = debtDue(debt, k);
              const late = !paid && !isAnt && due < today;
              return (
                <button
                  key={k}
                  type="button"
                  disabled={isAnt}
                  onClick={() => (paid ? unpay(k) : payParcel(k))}
                  aria-label={`Parcela ${k}, ${paid ? "paga" : isAnt ? "antecipada" : late ? "atrasada" : "em aberto"}`}
                  className={cn(
                    "rounded-lg border p-2 text-left text-[11px] transition-colors disabled:cursor-default",
                    paid ? "border-[#1f4a2f] bg-[#0f2418]" : isAnt ? "border-[#2c2c4a] bg-[#14142a]" : late ? "border-[#5a2a24] bg-[#1d0f0d]" : "border-[#262626] hover:bg-[#1a1a1a]"
                  )}
                >
                  <span className="block font-bold">{k}ª</span>
                  <span className="block text-[#8a8a85]">{shortDate(due)}</span>
                  <span className="block" style={{ color: paid ? C.verde : isAnt ? "#9b8cff" : late ? C.vermelho : C.cinza }}>
                    {paid ? `pago ${shortDate(paid)}` : isAnt ? "antecipada" : late ? "atrasada" : "aberta"}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="mt-1 text-[11px] text-[#5c5c58]">Toque numa parcela para marcar como paga ou desfazer.</p>
        </div>

        <div>
          <p className={lbl}>Histórico de pagamentos</p>
          {payments.length === 0 ? (
            <p className="text-sm text-[#8a8a85]">Nenhum pagamento ainda.</p>
          ) : (
            <ul className="space-y-1">
              {payments.map((p, n) => (
                <li key={n} className="flex items-center gap-2 rounded-lg bg-[#151515] px-3 py-2 text-sm">
                  <span className="w-20 shrink-0 text-xs text-[#8a8a85]">{shortDate(p.date)}</span>
                  <span className="min-w-0 flex-1 break-words">{p.text}</span>
                  <span className="tabular-nums">{fmt(p.value)}</span>
                  {p.id > 0 && (
                    <IconBtn
                      label="Desfazer antecipação"
                      onClick={() =>
                        confirm("Desfazer esta antecipação? As parcelas voltam para o cronograma.", () =>
                          set((d) => logD({ ...d, prepayments: (d.prepayments ?? []).filter((x) => x.id !== p.id) }, "Antecipação desfeita"))
                        )
                      }
                    >
                      <Undo2 />
                    </IconBtn>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        {(debt.history?.length ?? 0) > 0 && (
          <div>
            <p className={lbl}>Histórico de alterações</p>
            <ul className="space-y-0.5 text-xs text-[#bdbdb8]">
              {[...(debt.history ?? [])].reverse().map((h, n) => (
                <li key={n}>
                  {new Date(h.at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })} — {h.what}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      {node}
    </Sheet>
  );
}

function Antecipar({ debt, open, parcel, onSave, onCancel }: { debt: Debt; open: number[]; parcel: number; onSave: (parcels: number[], paid: number, date: string, discount?: number) => void; onCancel: () => void }) {
  const [n, setN] = useState("1");
  const [which, setWhich] = useState<"ultimas" | "proximas">("ultimas");
  const [paid, setPaid] = useState("");
  const [date, setDate] = useState(todayIso());
  const [disc, setDisc] = useState("");
  const [err, setErr] = useState("");
  const k = Math.max(0, Math.round(Number(n)) || 0);
  const parcels = which === "ultimas" ? open.slice(-k) : open.slice(0, k);
  const nominal = round2(k * parcel);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!(k >= 1 && k <= open.length)) return setErr(`Escolha de 1 a ${open.length} parcelas.`);
    const v = parseMoney(paid);
    if (v === null) return setErr("Informe o valor efetivamente pago.");
    const d = disc.trim() ? parseMoney(disc, true) : undefined;
    if (disc.trim() && d === null) return setErr("Desconto inválido.");
    if (date > todayIso()) return setErr("A data não pode ser no futuro.");
    onSave(parcels, v, date, d ?? undefined);
  };
  return (
    <form onSubmit={submit} className="rounded-2xl border border-dashed border-[#3a3a3a] bg-[#0b0b0b] p-4" aria-label="Antecipar parcelas">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <label>
          <span className={lbl}>Quantidade</span>
          <input value={n} onChange={(e) => setN(e.target.value)} inputMode="numeric" className={inp} />
        </label>
        <label>
          <span className={lbl}>Quais</span>
          <select value={which} onChange={(e) => setWhich(e.target.value as typeof which)} className={inp}>
            <option value="ultimas">Últimas parcelas</option>
            <option value="proximas">Próximas parcelas</option>
          </select>
        </label>
        <label>
          <span className={lbl}>Valor pago</span>
          <input value={paid} onChange={(e) => setPaid(e.target.value)} inputMode="decimal" placeholder={moneyStr(nominal)} className={inp} />
        </label>
        <label>
          <span className={lbl}>Data</span>
          <input type="date" value={date} max={todayIso()} onChange={(e) => setDate(e.target.value)} className={inp} />
        </label>
        <label>
          <span className={lbl}>Desconto (opcional)</span>
          <input value={disc} onChange={(e) => setDisc(e.target.value)} inputMode="decimal" placeholder="só se houve" className={inp} />
        </label>
      </div>
      <p className="mt-2 text-xs text-[#8a8a85]">
        {k >= 1 && k <= open.length ? `Parcelas ${parcels.join(", ")} de ${debt.name} · valor nominal ${fmt(nominal)}.` : ""} O saldo devedor cai pelo valor nominal das parcelas; do seu saldo sai só o valor pago. Desconto só é registrado se você informar.
      </p>
      {err && (
        <p role="alert" className="mt-2 text-sm text-[#ff8b7d]">
          {err}
        </p>
      )}
      <div className="mt-3 flex justify-end gap-2">
        <Btn onClick={onCancel}>Cancelar</Btn>
        <Btn kind="primary" type="submit">
          <Check /> Registrar antecipação
        </Btn>
      </div>
    </form>
  );
}

/* ======================= cadastro ======================= */
function DebtForm({ debt, onSave, onCancel }: { debt?: Debt; onSave: (d: Debt, msg: string) => void; onCancel: () => void }) {
  const cur = monthKey(todayIso());
  const [name, setName] = useState(debt?.name ?? "");
  const [creditor, setCreditor] = useState(debt?.creditor ?? "");
  const [original, setOriginal] = useState(debt?.original ? moneyStr(debt.original) : "");
  const [total, setTotal] = useState(debt ? moneyStr(debt.total) : "");
  const [n, setN] = useState(String(debt?.installments ?? 12));
  const [parcel, setParcel] = useState(debt?.parcel ? moneyStr(debt.parcel) : "");
  const [start, setStart] = useState(debt ? `${debt.start}-${String(debt.dueDay).padStart(2, "0")}` : `${cur}-10`);
  const [alreadyPaid, setAlreadyPaid] = useState("0");
  const [rate, setRate] = useState(debt?.rate ? String(debt.rate).replace(".", ",") : "");
  const [notes, setNotes] = useState(debt?.notes ?? "");
  const [err, setErr] = useState("");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const k = Math.round(Number(n));
    const p = parcel.trim() ? parseMoney(parcel) : null;
    let t = parseMoney(total);
    if (t === null && p) t = round2(p * k);
    if (!name.trim()) return setErr("Dê um nome à dívida.");
    if (!(k >= 1 && k <= 600)) return setErr("Parcelas entre 1 e 600.");
    if (t === null) return setErr("Informe o valor total a pagar (ou o valor da parcela).");
    if (parcel.trim() && p === null) return setErr("Valor da parcela inválido.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(start)) return setErr("Informe a data da 1ª parcela.");
    const o = original.trim() ? parseMoney(original) : undefined;
    const r = rate.trim() ? Number(rate.replace(",", ".")) : undefined;
    if (r !== undefined && !(r >= 0 && r < 100)) return setErr("Juros inválidos.");
    const startM = start.slice(0, 7);
    const dueDay = Number(start.slice(8, 10));
    const base: Debt = debt
      ? { ...debt, name: name.trim(), creditor: creditor.trim(), total: t, installments: k, dueDay, start: startM, parcel: p ?? undefined, original: o ?? undefined, rate: r, notes: notes.trim() || undefined }
      : { id: Date.now(), name: name.trim(), creditor: creditor.trim(), total: t, installments: k, dueDay, start: startM, paid: {}, parcel: p ?? undefined, original: o ?? undefined, rate: r, notes: notes.trim() || undefined };
    if (debt) {
      /* parcelas pagas fora do novo prazo saem; as demais continuam */
      const paid = Object.fromEntries(Object.entries(debt.paid).filter(([kk]) => Number(kk) <= k));
      return onSave(logD({ ...base, paid }, "Dados da dívida editados"), "Dívida atualizada.");
    }
    const ja = Math.max(0, Math.min(k, Math.round(Number(alreadyPaid)) || 0));
    const paid: Record<number, string> = {};
    for (let x = 1; x <= ja; x++) paid[x] = debtDue(base, x) < todayIso() ? debtDue(base, x) : todayIso();
    onSave(logD({ ...base, paid }, `Cadastrada${ja ? ` com ${ja} parcela(s) já paga(s)` : ""}`), "Dívida cadastrada.");
  };
  return (
    <form onSubmit={submit} className="mt-4 rounded-2xl border border-dashed border-[#3a3a3a] bg-[#0b0b0b] p-4" aria-label={debt ? "Editar dívida" : "Nova dívida"}>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="sm:col-span-2">
          <span className={lbl}>Nome da dívida</span>
          <input value={name} onChange={(e) => setName(e.target.value)} className={inp} autoFocus />
        </label>
        <label>
          <span className={lbl}>Instituição</span>
          <input value={creditor} onChange={(e) => setCreditor(e.target.value)} className={inp} />
        </label>
        <label>
          <span className={lbl}>Valor original</span>
          <input value={original} onChange={(e) => setOriginal(e.target.value)} inputMode="decimal" placeholder="opcional" className={inp} />
        </label>
        <label>
          <span className={lbl}>Total a pagar</span>
          <input value={total} onChange={(e) => setTotal(e.target.value)} inputMode="decimal" className={inp} />
        </label>
        <label>
          <span className={lbl}>Nº de parcelas</span>
          <input value={n} onChange={(e) => setN(e.target.value)} inputMode="numeric" className={inp} />
        </label>
        <label>
          <span className={lbl}>Valor da parcela</span>
          <input value={parcel} onChange={(e) => setParcel(e.target.value)} inputMode="decimal" placeholder="total ÷ parcelas" className={inp} />
        </label>
        <label>
          <span className={lbl}>1ª parcela</span>
          <input type="date" value={start} onChange={(e) => setStart(e.target.value)} className={inp} />
        </label>
        {!debt && (
          <label>
            <span className={lbl}>Parcelas já pagas</span>
            <input value={alreadyPaid} onChange={(e) => setAlreadyPaid(e.target.value)} inputMode="numeric" className={inp} />
          </label>
        )}
        <label>
          <span className={lbl}>Juros % a.m.</span>
          <input value={rate} onChange={(e) => setRate(e.target.value)} inputMode="decimal" placeholder="se informado" className={inp} />
        </label>
        <label className="sm:col-span-2">
          <span className={lbl}>Observações</span>
          <input value={notes} onChange={(e) => setNotes(e.target.value)} className={inp} />
        </label>
      </div>
      {err && (
        <p role="alert" className="mt-2 text-sm text-[#ff8b7d]">
          {err}
        </p>
      )}
      <div className="mt-3 flex justify-end gap-2">
        <Btn onClick={onCancel}>Cancelar</Btn>
        <Btn kind="primary" type="submit">
          <Check /> Salvar
        </Btn>
      </div>
    </form>
  );
}
