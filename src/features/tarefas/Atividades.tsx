/**
 * Menu Atividades: as mesmas tarefas do menu Tarefas (mesma chave "tarefas", mesmo estado do Dashboard),
 * mostradas em blocos que crescem com a urgência e se rearranjam sozinhos.
 * - uma área por vez (Stefanini, Shark, Pessoal), com contadores e progresso;
 * - concluídas fora da vista principal (gaveta e aba FEITAS), sempre restauráveis;
 * - ações rápidas no próprio bloco: concluir (confete), editar, adiar e apagar com confirmação;
 * - prazo obrigatório só em tarefa nova ou editada; tarefa antiga sem prazo aparece com "Definir prazo".
 * A tela é sempre escura, mesmo no tema claro do app.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type Dispatch, type FormEvent, type SetStateAction } from "react";
import { Check, ChevronDown, Clock, Pencil, Plus, RotateCcw, Trash2, X, AlarmClockPlus } from "lucide-react";
import { usePersisted } from "@/lib/storage";
import type { Task, TaskGroup } from "./TaskBlocks";
import type { Activity, Client } from "@/features/stefanini2/crm/model";
import {
  addDays,
  areaStats,
  blockSize,
  daysUntil,
  dueParts,
  isLate,
  longDue,
  nextTaskId,
  normalizeTask,
  parseYmd,
  postpone,
  postponeMonth,
  relDue,
  sortByUrgency,
  startOfDay,
  toYmd,
  type BlockSize,
  type NTask,
  type Prio,
  type SortMode,
} from "./logic";

/* ---------- cores e textos das áreas ---------- */
export const AREAS: { id: TaskGroup; label: string; tag: string; main: string; light: string }[] = [
  { id: "stefanini", label: "Stefanini", tag: "Clientes e propostas", main: "#9b8cff", light: "#c6bdff" },
  { id: "shark", label: "Shark", tag: "Projetos de design", main: "#4be38d", light: "#a6f4c6" },
  { id: "pessoal", label: "Pessoal", tag: "Casa, saúde e contas", main: "#ffd84d", light: "#ffe99a" },
];
const areaOf = (g: TaskGroup) => AREAS.find((a) => a.id === g) ?? AREAS[0];
const MAGENTA = "#ff4fa3";
const DONE_GREEN = "#47e08a";
const PRIOS: { id: Prio; label: string }[] = [
  { id: "alta", label: "Alta" },
  { id: "media", label: "Média" },
  { id: "baixa", label: "Baixa" },
];
const PRAZO_MSG = "Escolha um prazo — pode ser uma data distante, como 'Sem pressa'.";
const SPAN: Record<BlockSize | "edit", [number, number]> = { xl: [2, 5], l: [2, 3], m: [1, 4], s: [1, 3], edit: [2, 5] };

const reduceMotion = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/* ---------- confete (canvas fixo por cima da página, sem dependência) ---------- */
function confetti(x: number, y: number, base: string) {
  if (reduceMotion()) return;
  const c = document.createElement("canvas");
  c.setAttribute("aria-hidden", "true");
  c.style.cssText = "position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:9999";
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  c.width = innerWidth * dpr;
  c.height = innerHeight * dpr;
  document.body.append(c);
  const ctx = c.getContext("2d");
  if (!ctx) return c.remove();
  ctx.scale(dpr, dpr);
  const cores = [base, "#ffffff", MAGENTA, "#ffd84d", DONE_GREEN, "#9b8cff"];
  const P = Array.from({ length: 110 }, () => {
    const a = Math.random() * Math.PI * 2;
    const v = 4 + Math.random() * 9;
    return { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 6, r: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.4, w: 6 + Math.random() * 6, h: 3 + Math.random() * 5, c: cores[(Math.random() * cores.length) | 0] };
  });
  const t0 = performance.now();
  const tick = (t: number) => {
    const k = (t - t0) / 1400;
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    if (k >= 1) return c.remove();
    for (const p of P) {
      p.vy += 0.35;
      p.vx *= 0.985;
      p.x += p.vx;
      p.y += p.vy;
      p.r += p.vr;
      ctx.save();
      ctx.globalAlpha = 1 - Math.max(0, k - 0.6) / 0.4;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.r);
      ctx.fillStyle = p.c;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

/* ---------- FLIP: os blocos deslizam até a nova posição ---------- */
function useFlip(container: React.RefObject<HTMLElement>, deps: unknown[]) {
  const prev = useRef(new Map<string, DOMRect>());
  useLayoutEffect(() => {
    const root = container.current;
    if (!root) return;
    const base = root.getBoundingClientRect();
    const els = [...root.querySelectorAll<HTMLElement>("[data-flip]")];
    const next = new Map<string, DOMRect>();
    const anim = !reduceMotion() && typeof Element.prototype.animate === "function";
    for (const el of els) {
      if (anim) el.getAnimations().forEach((a) => a.id === "flip" && a.cancel());
      const r = el.getBoundingClientRect();
      const rel = new DOMRect(r.left - base.left, r.top - base.top, r.width, r.height);
      const key = el.dataset.flip!;
      next.set(key, rel);
      if (!anim) continue;
      const old = prev.current.get(key);
      if (!old) {
        if (prev.current.size) el.animate([{ opacity: 0, transform: "scale(.92)" }, { opacity: 1, transform: "none" }], { duration: 360, easing: "cubic-bezier(.2,.8,.2,1)" }).id = "flip";
        continue;
      }
      const dx = old.left - rel.left;
      const dy = old.top - rel.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
      el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], { duration: 480, easing: "cubic-bezier(.2,.8,.2,1)" }).id = "flip";
    }
    prev.current = next;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

/* ---------- estilos da tela (sempre escura; grade e tamanhos por largura) ---------- */
const CSS = `
.tb{--bg:#080808;--s1:#121212;--s2:#1b1b1b;--line:#262626;--ink:#f4f4f0;--mute:#8a8a85;--mag:${MAGENTA};
  font-family:"Archivo","Outfit",system-ui,sans-serif;background:var(--bg);color:var(--ink);border-radius:28px;padding:clamp(16px,3vw,40px);overflow:hidden;container-type:inline-size}
.tb *{box-sizing:border-box}
.tb :focus-visible{outline:3px solid var(--area);outline-offset:3px}
.tb .tb-trans{transition:background-color .45s ease,color .45s ease,border-color .45s ease,box-shadow .45s ease}
.tb h2.tb-title{font-weight:900;font-size:clamp(56px,9vw,124px);letter-spacing:-.065em;line-height:.8;margin:0}
.tb h2.tb-title .dot{display:inline-block;width:.24em;height:.24em;margin-left:.04em;vertical-align:baseline}
.tb .pill{display:inline-flex;align-items:center;justify-content:center;gap:6px;border-radius:999px;font-weight:700;font-size:14px;min-height:44px;padding:0 18px;border:0;cursor:pointer;white-space:nowrap}
.tb .pill:disabled{opacity:.5;cursor:default}
.tb .new{background:#f4f4f0;color:#000;min-height:56px;padding:0 28px;font-size:16px;font-weight:800}
.tb .areas{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}
.tb .area{display:flex;align-items:center;gap:16px;text-align:left;border-radius:22px;padding:16px 22px 16px 18px;min-height:78px;background:var(--s1);border:1px solid var(--line);color:var(--ink);cursor:pointer;min-width:0}
.tb .area .vbar{flex:none;width:12px;height:42px;border-radius:999px}
.tb .area .txt{flex:1;min-width:0}
.tb .area .name{display:block;font-weight:800;font-size:20px;letter-spacing:-.02em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tb .area .tag .badge{flex:none}
.tb .area .tag{display:flex;align-items:center;gap:6px;font-size:13px;color:var(--mute);margin-top:2px;white-space:nowrap;overflow:hidden}
.tb .area .num{font-weight:900;font-size:40px;letter-spacing:-.04em;line-height:1}
.tb .area[aria-pressed=true]{color:#000;border-color:transparent}
.tb .area[aria-pressed=true] .tag{color:rgba(0,0,0,.72)}
.tb .badge{display:inline-flex;align-items:center;gap:4px;border-radius:999px;font-size:11px;font-weight:800;padding:2px 8px;white-space:nowrap}
.tb .sum{display:grid;grid-template-columns:repeat(3,minmax(0,1fr)) minmax(0,2fr);gap:14px;margin-top:18px}
.tb .card{position:relative;border-radius:24px;background:var(--s1);border:1px solid var(--line);padding:22px;overflow:hidden;min-height:222px;display:flex;flex-direction:column}
.tb .card .big{font-weight:900;font-size:clamp(56px,6vw,84px);letter-spacing:-.05em;line-height:.85;margin-top:auto;position:relative}
.tb .clab{display:flex;align-items:center;gap:8px;font-size:14px;font-weight:600;color:#c9c9c4;position:relative}
.tb .clab i{width:8px;height:8px;border-radius:50%;display:inline-block}
.tb .card.prog{justify-content:space-between}
.tb .pct{font-weight:900;font-size:clamp(64px,7vw,100px);letter-spacing:-.06em;line-height:.8}
.tb .pct sup{font-size:.42em;letter-spacing:-.02em;vertical-align:top;position:relative;top:-.05em;margin-left:.02em}
.tb .bar{position:relative;height:46px;border-radius:999px;background:#1e1e1e;margin-top:14px}
.tb .bar>i{position:absolute;inset:0 auto 0 0;border-radius:999px;transition:width .6s cubic-bezier(.2,.8,.2,1)}
.tb .bar>span{position:absolute;left:16px;top:50%;transform:translateY(-50%);font-size:13px;font-weight:800;color:#000}
.tb .tabs{display:flex;gap:4px;background:var(--s1);border:1px solid var(--line);border-radius:999px;padding:5px}
.tb .tabs button{display:inline-flex;align-items:center;gap:10px;border-radius:999px;font-weight:800;font-size:14px;letter-spacing:.1em;min-height:44px;padding:0 20px;color:var(--mute);background:transparent;border:0;cursor:pointer}
.tb .tabs button .cnt{font-size:11px;letter-spacing:0;border-radius:999px;padding:2px 9px;background:#242424;color:var(--ink)}
.tb .tabs button[aria-selected=true]{background:#f4f4f0;color:#000}
.tb .tabs button[aria-selected=true] .cnt{background:#000;color:#fff}
.tb select,.tb input,.tb textarea{background:var(--s2);color:var(--ink);border:1px solid var(--line);border-radius:16px;font:inherit}
.tb .sel{min-height:46px;padding:0 40px 0 18px;border-radius:999px;background:var(--s1);font-weight:600;font-size:15px;appearance:none;-webkit-appearance:none;background-image:linear-gradient(45deg,transparent 50%,#8a8a85 50%),linear-gradient(135deg,#8a8a85 50%,transparent 50%);background-position:calc(100% - 20px) 50%,calc(100% - 15px) 50%;background-size:5px 5px;background-repeat:no-repeat}
.tb .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));grid-auto-rows:72px;grid-auto-flow:dense;gap:12px}
.tb .blk{position:relative;border-radius:28px;padding:20px;display:flex;flex-direction:column;min-width:0;overflow:visible}
.tb .blk .t{font-weight:900;letter-spacing:-.05em;line-height:.95;margin:0;display:-webkit-box;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:break-word;flex:none}
.tb .blk.xl .t{font-size:clamp(40px,3.7vw,56px);-webkit-line-clamp:3}
.tb .blk.l .t{font-size:clamp(26px,2.2vw,32px);-webkit-line-clamp:2}
.tb .blk.m .t{font-size:24px;-webkit-line-clamp:3}
.tb .blk.s .t{font-size:21px;-webkit-line-clamp:3}
.tb .blk .d{font-size:14px;line-height:1.4;opacity:.8;margin-top:12px;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}
.tb .blk .when{display:flex;align-items:center;gap:8px;font-size:14px;font-weight:700;margin-top:auto;padding-top:10px}
.tb .blk .acts{display:flex;gap:6px;margin-top:10px;flex-wrap:nowrap}
.tb .blk .acts .pill{min-height:40px;padding:0 14px;font-size:14px}
.tb .blk .acts .sec{background:rgba(0,0,0,.12);color:inherit}
.tb .blk.dark .acts .sec{background:#222;color:var(--ink)}
.tb .blk.m .acts .lbl,.tb .blk.s .acts .lbl{display:none}
.tb .blk.m .acts .ok,.tb .blk.s .acts .ok{flex:1}
.tb .blk.m .acts .sec,.tb .blk.s .acts .sec{width:40px;padding:0}
.tb .blk .tag{display:inline-flex;align-items:center;gap:6px;border-radius:999px;font-size:11px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;padding:5px 11px;white-space:nowrap}
.tb .blk .tag.crm{letter-spacing:.04em;text-transform:none;max-width:100%;overflow:hidden;text-overflow:ellipsis}
.tb .blk .daybig{font-weight:900;font-size:34px;line-height:.85;letter-spacing:-.05em;text-align:right}
.tb .blk .daysub{font-size:11px;font-weight:800;letter-spacing:.14em;text-align:right;opacity:.75;margin-top:4px;white-space:nowrap}
.tb .menu{position:absolute;z-index:20;right:12px;bottom:66px;background:#0d0d0d;color:var(--ink);border:1px solid var(--line);border-radius:20px;padding:6px;display:grid;gap:2px;min-width:150px;box-shadow:0 18px 40px rgba(0,0,0,.6)}
.tb .menu button{text-align:left;border:0;background:transparent;color:var(--ink);font-weight:700;font-size:14px;border-radius:14px;min-height:44px;padding:0 14px;cursor:pointer}
.tb .menu button:hover{background:var(--s2)}
.tb .edit{background:var(--s1);border:2px solid var(--area);color:var(--ink)}
.tb .edit input,.tb .edit textarea{width:100%;padding:10px 12px}
.tb .opts{display:flex;flex-wrap:wrap;gap:6px}
.tb .opts button{border-radius:999px;min-height:40px;padding:0 14px;font-weight:700;font-size:13px;background:var(--s2);color:var(--ink);border:1.5px solid var(--line);cursor:pointer}
.tb .opts button[aria-pressed=true]{background:var(--area);color:#000;border-color:transparent}
.tb .lab{font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.08em;color:var(--mute)}
.tb .err{color:var(--mag);font-weight:700;font-size:14px}
.tb .empty{grid-column:1/-1;grid-row:span 3;border:2px dashed var(--line);border-radius:28px;display:grid;place-items:center;font-weight:900;font-size:clamp(22px,3vw,34px);letter-spacing:-.03em;color:var(--mute);text-align:center;padding:20px}
.tb .drawer{margin-top:14px;border-radius:24px;background:var(--s1);border:1px solid var(--line);overflow:hidden}
.tb .drawer>button{width:100%;display:flex;align-items:center;gap:10px;text-align:left;background:transparent;border:0;color:var(--ink);padding:16px 18px;min-height:56px;cursor:pointer;font-weight:700}
.tb .drawer ul{list-style:none;margin:0;padding:0 10px 10px;max-height:420px;overflow:auto}
.tb .drawer li{display:flex;align-items:center;gap:10px;padding:8px 8px;border-top:1px solid var(--line)}
.tb .toast{position:fixed;left:50%;bottom:calc(var(--tabbar-h,0px) + var(--safe-bottom,0px) + 18px);transform:translateX(-50%);z-index:9000;display:flex;align-items:center;gap:12px;background:#f4f4f0;color:#000;border-radius:999px;padding:8px 8px 8px 20px;font-weight:700;font-size:14px;box-shadow:0 16px 40px rgba(0,0,0,.45);max-width:calc(100vw - 24px)}
.tb .toast button{background:#000;color:#fff;border:0;border-radius:999px;min-height:40px;padding:0 16px;font-weight:800;cursor:pointer}
@container (max-width:760px){.tb .sum{grid-template-columns:repeat(3,minmax(0,1fr))}.tb .sum .prog{grid-column:1/-1}.tb .grid{grid-template-columns:repeat(3,minmax(0,1fr))}
  .tb .area{flex-wrap:wrap;gap:10px}.tb .area .tag{display:none}.tb .area .num{font-size:34px}.tb .card{min-height:170px}}
@container (max-width:520px){
  .tb .areas{gap:8px}.tb .area{padding:12px;border-radius:18px;min-height:0;display:grid;grid-template-columns:auto 1fr;align-items:center}.tb .area .vbar{width:8px;height:28px}.tb .area .name{font-size:14px}.tb .area .num{grid-column:1/-1;font-size:34px}
  .tb .sum{gap:8px}.tb .card{padding:14px;border-radius:20px;min-height:128px}.tb .card .big{font-size:44px}.tb .clab{font-size:11px;white-space:nowrap;gap:5px}.tb .pct{font-size:60px}
  .tb .new{min-height:48px;padding:0 20px;font-size:15px}
  .tb .grid{grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-rows:64px;gap:8px}
  .tb .blk{padding:14px;border-radius:24px}
  .tb .blk.xl .t{font-size:36px}.tb .blk.l .t{font-size:26px}.tb .blk.m .t{font-size:18px;letter-spacing:-.03em}.tb .blk.s .t{font-size:16px;letter-spacing:-.02em}
  .tb .blk.m .prio,.tb .blk.s .prio,.tb .blk.s .crm{display:none}
  .tb .blk .acts .lbl{display:none}.tb .blk .acts .ok{flex:1}.tb .blk .acts .sec{width:40px;padding:0}
  .tb .blk .daybig{font-size:26px}
}
@media (prefers-reduced-motion:reduce){.tb *{transition:none!important}}
`;

/* fonte Archivo só nesta tela */
function useArchivo() {
  useEffect(() => {
    if (document.getElementById("font-archivo")) return;
    const l = document.createElement("link");
    l.id = "font-archivo";
    l.rel = "stylesheet";
    l.href = "https://fonts.googleapis.com/css2?family=Archivo:wght@500;600;700;800;900&display=swap";
    document.head.append(l);
  }, []);
}

type Toast = { id: number; text: string; undo?: () => void } | null;
type Draft = { text: string; desc: string; due: string; prio: Prio; group: TaskGroup };

/** a próxima sexta (se hoje é sexta, a da semana que vem) */
const nextFriday = (t: Date) => addDays(t, ((5 - t.getDay() + 7) % 7) || 7);

/* ---------- ponte com o CRM do Stefanini: as atividades de lá aparecem aqui, sem cópia ---------- */
const CRM_ATIV = "stefanini3:crm:atividades";
const CRM_CLIENTES = "stefanini3:crm:clientes";
/** id numérico negativo e estável para a atividade do CRM (as tarefas usam ids positivos) */
const crmNum = (id: string) => {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (Math.imul(h, 31) + id.charCodeAt(i)) | 0;
  return -(Math.abs(h) + 1);
};
function actToTask(a: Activity, clientName: string): Task {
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
function taskToAct(a: Activity, t: Task): Activity {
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

export function Atividades({ tasks: realTasks, setTasks: setRealTasks }: { tasks: Task[]; setTasks: Dispatch<SetStateAction<Task[]>> }) {
  useArchivo();
  const [crmActs, setCrmActs] = usePersisted<Activity[]>(CRM_ATIV, []);
  const [crmClients] = usePersisted<Client[]>(CRM_CLIENTES, []);
  /* uma lista só na tela: tarefas + atividades abertas ou concluídas do CRM (canceladas ficam de fora) */
  const crmTasks = useMemo(() => {
    const nome = new Map(crmClients.map((c) => [c.id, c.fantasia || c.nome]));
    return crmActs.filter((a) => a.status !== "cancelada").map((a) => actToTask(a, a.clientId ? nome.get(a.clientId) ?? "" : ""));
  }, [crmActs, crmClients]);
  const tasks = useMemo(() => [...realTasks, ...crmTasks], [realTasks, crmTasks]);
  /** grava de volta só o que mudou: tarefas na lista de tarefas, atividades no CRM (apagar aqui = cancelar lá) */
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
    if (changed.size) setCrmActs((l) => l.map((a) => changed.get(a.id) ?? a));
  };
  const [areaId, setArea] = usePersisted<TaskGroup>("tarefas:area", "stefanini");
  const [sort, setSort] = usePersisted<SortMode>("tarefas:ordem", "urgencia");
  const area = areaOf(areaId);
  const [view, setView] = useState<"ativas" | "feitas">("ativas");
  const [creating, setCreating] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [adiarId, setAdiarId] = useState<number | null>(null);
  const [drawer, setDrawer] = useState(false);
  const [leaving, setLeaving] = useState<number | null>(null);
  const [toast, setToast] = useState<Toast>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const today = startOfDay(new Date());

  const stats = useMemo(() => Object.fromEntries(AREAS.map((a) => [a.id, areaStats(tasks, a.id, today)])) as Record<TaskGroup, ReturnType<typeof areaStats>>, [tasks, today.getTime()]); // eslint-disable-line react-hooks/exhaustive-deps
  const st = stats[area.id];
  const mine = tasks.filter((t) => t.group === area.id).map(normalizeTask);
  const ativas = sortByUrgency(mine.filter((t) => !t.done), sort, today);
  const feitas = mine.filter((t) => t.done).sort((a, b) => (b.doneAt ?? "").localeCompare(a.doneAt ?? "") || b.id - a.id);
  const shown = view === "ativas" ? ativas : feitas;

  useFlip(gridRef, [shown.map((t) => t.id).join(","), editId, area.id, view, sort]);

  /* toast some sozinho */
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast((t) => (t?.id === toast.id ? null : t)), 4000);
    return () => clearTimeout(id);
  }, [toast]);
  const say = (text: string, undo?: () => void) => setToast({ id: Date.now(), text, undo });

  /* só a tarefa mexida muda; o resto da lista fica intacto (nada é regravado sozinho) */
  const patch = (id: number, f: (t: Task) => Task) => setTasks((all) => all.map((x) => (x.id === id ? f(x) : x)));
  const undone = (t: Task): Task => {
    const { doneAt: _d, ...rest } = t; // eslint-disable-line @typescript-eslint/no-unused-vars
    return { ...rest, done: false };
  };

  const concluir = (t: NTask, el: HTMLElement | null) => {
    const finish = () => {
      setLeaving(null);
      patch(t.id, (x) => ({ ...x, done: true, doneAt: new Date().toISOString() }));
      say(`Concluída: ${t.text}`, () => patch(t.id, undone));
    };
    if (el && !reduceMotion() && typeof el.animate === "function") {
      const r = el.getBoundingClientRect();
      confetti(r.left + r.width / 2, r.top + r.height / 2, isLate(t, today) ? MAGENTA : area.main);
      setLeaving(t.id);
      el.animate([{ transform: "none", opacity: 1 }, { transform: "scale(.85) rotate(-3deg)", opacity: 0 }], { duration: 280, easing: "ease-in", fill: "forwards" }).onfinish = finish;
    } else finish();
  };
  const restaurar = (t: NTask) => {
    patch(t.id, undone);
    const n = daysUntil(t.due, today);
    if (n !== null && n < -30) {
      setView("ativas");
      setEditId(t.id);
      say(`Restaurada: o prazo passou há ${-n} dias, escolha um novo`);
    } else say(`Restaurada: ${t.text}`);
  };
  const adiar = (t: NTask, dias: number | "mes") => {
    const due = dias === "mes" ? postponeMonth(t.due, today) : postpone(t.due, dias, today);
    patch(t.id, (x) => ({ ...x, due }));
    setAdiarId(null);
    say(`Adiada: ${longDue(due)}`);
  };
  const apagar = (t: NTask) => {
    const antes = tasks.find((x) => x.id === t.id);
    setTasks((all) => all.filter((x) => x.id !== t.id));
    setEditId(null);
    say(`Apagada: ${t.text}`, antes ? () => setTasks((all) => (all.some((x) => x.id === antes.id) ? all : [...all, antes])) : undefined);
  };
  const salvar = (t: NTask, d: Draft) => {
    patch(t.id, (x) => ({ ...x, text: d.text.trim(), desc: d.desc.trim() || undefined, due: d.due, prio: d.prio }));
    setEditId(null);
    say(`Salva: ${relDue(d.due, today)}`);
  };
  const criar = (d: Draft) => {
    const t: Task = { id: nextTaskId(tasks), text: d.text.trim(), done: false, group: d.group, due: d.due, prio: d.prio, createdAt: new Date().toISOString(), ...(d.desc.trim() ? { desc: d.desc.trim() } : {}) };
    setTasks((all) => [...all, { ...t, id: nextTaskId(all) }]);
    setCreating(false);
    setView("ativas");
    setArea(d.group);
    say(`Criada em ${areaOf(d.group).label}: ${relDue(d.due, today)}`);
  };

  const proxima = st.proxima ? normalizeTask(st.proxima) : null;
  const rootStyle = { "--area": area.main, "--area-light": area.light } as CSSProperties;

  return (
    <div className="tb" style={rootStyle} data-testid="atividades-blocos">
      <style>{CSS}</style>

      {/* ---------- cabeçalho ---------- */}
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", justifyContent: "space-between", gap: 16, marginBottom: 26 }}>
        <h2 className="tb-title">
          Tarefas<span className="dot tb-trans" style={{ background: area.main }} aria-hidden />
        </h2>
        <button className="pill new" onClick={() => { setCreating((c) => !c); setEditId(null); }} aria-expanded={creating}>
          {creating ? <X size={20} /> : <Plus size={20} />} {creating ? "Fechar" : "Nova tarefa"}
        </button>
      </div>

      {/* ---------- áreas ---------- */}
      <div className="areas" role="group" aria-label="Áreas">
        {AREAS.map((a) => {
          const s = stats[a.id];
          const on = a.id === area.id;
          return (
            <button key={a.id} className="area tb-trans" aria-pressed={on} onClick={() => { setArea(a.id); setEditId(null); setAdiarId(null); }} style={on ? { background: a.main } : undefined} aria-label={`${a.label}: ${s.ativas} ativas${s.atrasadas ? `, ${s.atrasadas} atrasadas` : ""}`}>
              <span className="vbar" style={{ background: on ? "#000" : a.main }} />
              <span className="txt">
                <span className="name">{a.label}</span>
                <span className="tag">
                  <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{a.tag}</span>
                  {s.atrasadas > 0 && (
                    <span className="badge" style={{ background: MAGENTA, color: "#000" }}>
                      {s.atrasadas} atrasada{s.atrasadas > 1 ? "s" : ""}
                    </span>
                  )}
                </span>
              </span>
              <span className="num">{s.ativas}</span>
            </button>
          );
        })}
      </div>

      {/* ---------- resumo da área ---------- */}
      <div className="sum">
        <Card label="Ativas" value={st.ativas} glow={area.main} />
        <Card label="Concluídas" value={st.feitas} glow={DONE_GREEN} />
        <Card label="Atrasadas" value={st.atrasadas} glow={st.atrasadas ? MAGENTA : "#5a5a55"} />
        <div className="card prog tb-trans" style={{ background: `radial-gradient(90% 70% at 30% 120%, ${area.main}38, transparent 70%), var(--s1)` }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 12 }}>
            <div className="pct" aria-label={`Progresso da área: ${st.pct}%`}>
              {st.pct}
              <sup>%</sup>
            </div>
            <div style={{ textAlign: "right" }}>
              <div style={{ fontSize: 13, color: "#c9c9c4", fontWeight: 600 }}>{area.label}</div>
              <div style={{ fontWeight: 900, fontSize: 20, letterSpacing: "-.02em", whiteSpace: "nowrap" }}>
                {st.feitas}/{st.total} concluídas
              </div>
            </div>
          </div>
          <div>
            <div className="bar" role="progressbar" aria-valuenow={st.pct} aria-valuemin={0} aria-valuemax={100} aria-label={`Progresso de ${area.label}`}>
              <i style={{ width: `${Math.max(st.pct, st.feitas ? 14 : 0)}%`, background: `linear-gradient(90deg, ${area.light}, ${area.main} 55%, ${MAGENTA})`, boxShadow: `0 0 28px ${area.main}66` }} />
              <span style={st.pct >= 14 || !st.feitas ? { color: st.feitas ? "#000" : "var(--mute)" } : { color: "var(--ink)", left: `calc(14% + 12px)` }}>{st.feitas} feitas</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 12, fontSize: 13, color: "var(--mute)", fontWeight: 600 }}>
              <Clock size={14} /> próximo prazo: {proxima ? (proxima.due ? relDue(proxima.due, today) : "sem prazo definido") : "nada pendente"}
            </div>
          </div>
        </div>
      </div>

      {/* ---------- nova tarefa ---------- */}
      {creating && (
        <TaskForm
          mode="new"
          initial={{ text: "", desc: "", due: "", prio: "media", group: area.id }}
          today={today}
          onCancel={() => setCreating(false)}
          onSave={criar}
        />
      )}

      {/* ---------- barra de ferramentas ---------- */}
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12, margin: "26px 0 16px" }}>
        <div className="tabs" role="tablist" aria-label="Ativas ou feitas">
          <button role="tab" aria-selected={view === "ativas"} className="tb-trans" onClick={() => setView("ativas")}>
            ATIVAS <span className="cnt">{ativas.length}</span>
          </button>
          <button role="tab" aria-selected={view === "feitas"} className="tb-trans" onClick={() => setView("feitas")}>
            FEITAS <span className="cnt">{feitas.length}</span>
          </button>
        </div>
        <label style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 15, color: "#c9c9c4", fontWeight: 600 }}>
          Ordenar
          <select className="sel" value={sort} onChange={(e) => setSort(e.target.value as SortMode)}>
            <option value="urgencia">Urgência</option>
            <option value="prioridade">Prioridade</option>
          </select>
        </label>
      </div>

      {/* ---------- grade de blocos ---------- */}
      <div className="grid" ref={gridRef} role="list" aria-label={view === "ativas" ? `Tarefas ativas de ${area.label}` : `Tarefas feitas de ${area.label}`}>
        {shown.length === 0 && <div className="empty">{view === "ativas" ? `Tudo feito em ${area.label} 🎉` : `Nada concluído em ${area.label} ainda`}</div>}
        {view === "ativas" &&
          ativas.map((t) =>
            t.id === editId ? (
              <div key={t.id} data-flip={t.id} role="listitem" style={{ gridColumn: `span ${SPAN.edit[0]}`, gridRow: `span ${SPAN.edit[1]}` }}>
                <TaskForm mode="edit" initial={{ text: t.text, desc: t.desc ?? "", due: t.due ?? "", prio: t.prio, group: t.group }} today={today} onCancel={() => setEditId(null)} onSave={(d) => salvar(t, d)} onDelete={() => apagar(t)} />
              </div>
            ) : (
              <Block
                key={t.id}
                t={t}
                today={today}
                area={area}
                leaving={leaving === t.id}
                adiarOpen={adiarId === t.id}
                onConcluir={(el) => concluir(t, el)}
                onEditar={() => { setEditId(t.id); setAdiarId(null); setCreating(false); }}
                onAdiarToggle={() => setAdiarId((a) => (a === t.id ? null : t.id))}
                onAdiar={(d) => adiar(t, d)}
              />
            )
          )}
        {view === "feitas" &&
          feitas.map((t) => (
            <article key={t.id} data-flip={t.id} role="listitem" aria-label={`${t.text}, concluída`} className="blk s" style={{ gridRow: "span 3", background: "#141414", border: "1px solid var(--line)", color: "var(--mute)", opacity: 0.85 }}>
              <span className="badge" style={{ background: DONE_GREEN, color: "#000", alignSelf: "flex-start" }}>
                <Check size={12} /> Feita
              </span>
              <p className="t" style={{ textDecoration: "line-through", marginTop: 10, color: "var(--mute)" }}>{t.text}</p>
              <span className="when" style={{ fontWeight: 600 }}>{t.doneAt ? `concluída em ${new Date(t.doneAt).toLocaleDateString("pt-BR")}` : "concluída"}</span>
              <div className="acts">
                <button className="pill" style={{ background: "#f4f4f0", color: "#000" }} onClick={() => restaurar(t)} aria-label={`Restaurar ${t.text}`}>
                  <RotateCcw size={16} /> <span className="lbl">Restaurar</span>
                </button>
              </div>
            </article>
          ))}
      </div>

      {/* ---------- gaveta das concluídas ---------- */}
      {view === "ativas" && feitas.length > 0 && (
        <div className="drawer">
          <button onClick={() => setDrawer((o) => !o)} aria-expanded={drawer}>
            <Check size={18} color={DONE_GREEN} />
            <span style={{ flex: 1 }}>
              Concluídas ({feitas.length}) <span style={{ color: "var(--mute)", fontWeight: 500 }}>· {drawer ? "toque para recolher" : "recolhidas · toque para ver e restaurar"}</span>
            </span>
            <ChevronDown size={18} style={{ transform: drawer ? "rotate(180deg)" : "none", transition: "transform .25s" }} />
          </button>
          {drawer && (
            <ul>
              {feitas.map((t) => (
                <li key={t.id}>
                  <span style={{ flex: 1, minWidth: 0, textDecoration: "line-through", color: "var(--mute)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.text}</span>
                  <span style={{ fontSize: 12, color: "var(--mute)", whiteSpace: "nowrap" }}>{t.doneAt ? new Date(t.doneAt).toLocaleDateString("pt-BR") : ""}</span>
                  <button className="pill" style={{ minHeight: 40, padding: "0 14px", background: "var(--s2)", color: "var(--ink)", border: "1px solid var(--line)" }} onClick={() => restaurar(t)} aria-label={`Restaurar ${t.text}`}>
                    ↺ Restaurar
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* ---------- toast ---------- */}
      <div aria-live="polite" role="status">
        {toast && (
          <div className="toast">
            <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{toast.text}</span>
            {toast.undo && (
              <button
                onClick={() => {
                  toast.undo?.();
                  setToast(null);
                }}
              >
                Desfazer
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function Card({ label, value, glow }: { label: string; value: number; glow: string }) {
  return (
    <div className="card tb-trans" style={{ background: `radial-gradient(85% 60% at 50% 105%, ${glow}aa, ${glow}22 55%, transparent 80%), var(--s1)` }}>
      <span className="clab">
        <i style={{ background: glow }} /> {label}
      </span>
      <div className="big">{value}</div>
    </div>
  );
}

/* ---------- bloco de uma tarefa ativa ---------- */
function Block({
  t,
  today,
  area,
  leaving,
  adiarOpen,
  onConcluir,
  onEditar,
  onAdiarToggle,
  onAdiar,
}: {
  t: NTask;
  today: Date;
  area: (typeof AREAS)[number];
  leaving: boolean;
  adiarOpen: boolean;
  onConcluir: (el: HTMLElement | null) => void;
  onEditar: () => void;
  onAdiarToggle: () => void;
  onAdiar: (d: number | "mes") => void;
}) {
  const ref = useRef<HTMLElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const size = blockSize(t, today);
  const late = isLate(t, today);
  const [cols, rows] = SPAN[size];
  const dp = dueParts(t.due);
  const rel = relDue(t.due, today);

  /* clicar fora fecha o menu de adiar */
  useEffect(() => {
    if (!adiarOpen) return;
    const on = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node) && !(e.target as HTMLElement).closest?.("[data-adiar]")) onAdiarToggle();
    };
    document.addEventListener("pointerdown", on);
    return () => document.removeEventListener("pointerdown", on);
  }, [adiarOpen, onAdiarToggle]);

  const look: CSSProperties = late
    ? { background: MAGENTA, color: "#000" }
    : t.prio === "alta"
      ? { background: area.main, color: "#000" }
      : t.prio === "media"
        ? { background: area.light, color: "#000" }
        : { background: "#151515", color: "var(--ink)", border: "1px solid var(--line)" };
  const dark = !late && t.prio === "baixa";

  return (
    <article
      ref={ref}
      data-flip={t.id}
      role="listitem"
      aria-label={`${t.text}, ${rel}`}
      className={`blk ${size}${dark ? " dark" : ""} tb-trans`}
      style={{ ...look, gridColumn: `span ${cols}`, gridRow: `span ${rows}`, pointerEvents: leaving ? "none" : undefined, zIndex: adiarOpen ? 5 : undefined }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {late ? (
            <span className="tag" style={{ background: "#000", color: MAGENTA }}>⚠ Atrasada</span>
          ) : (
            <span className="tag prio" style={dark ? { background: "#242424", color: "#a5a5a0" } : { background: "rgba(0,0,0,.12)", color: "#000" }}>
              {t.prio === "alta" ? "Alta" : t.prio === "media" ? "Média" : "Baixa"}
            </span>
          )}
          {t.fonte && (
            <span className="tag crm" title={t.fonte} style={dark ? { background: "#242424", color: "#a5a5a0" } : { background: "rgba(0,0,0,.12)", color: "#000" }}>
              {t.fonte}
            </span>
          )}
          {!t.due && (
            <button className="tag" onClick={onEditar} style={{ background: "#000", color: "#fff", border: 0, cursor: "pointer", minHeight: 24 }}>
              Definir prazo
            </button>
          )}
        </div>
        {dp && (
          <div aria-hidden>
            <div className="daybig">{dp.day}</div>
            <div className="daysub">{dp.sub}</div>
          </div>
        )}
      </div>

      <p className="t" style={{ marginTop: 12 }}>{t.text}</p>
      {t.desc && (size === "xl" || size === "m") && <p className="d">{t.desc}</p>}

      <span className="when">
        <Clock size={14} aria-hidden /> {t.due && (size === "xl" || size === "l") ? `${longDue(t.due)} · ${rel}` : rel}
      </span>

      <div className="acts">
        <button className="pill ok" style={{ background: dark ? area.main : "#000", color: dark ? "#000" : "#fff" }} onClick={() => onConcluir(ref.current)} aria-label={`Concluir ${t.text}`}>
          <Check size={18} /> <span className="lbl">Concluir</span>
        </button>
        <button className="pill sec" onClick={onEditar} aria-label={`Editar ${t.text}`}>
          <Pencil size={16} /> <span className="lbl">Editar</span>
        </button>
        <button className="pill sec" data-adiar onClick={onAdiarToggle} aria-label={`Adiar ${t.text}`} aria-expanded={adiarOpen}>
          <AlarmClockPlus size={16} /> <span className="lbl">Adiar</span>
        </button>
      </div>

      {adiarOpen && (
        <div className="menu" ref={menuRef} role="menu" aria-label="Adiar para">
          {([[1, "+1 dia"], [3, "+3 dias"], [7, "+1 semana"], ["mes", "+1 mês"]] as const).map(([d, l]) => (
            <button key={l} role="menuitem" onClick={() => onAdiar(d)}>
              {l}
            </button>
          ))}
        </div>
      )}
    </article>
  );
}

/* ---------- formulário: nova tarefa (painel acima da grade) ou edição (o próprio bloco) ---------- */
function TaskForm({
  mode,
  initial,
  today,
  onSave,
  onCancel,
  onDelete,
}: {
  mode: "new" | "edit";
  initial: Draft;
  today: Date;
  onSave: (d: Draft) => void;
  onCancel: () => void;
  onDelete?: () => void;
}) {
  const [d, setD] = useState<Draft>(initial);
  const [err, setErr] = useState("");
  const [confirmDel, setConfirmDel] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);
  const area = areaOf(d.group);
  useEffect(() => titleRef.current?.focus(), []);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!d.text.trim()) return setErr("Escreva o título da tarefa.");
    if (!parseYmd(d.due)) return setErr(PRAZO_MSG);
    onSave(d);
  };
  const atalhos: [string, Date][] = [
    ["Hoje", today],
    ["Amanhã", addDays(today, 1)],
    ["Sexta", nextFriday(today)],
    ["Próx. semana", addDays(today, 7)],
    ["Sem pressa · 90 dias", addDays(today, 90)],
  ];
  const isNew = mode === "new";

  return (
    <form
      onSubmit={submit}
      className={`blk ${isNew ? "" : "edit"}`}
      aria-label={isNew ? "Nova tarefa" : "Editar tarefa"}
      style={{ ["--area" as string]: area.main, ...(isNew ? { background: "var(--s1)", border: `2px solid ${area.main}`, marginTop: 14 } : { height: "100%" }), gap: 10, overflowY: isNew ? undefined : "auto" } as CSSProperties}
    >
      <input
        ref={titleRef}
        value={d.text}
        onChange={(e) => { setD({ ...d, text: e.target.value }); setErr(""); }}
        placeholder="O que precisa ser feito?"
        aria-label="Título"
        style={{ fontWeight: 900, fontSize: isNew ? 28 : 22, letterSpacing: "-.03em", padding: "12px 14px" }}
      />
      <textarea value={d.desc} onChange={(e) => setD({ ...d, desc: e.target.value })} placeholder="Descrição (opcional)" aria-label="Descrição" rows={2} style={{ padding: "10px 14px", resize: "vertical" }} />

      {isNew && (
        <div>
          <span className="lab">Área</span>
          <div className="opts" style={{ marginTop: 6 }} role="group" aria-label="Área">
            {AREAS.map((a) => (
              <button type="button" key={a.id} aria-pressed={d.group === a.id} onClick={() => setD({ ...d, group: a.id })} style={d.group === a.id ? { background: a.main, color: "#000", borderColor: "transparent" } : undefined}>
                {a.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div>
        <span className="lab">Prazo</span>
        <div className="opts" style={{ marginTop: 6, alignItems: "center" }} role="group" aria-label="Prazo">
          {atalhos.map(([l, dt]) => (
            <button type="button" key={l} aria-pressed={d.due === toYmd(dt)} onClick={() => { setD({ ...d, due: toYmd(dt) }); setErr(""); }}>
              {l}
            </button>
          ))}
          <input type="date" value={d.due} onChange={(e) => { setD({ ...d, due: e.target.value }); setErr(""); }} aria-label="Data do prazo" style={{ minHeight: 40, padding: "0 12px", borderRadius: 999, colorScheme: "dark" }} />
        </div>
      </div>

      <div>
        <span className="lab">Prioridade</span>
        <div className="opts" style={{ marginTop: 6 }} role="group" aria-label="Prioridade">
          {PRIOS.map((p) => (
            <button type="button" key={p.id} aria-pressed={d.prio === p.id} onClick={() => setD({ ...d, prio: p.id })}>
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {err && <p className="err" role="alert">{err}</p>}

      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: "auto", paddingTop: 4 }}>
        <button type="submit" className="pill" style={{ background: area.main, color: "#000" }}>
          <Check size={16} /> {isNew ? "Criar tarefa" : "Salvar"}
        </button>
        <button type="button" className="pill" onClick={onCancel} style={{ background: "transparent", color: "var(--ink)", borderColor: "var(--line)" }}>
          Cancelar
        </button>
        {onDelete &&
          (confirmDel ? (
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6, marginLeft: "auto" }}>
              <span style={{ fontSize: 13, fontWeight: 700 }}>Apagar de vez?</span>
              <button type="button" className="pill" onClick={onDelete} style={{ background: MAGENTA, color: "#000" }}>
                Sim, apagar
              </button>
              <button type="button" className="pill" onClick={() => setConfirmDel(false)} style={{ background: "transparent", color: "var(--ink)", borderColor: "var(--line)" }}>
                Não
              </button>
            </span>
          ) : (
            <button type="button" className="pill" onClick={() => setConfirmDel(true)} style={{ marginLeft: "auto", background: "transparent", color: "var(--mute)", borderColor: "transparent" }} aria-label="Apagar tarefa">
              <Trash2 size={16} /> Apagar
            </button>
          ))}
      </div>
    </form>
  );
}
