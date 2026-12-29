import { useState, type Dispatch, type FormEvent, type SetStateAction } from "react";
import { Check, Plus, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";

/* ---------- tarefas compartilhadas entre Tarefas, Stefanini e Shark ---------- */
export type TaskGroup = "pessoal" | "stefanini" | "shark";

export interface Task {
  id: number;
  text: string;
  done: boolean;
  group: TaskGroup;
  /** prazo, data local "YYYY-MM-DD" (tarefas antigas não têm: aparecem como "sem prazo definido") */
  due?: string;
  /** descrição */
  desc?: string;
  /** prioridade (sem valor = média, só na exibição) */
  prio?: "alta" | "media" | "baixa";
  /** quando foi concluída (ISO) */
  doneAt?: string;
  /** quando foi criada (ISO) */
  createdAt?: string;
  /** só no menu Atividades: atividade do CRM do Stefanini exibida como tarefa (nunca gravada na lista de tarefas) */
  crmId?: string;
  /** arte do Shark exibida como tarefa (a arte é o registro; nunca gravada na lista de tarefas) */
  artId?: number;
  /** conta do Cofrinho exibida como tarefa (a conta é o registro; nunca gravada na lista de tarefas) */
  billKey?: string;
  /** só no menu Atividades: de onde veio (ex.: "CRM · Reunião · CAIXA") */
  fonte?: string;
  /* tarefas do Shark (opcionais): vínculo, responsável, categoria, checklist */
  sharkArtId?: number;
  sharkProjectId?: number;
  sharkClientId?: number;
  owner?: string;
  category?: string;
  checklist?: { id: string; text: string; done: boolean }[];
  notes?: string;
  /** andamento enquanto não concluída */
  progress?: "pendente" | "andamento";
}

/** Cores de cada grupo: pessoal = verde, Stefanini = azul, Shark = roxo */
export const TASK_GROUPS: Record<
  TaskGroup,
  { label: string; hint: string; block: string; soft: string; check: string; button: string; dot: string; ring: string }
> = {
  pessoal: {
    label: "Pessoal",
    hint: "Suas tarefas do dia a dia",
    block: "bg-[#ff9ccf] !text-[#000000]",
    soft: "!bg-[#000000]/10 hover:!bg-[#000000]/[0.16]",
    check: "border-[#000000] !bg-[#000000] !text-[#ff9ccf]",
    button: "!bg-[#000000] !text-[#ffffff] hover:!bg-[#1a1a1a]",
    dot: "bg-[#ff9ccf]",
    ring: "focus-visible:ring-black/40",
  },
  stefanini: {
    label: "Stefanini",
    hint: "Tarefas do trabalho na Stefanini",
    block: "bg-[#9b8cff] !text-[#000000]",
    soft: "!bg-[#000000]/10 hover:!bg-[#000000]/[0.16]",
    check: "border-[#000000] !bg-[#000000] !text-[#9b8cff]",
    button: "!bg-[#000000] !text-[#ffffff] hover:!bg-[#1a1a1a]",
    dot: "bg-[#9b8cff]",
    ring: "focus-visible:ring-black/40",
  },
  shark: {
    label: "Shark",
    hint: "Tarefas dos projetos de design",
    block: "bg-[#4be38d] !text-[#000000]",
    soft: "!bg-[#000000]/10 hover:!bg-[#000000]/[0.16]",
    check: "border-[#000000] !bg-[#000000] !text-[#4be38d]",
    button: "!bg-[#000000] !text-[#ffffff] hover:!bg-[#1a1a1a]",
    dot: "bg-[#4be38d]",
    ring: "focus-visible:ring-black/40",
  },
};

/** Bloco colorido de tarefas de um grupo. Usa o mesmo estado em todos os menus (espelhado). */
export function TaskBlock({
  group,
  tasks,
  setTasks,
  className,
}: {
  group: TaskGroup;
  tasks: Task[];
  setTasks: Dispatch<SetStateAction<Task[]>>;
  className?: string;
}) {
  const g = TASK_GROUPS[group];
  const [text, setText] = useState("");
  const list = tasks.filter((t) => t.group === group);
  const done = list.filter((t) => t.done).length;
  const pct = list.length ? Math.round((done / list.length) * 100) : 0;

  const add = (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    setTasks((t) => [...t, { id: Date.now(), text: text.trim(), done: false, group }]);
    setText("");
  };

  return (
    <section data-group={group} className={cn("flex flex-col rounded-[26px] p-5", g.block, className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-2xl font-light">{g.label}</p>
          <p className="text-sm opacity-70">
            {g.hint} · {done} de {list.length}
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-black/10 px-3 py-1 text-sm font-medium tabular-nums">{pct}%</span>
      </div>

      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-black/10">
        <div className="h-full rounded-full bg-current transition-[width] duration-500" style={{ width: `${pct}%` }} />
      </div>

      <form onSubmit={add} className="mt-4 flex gap-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Nova tarefa..."
          aria-label={`Nova tarefa ${g.label}`}
          className={cn(
            "h-10 min-w-0 flex-1 rounded-full border-0 px-4 text-sm text-ink outline-none placeholder:text-neutral-500 focus-visible:ring-2",
            "bg-white/85",
            g.ring
          )}
        />
        <button
          type="submit"
          aria-label={`Adicionar tarefa ${g.label}`}
          className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-full transition-colors", g.button)}
        >
          <Plus className="h-4 w-4" />
        </button>
      </form>

      <ul className="mt-3 space-y-2">
        {list.length === 0 && <li className="py-6 text-center text-sm opacity-70">Nenhuma tarefa por aqui.</li>}
        {list.map((t) => (
          <li key={t.id} className={cn("group flex items-center gap-3 rounded-2xl px-3 py-2.5 transition-colors", g.soft)}>
            <button
              role="checkbox"
              aria-checked={t.done}
              aria-label={t.text}
              onClick={() => setTasks((all) => all.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)))}
              className={cn(
                "grid h-5 w-5 shrink-0 place-items-center rounded-full border-[1.5px] border-current transition-colors",
                t.done && g.check
              )}
            >
              {t.done && <Check className="h-3 w-3" />}
            </button>
            <span className={cn("min-w-0 flex-1 text-sm", t.done && "line-through opacity-50")}>{t.text}</span>
            <button
              onClick={() => setTasks((all) => all.filter((x) => x.id !== t.id))}
              aria-label="Excluir tarefa"
              className="grid h-7 w-7 shrink-0 place-items-center rounded-full opacity-50 transition-opacity hover:bg-black/10 hover:opacity-100"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
