/** Metas: objetivos com prazo, planejamento mensal, depósitos e retiradas com histórico. */
import { useState, type FormEvent } from "react";
import { ArrowDownToLine, ArrowUpFromLine, Check, Pencil, Plus, Target, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { addMonths, monthKey, shortDate, todayIso, type Goal } from "./data";
import { fmt, goalInfo, mesCurto, mesNome, sum } from "./engine";
import type { CofrinhoStore } from "./store";
import { Badge, Bar, Btn, C, Empty, IconBtn, inp, Kpi, lbl, moneyStr, panel, parseMoney, h2, sub, useConfirm, useToast } from "./kit";

const CATS = ["Reserva de emergência", "Carro", "Viagem", "Casa", "Curso", "Equipamentos", "Pessoal", "Outros"];
const PRIO = { alta: { label: "Alta", tone: "vermelho" }, media: { label: "Média", tone: "amarelo" }, baixa: { label: "Baixa", tone: "cinza" } } as const;

export function Metas({ store }: { store: CofrinhoStore }) {
  const { goals, setGoals, deposits, setDeposits } = store;
  const [editing, setEditing] = useState<Goal | "new" | null>(null);
  const { confirm, node } = useConfirm();
  const { toast, node: toastNode } = useToast();
  const guardado = sum(goals, (g) => g.saved);
  const alvo = sum(goals, (g) => g.target);
  const cur = monthKey(todayIso());
  const noMes = sum(deposits.filter((d) => monthKey(d.date) === cur), (d) => d.amount);
  const order = [...goals].sort((a, b) => {
    const p = { alta: 0, media: 1, baixa: 2 };
    return (p[a.priority ?? "media"] - p[b.priority ?? "media"]) || (a.deadline ?? "9999").localeCompare(b.deadline ?? "9999");
  });

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Guardado" value={fmt(guardado)} tone="verde" info="Soma do que está guardado em todas as metas." />
        <Kpi label="Objetivo total" value={fmt(alvo)} info="Soma dos valores desejados de todas as metas." />
        <Kpi label="Falta" value={fmt(Math.max(0, alvo - guardado))} tone="azul" info="Quanto ainda falta para completar todas as metas." />
        <Kpi label="Guardado no mês" value={fmt(noMes)} tone={noMes < 0 ? "vermelho" : "verde"} info="Depósitos menos retiradas deste mês. Depósitos saem do saldo atual; retiradas voltam." />
      </div>
      <section className={panel} aria-label="Metas">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className={cn(h2, "flex items-center gap-2")}>
              <Target className="h-5 w-5 text-[#4be38d]" /> Metas
            </h2>
            <p className={sub}>Cada depósito sai do saldo uma vez só; a retirada devolve.</p>
          </div>
          <Btn kind="primary" onClick={() => setEditing("new")}>
            <Plus /> Nova meta
          </Btn>
        </div>
        {editing && (
          <GoalForm
            goal={editing === "new" ? undefined : editing}
            onCancel={() => setEditing(null)}
            onSave={(g) => {
              setGoals((l) => (l.some((x) => x.id === g.id) ? l.map((x) => (x.id === g.id ? g : x)) : [...l, g]));
              setEditing(null);
              toast("Meta salva.");
            }}
          />
        )}
        <ul className="mt-4 grid gap-3 lg:grid-cols-2">
          {goals.length === 0 && !editing && (
            <li className="lg:col-span-2">
              <Empty>Nenhuma meta ainda. Crie uma reserva de emergência, uma viagem ou o que quiser.</Empty>
            </li>
          )}
          {order.map((g) => (
            <GoalCard
              key={g.id}
              store={store}
              goal={g}
              toast={toast}
              onEdit={() => setEditing(g)}
              onDelete={() =>
                confirm(
                  deposits.some((d) => d.goalId === g.id)
                    ? `Excluir a meta "${g.name}"? Os ${fmt(g.saved)} guardados voltam para o saldo (os depósitos saem do histórico).`
                    : `Excluir a meta "${g.name}"?`,
                  () => {
                    setGoals((l) => l.filter((x) => x.id !== g.id));
                    setDeposits((l) => l.filter((d) => d.goalId !== g.id));
                    toast("Meta excluída.");
                  }
                )
              }
            />
          ))}
        </ul>
      </section>
      {node}
      {toastNode}
    </div>
  );
}

function GoalCard({ store, goal: g, onEdit, onDelete, toast }: { store: CofrinhoStore; goal: Goal; onEdit: () => void; onDelete: () => void; toast: (m: string) => void }) {
  const { deposits, moveGoal } = store;
  const info = goalInfo(g, deposits);
  const [mode, setMode] = useState<"dep" | "ret" | null>(null);
  const [val, setVal] = useState("");
  const [date, setDate] = useState(todayIso());
  const [desc, setDesc] = useState("");
  const [hist, setHist] = useState(false);
  const cur = monthKey(todayIso());
  const months = Array.from({ length: 6 }, (_, i) => addMonths(cur, i - 5));
  const maxM = Math.max(1, ...months.map((m) => Math.abs(info.byMonth.get(m) ?? 0)));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const v = parseMoney(val);
    if (v === null) return toast("Informe um valor maior que zero.");
    if (date > todayIso()) return toast("A data não pode ser no futuro.");
    if (mode === "ret" && v > g.saved) return toast(`Só há ${fmt(g.saved)} guardados nesta meta.`);
    if (moveGoal(g.id, mode === "ret" ? -v : v, date, desc.trim() || undefined)) {
      toast(mode === "ret" ? "Retirada registrada." : info.restante - v <= 0 ? "Meta atingida! 🎉" : "Depósito registrado.");
      setMode(null);
      setVal("");
      setDesc("");
    }
  };

  return (
    <li className={cn("rounded-2xl border p-4", info.atingida ? "border-[#1f4a2f] bg-[#0d1a12]" : "border-[#1f1f1f] bg-[#151515]")}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="break-words text-lg font-extrabold tracking-[-0.02em]">{g.name}</p>
          <p className="text-xs text-[#8a8a85]">
            {g.category ?? "Sem categoria"}
            {g.deadline ? ` · até ${shortDate(g.deadline)}` : ""}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {info.atingida ? <Badge tone="verde">Atingida</Badge> : <Badge tone={PRIO[g.priority ?? "media"].tone}>{PRIO[g.priority ?? "media"].label}</Badge>}
          <IconBtn label={`Editar meta ${g.name}`} onClick={onEdit}>
            <Pencil />
          </IconBtn>
          <IconBtn label={`Excluir meta ${g.name}`} onClick={onDelete}>
            <Trash2 />
          </IconBtn>
        </div>
      </div>
      {g.description && <p className="mt-1 text-sm text-[#bdbdb8]">{g.description}</p>}
      <div className="mt-3 flex items-end justify-between gap-2">
        <p className="text-2xl font-extrabold tabular-nums tracking-[-0.03em] text-[#4be38d]">{fmt(g.saved)}</p>
        <p className="text-sm tabular-nums text-[#8a8a85]">de {fmt(g.target)}</p>
      </div>
      <div className="mt-2">
        <Bar pct={info.pct} color={C.verde} />
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
        <dt className="text-[#8a8a85]">Concluído</dt>
        <dd className="text-right tabular-nums">{info.pct}%</dd>
        <dt className="text-[#8a8a85]">Falta</dt>
        <dd className="text-right tabular-nums">{fmt(info.restante)}</dd>
        {info.mensal !== null && (
          <>
            <dt className="text-[#8a8a85]">Guardar por mês</dt>
            <dd className="text-right font-bold tabular-nums text-[#9b8cff]">
              {fmt(info.mensal)} <span className="font-normal text-[#8a8a85]">({info.mesesPrazo} mês/meses)</span>
            </dd>
          </>
        )}
        <dt className="text-[#8a8a85]">Prazo estimado</dt>
        <dd className="text-right tabular-nums">{info.atingida ? "atingida" : info.estimativa ? `${mesNome(info.estimativa)} (no ritmo atual)` : "sem depósitos recentes"}</dd>
      </dl>
      <div className="mt-3 flex h-12 items-end gap-1" role="img" aria-label="Evolução mensal da meta">
        {months.map((m) => {
          const v = info.byMonth.get(m) ?? 0;
          return (
            <div key={m} className="flex h-full flex-1 flex-col items-center justify-end" title={`${mesNome(m)}: ${fmt(v)}`}>
              <div className="w-full rounded-t" style={{ height: `${(Math.abs(v) / maxM) * 100}%`, minHeight: v ? 2 : 0, background: v < 0 ? C.vermelho : C.verde }} />
              <span className="text-[9px] text-[#5c5c58]">{mesCurto(m)}</span>
            </div>
          );
        })}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Btn kind="ok" onClick={() => setMode(mode === "dep" ? null : "dep")} aria-expanded={mode === "dep"}>
          <ArrowDownToLine /> Depositar
        </Btn>
        <Btn onClick={() => setMode(mode === "ret" ? null : "ret")} disabled={g.saved <= 0} aria-expanded={mode === "ret"}>
          <ArrowUpFromLine /> Retirar
        </Btn>
        {info.history.length > 0 && (
          <Btn onClick={() => setHist((h) => !h)} aria-expanded={hist}>
            Histórico ({info.history.length})
          </Btn>
        )}
      </div>
      {mode && (
        <form onSubmit={submit} className="mt-3 grid gap-2 rounded-xl bg-[#0b0b0b] p-3 sm:grid-cols-[110px_150px_minmax(0,1fr)_auto]" aria-label={mode === "dep" ? `Depositar em ${g.name}` : `Retirar de ${g.name}`}>
          <input value={val} onChange={(e) => setVal(e.target.value)} placeholder="Valor" aria-label="Valor" inputMode="decimal" className={inp} autoFocus />
          <input type="date" value={date} max={todayIso()} onChange={(e) => setDate(e.target.value)} aria-label="Data" className={inp} />
          <input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Descrição (opcional)" aria-label="Descrição" className={inp} />
          <Btn kind={mode === "dep" ? "ok" : "primary"} type="submit">
            <Check /> {mode === "dep" ? "Depositar" : "Retirar"}
          </Btn>
        </form>
      )}
      {hist && (
        <ul className="mt-3 space-y-1">
          {info.history.map((d) => (
            <li key={d.id} className="flex items-center gap-2 rounded-lg bg-[#0b0b0b] px-3 py-1.5 text-xs">
              <span className="w-16 shrink-0 text-[#8a8a85]">{shortDate(d.date)}</span>
              <span className="min-w-0 flex-1 break-words">{d.description ?? (d.amount >= 0 ? "Depósito" : "Retirada")}</span>
              <span className={cn("tabular-nums", d.amount < 0 ? "text-[#ff4fa3]" : "text-[#4be38d]")}>
                {d.amount < 0 ? "−" : "+"} {fmt(Math.abs(d.amount))}
              </span>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

function GoalForm({ goal, onSave, onCancel }: { goal?: Goal; onSave: (g: Goal) => void; onCancel: () => void }) {
  const [name, setName] = useState(goal?.name ?? "");
  const [target, setTarget] = useState(goal ? moneyStr(goal.target) : "");
  const [deadline, setDeadline] = useState(goal?.deadline ?? "");
  const [category, setCategory] = useState(goal?.category ?? "Reserva de emergência");
  const [priority, setPriority] = useState<NonNullable<Goal["priority"]>>(goal?.priority ?? "media");
  const [description, setDescription] = useState(goal?.description ?? "");
  const [err, setErr] = useState("");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const t = parseMoney(target);
    if (!name.trim() || t === null) return setErr("Informe o nome e o valor desejado.");
    if (deadline && deadline < todayIso()) return setErr("A data desejada já passou.");
    onSave({
      id: goal?.id ?? Date.now(),
      name: name.trim(),
      target: t,
      saved: goal?.saved ?? 0,
      deadline: deadline || undefined,
      category,
      priority,
      description: description.trim() || undefined,
      createdAt: goal?.createdAt ?? todayIso(),
    });
  };
  return (
    <form onSubmit={submit} className="mt-4 grid gap-3 rounded-2xl border border-dashed border-[#3a3a3a] bg-[#0b0b0b] p-4 sm:grid-cols-2 lg:grid-cols-5" aria-label={goal ? "Editar meta" : "Nova meta"}>
      <label className="sm:col-span-2">
        <span className={lbl}>Nome</span>
        <input value={name} onChange={(e) => setName(e.target.value)} className={inp} autoFocus />
      </label>
      <label>
        <span className={lbl}>Valor desejado</span>
        <input value={target} onChange={(e) => setTarget(e.target.value)} inputMode="decimal" className={inp} />
      </label>
      <label>
        <span className={lbl}>Data desejada</span>
        <input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} className={inp} />
      </label>
      <label>
        <span className={lbl}>Prioridade</span>
        <select value={priority} onChange={(e) => setPriority(e.target.value as typeof priority)} className={inp}>
          <option value="alta">Alta</option>
          <option value="media">Média</option>
          <option value="baixa">Baixa</option>
        </select>
      </label>
      <label className="sm:col-span-2">
        <span className={lbl}>Categoria</span>
        <select value={category} onChange={(e) => setCategory(e.target.value)} className={inp}>
          {CATS.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
      <label className="sm:col-span-2 lg:col-span-3">
        <span className={lbl}>Descrição</span>
        <input value={description} onChange={(e) => setDescription(e.target.value)} className={inp} />
      </label>
      {goal && <p className="text-xs text-[#8a8a85] sm:col-span-2 lg:col-span-5">O valor guardado ({fmt(goal.saved)}) muda só por depósitos e retiradas, para manter o histórico certo.</p>}
      {err && (
        <p role="alert" className="text-sm text-[#ff4fa3] sm:col-span-2 lg:col-span-5">
          {err}
        </p>
      )}
      <div className="flex justify-end gap-2 sm:col-span-2 lg:col-span-5">
        <Btn onClick={onCancel}>Cancelar</Btn>
        <Btn kind="primary" type="submit">
          <Check /> Salvar meta
        </Btn>
      </div>
    </form>
  );
}
