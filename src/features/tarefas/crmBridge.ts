/**
 * Ponte entre as tarefas e as atividades do CRM do Stefanini: as atividades aparecem como tarefas da área
 * Stefanini, sem cópia. Usada pelo menu Tarefas e pela Home (mesma regra nos dois lugares).
 */
import { useMemo, type Dispatch, type SetStateAction } from "react";
import type { Activity, Client } from "@/features/stefanini2/crm/model";
import type { Task } from "./TaskBlocks";

/** id numérico negativo e estável para a atividade do CRM (as tarefas usam ids positivos) */
export const crmNum = (id: string) => {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (Math.imul(h, 31) + id.charCodeAt(i)) | 0;
  return -(Math.abs(h) + 1);
};
export function actToTask(a: Activity, clientName: string): Task {
  return {
    id: crmNum(a.id),
    crmId: a.id,
    fonte: ["CRM", a.tipo, clientName].filter(Boolean).join(" · "),
    text: a.titulo,
    desc: a.descricao || undefined,
    done: a.status === "concluida",
    group: "stefanini",
    due: a.vencimento || undefined,
    prio: a.prioridade,
    doneAt: a.concluidaEm,
    createdAt: a.criadoEm,
  };
}
export function taskToAct(a: Activity, t: Task): Activity {
  const status: Activity["status"] = t.done ? "concluida" : a.status === "concluida" || a.status === "cancelada" ? "pendente" : a.status;
  return {
    ...a,
    titulo: t.text,
    descricao: t.desc ?? "",
    vencimento: t.due ?? "",
    prioridade: t.prio ?? a.prioridade,
    status,
    concluidaEm: t.done ? (t.doneAt ?? a.concluidaEm ?? new Date().toISOString()) : undefined,
  };
}


/** lista única (tarefas + atividades do CRM não canceladas) e um setter que grava cada coisa no seu lugar */
export function useUnifiedTasks(
  realTasks: Task[],
  setRealTasks: Dispatch<SetStateAction<Task[]>>,
  crmActs: Activity[],
  crmClients: Client[],
  applyCrm: (changed: Map<string, Activity>) => void
) {
  const crmTasks = useMemo(() => {
    const nome = new Map(crmClients.map((c) => [c.id, c.fantasia || c.nome]));
    return crmActs.filter((a) => a.status !== "cancelada").map((a) => actToTask(a, a.clientId ? nome.get(a.clientId) ?? "" : ""));
  }, [crmActs, crmClients]);
  const tasks = useMemo(() => [...realTasks, ...crmTasks], [realTasks, crmTasks]);
  /** grava de volta só o que mudou: tarefas na lista de tarefas, atividades no CRM (apagar = cancelar lá) */
  const setTasks: Dispatch<SetStateAction<Task[]>> = (u) => {
    const next = typeof u === "function" ? u(tasks) : u;
    const real = next.filter((t) => !t.crmId);
    if (real.length !== realTasks.length || real.some((t, i) => t !== realTasks[i])) setRealTasks(real);
    const byCrm = new Map(next.filter((t) => t.crmId).map((t) => [t.crmId!, t]));
    const before = new Map(crmTasks.map((t) => [t.crmId!, t]));
    const changed = new Map<string, Activity>();
    for (const a of crmActs) {
      const t = byCrm.get(a.id);
      if (a.status === "cancelada") {
        if (t) changed.set(a.id, taskToAct(a, t)); // desfazer um "apagar"
      } else if (!t) changed.set(a.id, { ...a, status: "cancelada", concluidaEm: undefined });
      else if (t !== before.get(a.id)) changed.set(a.id, taskToAct(a, t));
    }
    if (changed.size) applyCrm(changed);
  };
  return { tasks, setTasks };
}
