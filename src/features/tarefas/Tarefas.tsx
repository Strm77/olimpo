/** Menu Tarefas: os três blocos (Pessoal, Stefanini e Shark). */
import type { Dispatch, SetStateAction } from "react";
import { cn } from "@/lib/utils";
import { TASK_GROUPS, TaskBlock, type Task } from "./TaskBlocks";

/* ======================= Tarefas (três blocos) ======================= */
export function Tarefas({ tasks, setTasks }: { tasks: Task[]; setTasks: Dispatch<SetStateAction<Task[]>> }) {
  const done = tasks.filter((t) => t.done).length;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <p className="text-sm text-neutral-500">
          {done} de {tasks.length} concluídas. As tarefas da Stefanini e da Shark também aparecem nos menus delas.
        </p>
        <div className="flex gap-3 text-xs text-neutral-600">
          {(["pessoal", "stefanini", "shark"] as const).map((g) => (
            <span key={g} className="flex items-center gap-1.5">
              <span className={cn("h-2.5 w-2.5 rounded-full", TASK_GROUPS[g].dot)} /> {TASK_GROUPS[g].label}
            </span>
          ))}
        </div>
      </div>
      <div className="grid items-start gap-5 lg:grid-cols-2 2xl:grid-cols-3">
        <TaskBlock group="pessoal" tasks={tasks} setTasks={setTasks} />
        <TaskBlock group="stefanini" tasks={tasks} setTasks={setTasks} />
        <TaskBlock group="shark" tasks={tasks} setTasks={setTasks} />
      </div>
    </div>
  );
}
