/**
 * Ponte entre as tarefas e as atividades do CRM do Stefanini: as atividades aparecem como tarefas da área
 * Stefanini, sem cópia. Também liga as artes do Shark (área Shark) e as contas do Cofrinho (área Pessoal):
 * a arte e a conta continuam sendo o único registro; a tarefa é só a forma de mostrar e de mudar.
 * Usada pelo menu Tarefas e pela Home (mesma regra nos dois lugares).
 */
import { useMemo, useRef, type Dispatch, type SetStateAction } from "react";
import type { Activity, Client } from "@/features/stefanini2/crm/model";
import type { Art, SharkClient, Stage } from "@/features/shark/data";
import { STAGES, artName } from "@/features/shark/data";
import type { Bill } from "@/features/cofrinho/data";
import type { Task } from "./TaskBlocks";

/* ---------------- Shark: cada arte não entregue é uma tarefa da área Shark ---------------- */
export interface SharkBridge {
  arts: Art[];
  clients: SharkClient[];
  me: string;
  moveArt: (id: number, to: Stage, extra?: { delivery?: { at: string; by: string; files: never[]; formats: string; link: string; notes: string }; note?: string }) => void;
  updateArt: (id: number, patch: Partial<Art>, logText?: string) => void;
}
/* ---------------- Cofrinho: contas a pagar do mês (e atrasadas) são tarefas da área Pessoal ---------------- */
export interface CofrinhoBridge {
  bills: Bill[];
  payBill: (b: Bill, date: string) => unknown;
  unpayBill: (b: Bill) => void;
  saveBill: (b: Bill, what?: string) => void;
}
const DIAS_FEITAS = 14; // entregues/pagas nos últimos dias aparecem em FEITAS (dá para desfazer)
const hojeIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const diasAtras = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const fimDoMes = () => {
  const d = new Date();
  const e = new Date(d.getFullYear(), d.getMonth() + 1, 0);
  return `${e.getFullYear()}-${String(e.getMonth() + 1).padStart(2, "0")}-${String(e.getDate()).padStart(2, "0")}`;
};
const ARTE_BASE = 3e13; // ids negativos que não colidem com tarefas (positivas) nem com o CRM
const CONTA_BASE = 6e13;
const stageShort = (s: Stage) => STAGES.find((x) => x.id === s)?.short ?? s;
export function artToTask(a: Art, clientName: string): Task {
  return {
    id: -(ARTE_BASE + a.id),
    artId: a.id,
    fonte: ["Shark", artName(a), stageShort(a.status), clientName].filter(Boolean).join(" · "),
    text: a.title?.trim() || artName(a),
    desc: a.description || undefined,
    done: a.status === "entregue",
    group: "shark",
    due: a.deliveryDue || a.deadline || undefined,
    prio: a.prio === "critica" ? "alta" : a.prio,
    doneAt: a.doneAt,
    createdAt: a.createdAt,
  };
}
const billNum = (key: string) => {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (Math.imul(h, 31) + key.charCodeAt(i)) | 0;
  return -(CONTA_BASE + Math.abs(h));
};
export const billKeyOf = (b: Bill) => String(b.id);
export function billToTask(b: Bill): Task {
  const valor = b.amount.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  return {
    id: billNum(billKeyOf(b)),
    billKey: billKeyOf(b),
    fonte: `Cofrinho · ${valor}`,
    text: `Pagar ${b.name}`,
    done: !!b.paidAt,
    group: "pessoal",
    due: b.due,
    doneAt: b.paidAt ? `${b.paidAt}T12:00:00` : undefined,
  };
}
/** contas que viram tarefa: não canceladas, sem assinatura; a pagar até o fim do mês (atrasadas inclusive) ou pagas há poucos dias */
export const billIsTask = (b: Bill) => !b.canceledAt && !b.subId && (b.paidAt ? b.paidAt >= diasAtras(DIAS_FEITAS) : b.due <= fimDoMes());
/** artes que viram tarefa: todas as não entregues e as entregues há poucos dias */
export const artIsTask = (a: Art) => a.status !== "entregue" || (!!a.doneAt && a.doneAt.slice(0, 10) >= diasAtras(DIAS_FEITAS));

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
  applyCrm: (changed: Map<string, Activity>) => void,
  more: { shark?: SharkBridge; cofrinho?: CofrinhoBridge } = {}
) {
  const { shark, cofrinho } = more;
  const crmTasks = useMemo(() => {
    const nome = new Map(crmClients.map((c) => [c.id, c.fantasia || c.nome]));
    return crmActs.filter((a) => a.status !== "cancelada").map((a) => actToTask(a, a.clientId ? nome.get(a.clientId) ?? "" : ""));
  }, [crmActs, crmClients]);
  const artTasks = useMemo(() => {
    if (!shark) return [];
    const nome = new Map(shark.clients.map((c) => [c.id, c.name]));
    return shark.arts.filter(artIsTask).map((a) => artToTask(a, nome.get(a.clientId) ?? ""));
  }, [shark?.arts, shark?.clients]); // eslint-disable-line react-hooks/exhaustive-deps
  const billTasks = useMemo(() => (cofrinho ? cofrinho.bills.filter(billIsTask).map(billToTask) : []), [cofrinho?.bills]); // eslint-disable-line react-hooks/exhaustive-deps
  const tasks = useMemo(() => [...realTasks, ...crmTasks, ...artTasks, ...billTasks], [realTasks, crmTasks, artTasks, billTasks]);
  /* o setter sempre lê o estado mais novo: um "Desfazer" guardado de antes ainda grava no registro certo */
  const cur = useRef({ realTasks, crmActs, crmTasks, artTasks, billTasks, tasks, shark, cofrinho, setRealTasks, applyCrm });
  cur.current = { realTasks, crmActs, crmTasks, artTasks, billTasks, tasks, shark, cofrinho, setRealTasks, applyCrm };
  /** grava de volta só o que mudou: tarefas na lista de tarefas, atividades no CRM (apagar = cancelar lá) */
  const setTasks: Dispatch<SetStateAction<Task[]>> = (u) => {
    const { realTasks, crmActs, crmTasks, artTasks, billTasks, tasks, shark, cofrinho, setRealTasks, applyCrm } = cur.current;
    const next = typeof u === "function" ? u(tasks) : u;
    const real = next.filter((t) => !t.crmId && t.artId == null && !t.billKey);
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
    /* artes: concluir = registrar entrega; desmarcar = voltar à etapa anterior. Apagar aqui não apaga a arte. */
    if (shark) {
      const nowArt = new Map(next.filter((t) => t.artId != null).map((t) => [t.artId!, t]));
      for (const before of artTasks) {
        const t = nowArt.get(before.artId!);
        const a = shark.arts.find((x) => x.id === before.artId);
        if (!t || !a || t === before) continue;
        if (t.done !== before.done) {
          if (t.done) shark.moveArt(a.id, "entregue", { delivery: { at: hojeIso(), by: shark.me || "Eu", files: [], formats: "", link: "", notes: "Entregue pelo menu Tarefas" }, note: "pelo menu Tarefas" });
          else {
            const prev = [...(a.history ?? [])].reverse().find((h) => h.to === "entregue")?.from;
            shark.moveArt(a.id, prev && prev !== "entregue" ? prev : "aprovado", { note: "entrega desfeita pelo menu Tarefas" });
          }
        }
        const patch: Partial<Art> = {};
        if (t.text !== before.text) patch.title = t.text.trim() === artName(a) ? a.title : t.text;
        if ((t.desc ?? "") !== (before.desc ?? "")) patch.description = t.desc ?? "";
        if (t.due !== before.due) {
          if (a.deliveryDue || !a.deadline) patch.deliveryDue = t.due;
          else patch.deadline = t.due;
        }
        if (t.prio !== before.prio) patch.prio = t.prio === "alta" && a.prio === "critica" ? "critica" : t.prio;
        if (Object.keys(patch).length) shark.updateArt(a.id, patch, "Editada pelo menu Tarefas");
      }
    }
    /* contas: concluir = pagar hoje; desmarcar = desfazer o pagamento. Apagar aqui não apaga a conta. */
    if (cofrinho) {
      const nowBill = new Map(next.filter((t) => t.billKey).map((t) => [t.billKey!, t]));
      for (const before of billTasks) {
        const t = nowBill.get(before.billKey!);
        const b = cofrinho.bills.find((x) => billKeyOf(x) === before.billKey);
        if (!t || !b || t === before) continue;
        if (t.done !== before.done) {
          if (t.done) cofrinho.payBill(b, hojeIso());
          else cofrinho.unpayBill(b);
        } else if (t.due && t.due !== before.due && !b.cardId && !b.debtId) cofrinho.saveBill({ ...b, due: t.due }, "Vencimento alterado pelo menu Tarefas");
      }
    }
  };
  return { tasks, setTasks };
}
