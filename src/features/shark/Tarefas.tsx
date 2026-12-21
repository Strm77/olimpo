/**
 * Tarefas do Shark: a mesma lista de tarefas do Olimpo (área Shark), com vínculo a arte/projeto/cliente,
 * responsável, categoria, checklist e andamento. Nada é copiado: o menu Tarefas mostra as mesmas.
 */
import { useState, type Dispatch, type FormEvent, type SetStateAction } from "react";
import { Check, Pencil, Plus, Trash2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Task } from "@/features/tarefas/TaskBlocks";
import { Btn, Chips, Empty, Field, IconBtn, PeopleList, area, h2, inp, panel, sel, useConfirm, usePeople } from "./ui";
import { daysUntil, shortDate, uid, type SharkStore } from "./data";
import { artLabel } from "./logic";

export const TASK_CATS = ["Criar arte", "Ajustar layout", "Revisar texto", "Buscar referências", "Preparar arquivos", "Exportar materiais", "Enviar para aprovação", "Realizar entrega", "Reunião", "Outra"];
type Status = "pendente" | "andamento" | "concluida";
const statusOf = (t: Task): Status => (t.done ? "concluida" : t.progress === "andamento" ? "andamento" : "pendente");
const STATUS_LABEL: Record<Status, string> = { pendente: "Pendente", andamento: "Em andamento", concluida: "Concluída" };
const PRIO_COLOR = { alta: "#ff6b5a", media: "#ffd84d", baixa: "#8a8a85" } as const;

export function Tarefas({ store, tasks, setTasks }: { store: SharkStore; tasks: Task[]; setTasks: Dispatch<SetStateAction<Task[]>> }) {
  const mine = tasks.filter((t) => t.group === "shark");
  const [status, setStatus] = useState<Status | "abertas" | "todas">("abertas");
  const [groupBy, setGroupBy] = useState<"nenhum" | "responsavel" | "projeto">("nenhum");
  const [owner, setOwner] = useState("");
  const [editing, setEditing] = useState<Task | "novo" | null>(null);
  const { confirm, node } = useConfirm();
  const people = usePeople(store, mine.map((t) => t.owner ?? "").filter(Boolean));
  const list = mine
    .filter((t) => (status === "todas" ? true : status === "abertas" ? !t.done : statusOf(t) === status))
    .filter((t) => !owner || (t.owner ?? "") === owner)
    .sort((a, b) => Number(a.done) - Number(b.done) || (a.due ?? "9").localeCompare(b.due ?? "9"));
  const patch = (id: number, p: Partial<Task>) => setTasks((all) => all.map((t) => (t.id === id ? { ...t, ...p } : t)));
  const keyOf = (t: Task) => (groupBy === "responsavel" ? t.owner || "Sem responsável" : groupBy === "projeto" ? store.projects.find((p) => p.id === t.sharkProjectId)?.name ?? "Sem projeto" : "");
  const groups = new Map<string, Task[]>();
  for (const t of list) groups.set(keyOf(t), [...(groups.get(keyOf(t)) ?? []), t]);

  return (
    <div className="space-y-4" data-testid="shark-tarefas">
      <div className="flex flex-wrap items-center gap-2">
        <Chips
          label="Status das tarefas"
          value={status}
          onChange={setStatus}
          options={[
            { value: "abertas", label: "Abertas", count: mine.filter((t) => !t.done).length },
            { value: "pendente", label: "Pendentes", count: mine.filter((t) => statusOf(t) === "pendente").length },
            { value: "andamento", label: "Em andamento", count: mine.filter((t) => statusOf(t) === "andamento").length },
            { value: "concluida", label: "Concluídas", count: mine.filter((t) => t.done).length },
            { value: "todas", label: "Todas", count: mine.length },
          ]}
        />
        <Btn kind="primary" className="ml-auto" onClick={() => setEditing("novo")}>
          <Plus /> Nova tarefa
        </Btn>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Chips
          label="Ver por"
          value={groupBy}
          onChange={setGroupBy}
          options={[
            { value: "nenhum", label: "Lista" },
            { value: "responsavel", label: "Por responsável" },
            { value: "projeto", label: "Por projeto" },
          ]}
        />
        <select aria-label="Filtrar tarefas por responsável" value={owner} onChange={(e) => setOwner(e.target.value)} className={cn(sel, "w-auto")}>
          <option value="">Todos os responsáveis</option>
          {people.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
      </div>
      {editing && <TaskForm store={store} task={editing === "novo" ? undefined : editing} setTasks={setTasks} onClose={() => setEditing(null)} people={people} />}
      {list.length === 0 ? (
        <Empty>Nenhuma tarefa do Shark aqui.</Empty>
      ) : (
        [...groups.entries()].map(([k, items]) => (
          <section key={k || "lista"} className="space-y-2">
            {k && (
              <h3 className="text-xs font-bold uppercase tracking-[0.08em] text-[#8a8a85]">
                {k} · {items.length}
              </h3>
            )}
            <ul className="space-y-2">
              {items.map((t) => {
                const art = t.sharkArtId ? store.arts.find((a) => a.id === t.sharkArtId) : undefined;
                const proj = t.sharkProjectId ? store.projects.find((p) => p.id === t.sharkProjectId) : undefined;
                const cli = store.clients.find((c) => c.id === (t.sharkClientId ?? art?.clientId));
                const ck = t.checklist ?? [];
                const late = !t.done && t.due && daysUntil(t.due) < 0;
                return (
                  <li key={t.id} className={cn(panel, "!p-3", t.done && "opacity-60")} style={{ borderLeft: `3px solid ${PRIO_COLOR[t.prio ?? "media"]}` }}>
                    <div className="flex items-start gap-3">
                      <button
                        onClick={() => patch(t.id, { done: !t.done, doneAt: t.done ? undefined : new Date().toISOString() })}
                        aria-label={t.done ? `Reabrir ${t.text}` : `Concluir ${t.text}`}
                        className={cn("mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border", t.done ? "border-[#4be38d] bg-[#4be38d] text-[#000000]" : "border-[#5c5c58]")}
                      >
                        {t.done && <Check className="h-3.5 w-3.5" />}
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className={cn("text-sm font-semibold", t.done && "line-through")}>{t.text}</p>
                        <p className="text-xs text-[#8a8a85]">
                          {[t.category, t.owner, cli?.name, proj?.name].filter(Boolean).join(" · ")}
                          {art && (
                            <>
                              {" · "}
                              <button className="text-[#6aa8ff] hover:underline" onClick={() => store.setOpenArt(art.id)}>
                                {artLabel(art)}
                              </button>
                            </>
                          )}
                        </p>
                        {t.desc && <p className="mt-1 text-sm text-[#bdbdb8]">{t.desc}</p>}
                        {ck.length > 0 && (
                          <ul className="mt-2 space-y-1">
                            {ck.map((c) => (
                              <li key={c.id}>
                                <label className="flex items-center gap-2 text-sm">
                                  <input type="checkbox" checked={c.done} onChange={() => patch(t.id, { checklist: ck.map((x) => (x.id === c.id ? { ...x, done: !x.done } : x)) })} className="accent-[#4be38d]" />
                                  <span className={cn(c.done && "text-[#8a8a85] line-through")}>{c.text}</span>
                                </label>
                              </li>
                            ))}
                          </ul>
                        )}
                        {t.notes && <p className="mt-1 text-xs text-[#8a8a85]">Obs.: {t.notes}</p>}
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1.5">
                        {t.due && <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", late ? "bg-[#ff6b5a] text-[#000000]" : "bg-[#1c1c1c] text-[#d6d6d0]")}>{shortDate(t.due)}</span>}
                        {!t.done && (
                          <select aria-label={`Andamento de ${t.text}`} value={statusOf(t)} onChange={(e) => (e.target.value === "concluida" ? patch(t.id, { done: true, doneAt: new Date().toISOString() }) : patch(t.id, { progress: e.target.value as "pendente" | "andamento" }))} className="h-7 rounded-full border border-[#2c2c2c] bg-[#0b0b0b] px-2 text-[11px] text-[#d6d6d0]">
                            {(Object.keys(STATUS_LABEL) as Status[]).map((s) => (
                              <option key={s} value={s}>
                                {STATUS_LABEL[s]}
                              </option>
                            ))}
                          </select>
                        )}
                        <div className="flex gap-1">
                          <IconBtn label={`Editar ${t.text}`} onClick={() => setEditing(t)} className="h-7 w-7">
                            <Pencil />
                          </IconBtn>
                          <IconBtn label={`Excluir ${t.text}`} onClick={() => confirm(`Excluir a tarefa "${t.text}"?`, () => setTasks((all) => all.filter((x) => x.id !== t.id)))} className="h-7 w-7">
                            <Trash2 />
                          </IconBtn>
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      )}
      <p className="text-xs text-[#5c5c58]">Estas são as tarefas da área Shark do menu Tarefas — criar, concluir ou editar aqui muda lá também.</p>
      {node}
    </div>
  );
}

function TaskForm({ store, task, setTasks, onClose, people }: { store: SharkStore; task?: Task; setTasks: Dispatch<SetStateAction<Task[]>>; onClose: () => void; people: string[] }) {
  const [d, setD] = useState({
    text: task?.text ?? "",
    desc: task?.desc ?? "",
    owner: task?.owner ?? store.me,
    prio: task?.prio ?? "media",
    due: task?.due ?? "",
    category: task?.category ?? TASK_CATS[0],
    notes: task?.notes ?? "",
    progress: task?.progress ?? "pendente",
    artId: task?.sharkArtId ?? 0,
    projectId: task?.sharkProjectId ?? 0,
    clientId: task?.sharkClientId ?? 0,
    checklist: task?.checklist ?? [],
  });
  const [item, setItem] = useState("");
  const [err, setErr] = useState("");
  const set = (p: Partial<typeof d>) => setD((x) => ({ ...x, ...p }));
  const openArts = store.arts.filter((a) => a.status !== "entregue" || a.id === d.artId).filter((a) => !d.clientId || a.clientId === d.clientId);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!d.text.trim()) return setErr("Dê um título à tarefa.");
    if (!d.due) return setErr("Defina o prazo (o menu Tarefas exige prazo).");
    const art = store.arts.find((a) => a.id === d.artId);
    const fields = {
      text: d.text.trim(),
      desc: d.desc.trim() || undefined,
      owner: d.owner.trim() || undefined,
      prio: d.prio as Task["prio"],
      due: d.due,
      category: d.category,
      notes: d.notes.trim() || undefined,
      progress: d.progress as Task["progress"],
      sharkArtId: d.artId || undefined,
      sharkProjectId: d.projectId || art?.projectId || undefined,
      sharkClientId: d.clientId || art?.clientId || undefined,
      checklist: d.checklist.length ? d.checklist : undefined,
    };
    if (task) setTasks((all) => all.map((t) => (t.id === task.id ? { ...t, ...fields } : t)));
    else setTasks((all) => [...all, { id: all.reduce((m, t) => Math.max(m, t.id), 0) + 1, done: false, group: "shark", createdAt: new Date().toISOString(), ...fields }]);
    onClose();
  };
  return (
    <form onSubmit={submit} aria-label={task ? "Editar tarefa do Shark" : "Nova tarefa do Shark"} className={cn(panel, "space-y-3")}>
      <div className="flex items-center justify-between">
        <h3 className={h2}>{task ? "Editar tarefa" : "Nova tarefa"}</h3>
        <IconBtn label="Fechar" onClick={onClose}>
          <X />
        </IconBtn>
      </div>
      <PeopleList id="task-people" people={people} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Título" className="sm:col-span-2">{(id) => <input id={id} value={d.text} onChange={(e) => set({ text: e.target.value })} className={inp} autoFocus />}</Field>
        <Field label="Categoria">
          {(id) => (
            <select id={id} value={d.category} onChange={(e) => set({ category: e.target.value })} className={sel}>
              {TASK_CATS.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Responsável">{(id) => <input id={id} value={d.owner} onChange={(e) => set({ owner: e.target.value })} list="task-people" className={inp} />}</Field>
        <Field label="Prazo">{(id) => <input id={id} type="date" value={d.due} onChange={(e) => set({ due: e.target.value })} className={inp} />}</Field>
        <Field label="Prioridade">
          {(id) => (
            <select id={id} value={d.prio} onChange={(e) => set({ prio: e.target.value as "alta" | "media" | "baixa" })} className={sel}>
              <option value="alta">Alta</option>
              <option value="media">Média</option>
              <option value="baixa">Baixa</option>
            </select>
          )}
        </Field>
        <Field label="Status">
          {(id) => (
            <select id={id} value={d.progress} onChange={(e) => set({ progress: e.target.value as "pendente" | "andamento" })} className={sel}>
              <option value="pendente">Pendente</option>
              <option value="andamento">Em andamento</option>
            </select>
          )}
        </Field>
        <div />
        <Field label="Cliente">
          {(id) => (
            <select id={id} value={d.clientId} onChange={(e) => set({ clientId: Number(e.target.value), artId: 0, projectId: 0 })} className={sel}>
              <option value={0}>Nenhum</option>
              {store.clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Projeto">
          {(id) => (
            <select id={id} value={d.projectId} onChange={(e) => set({ projectId: Number(e.target.value) })} className={sel}>
              <option value={0}>Nenhum</option>
              {store.projects
                .filter((p) => !d.clientId || p.clientId === d.clientId)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
            </select>
          )}
        </Field>
        <Field label="Arte" className="sm:col-span-2">
          {(id) => (
            <select id={id} value={d.artId} onChange={(e) => set({ artId: Number(e.target.value) })} className={sel}>
              <option value={0}>Nenhuma</option>
              {openArts.map((a) => (
                <option key={a.id} value={a.id}>
                  {artLabel(a)} · {store.clients.find((c) => c.id === a.clientId)?.name}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Descrição" className="sm:col-span-2">{(id) => <textarea id={id} value={d.desc} onChange={(e) => set({ desc: e.target.value })} className={area} />}</Field>
        <Field label="Observações" className="sm:col-span-2">{(id) => <textarea id={id} value={d.notes} onChange={(e) => set({ notes: e.target.value })} className={area} />}</Field>
      </div>
      <div>
        <p className="mb-1 text-xs font-semibold uppercase tracking-[0.08em] text-[#8a8a85]">Checklist</p>
        <ul className="space-y-1">
          {d.checklist.map((c) => (
            <li key={c.id} className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={c.done} onChange={() => set({ checklist: d.checklist.map((x) => (x.id === c.id ? { ...x, done: !x.done } : x)) })} className="accent-[#4be38d]" aria-label={c.text} />
              <span className="flex-1">{c.text}</span>
              <button type="button" onClick={() => set({ checklist: d.checklist.filter((x) => x.id !== c.id) })} aria-label={`Remover ${c.text}`} className="text-[#8a8a85] hover:text-[#ff6b5a]">
                <X className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
        <div className="mt-2 flex gap-2">
          <input
            value={item}
            onChange={(e) => setItem(e.target.value)}
            placeholder="Novo item"
            aria-label="Novo item do checklist"
            className={inp}
            onKeyDown={(e) => {
              if (e.key === "Enter" && item.trim()) {
                e.preventDefault();
                set({ checklist: [...d.checklist, { id: uid(), text: item.trim(), done: false }] });
                setItem("");
              }
            }}
          />
          <Btn
            onClick={() => {
              if (!item.trim()) return;
              set({ checklist: [...d.checklist, { id: uid(), text: item.trim(), done: false }] });
              setItem("");
            }}
          >
            <Plus /> Item
          </Btn>
        </div>
      </div>
      {err && <p className="text-sm text-[#ff6b5a]">{err}</p>}
      <div className="flex justify-end gap-2">
        <Btn onClick={onClose}>Cancelar</Btn>
        <Btn kind="primary" type="submit">
          {task ? "Salvar tarefa" : "Criar tarefa"}
        </Btn>
      </div>
    </form>
  );
}
