/** Busca global (Ctrl+K) e central de notificações. Só leem registros que já existem nos módulos. */
import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, ArrowUpRight, Bell, CalendarClock, CheckCheck, Clock3, CornerDownLeft, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { MenuId } from "@/app/menus";
import type { SharkStore } from "@/features/shark/Shark";
import { artName, isDone } from "@/features/shark/data";
import type { CrmStore } from "@/features/stefanini2/crm/store";
import { isActOpen, isOpportunity, norm } from "@/features/stefanini2/crm/model";
import type { Task } from "@/features/tarefas/TaskBlocks";
import { relDue } from "@/features/tarefas/logic";
import { actTarget, taskTarget, type GoTarget, type Notif } from "./homeData";

/* =============================== busca =============================== */
type Hit = { id: string; group: string; title: string; sub: string; go: GoTarget | { t: "menu"; id: MenuId } };

export function CommandPalette({
  open,
  onClose,
  tasks,
  crm,
  shark,
  menus,
  go,
  goMenu,
}: {
  open: boolean;
  onClose: () => void;
  tasks: Task[];
  crm: CrmStore;
  shark: SharkStore;
  menus: { id: MenuId; label: string }[];
  go: (g: GoTarget) => void;
  goMenu: (m: MenuId) => void;
}) {
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (open) {
      setQ("");
      setSel(0);
      window.setTimeout(() => input.current?.focus(), 10);
    }
  }, [open]);

  const index = useMemo<Hit[]>(() => {
    if (!open) return [];
    const cName = (id?: string) => crm.clients.find((c) => c.id === id)?.fantasia || crm.clients.find((c) => c.id === id)?.nome || "";
    return [
      ...menus.map((m) => ({ id: `m${m.id}`, group: "Menus", title: m.label, sub: "Abrir menu", go: { t: "menu" as const, id: m.id } })),
      ...tasks.filter((t) => !t.done && t.artId == null).map((t) => ({ id: `t${t.crmId ?? t.id}`, group: "Tarefas", title: t.text, sub: [t.fonte ?? "Tarefa", t.due ? relDue(t.due) : "sem prazo"].join(" · "), go: taskTarget(t, crm) })),
      ...shark.clients.map((c) => ({ id: `s${c.id}`, group: "Projetos Shark", title: c.name, sub: c.notes || "Projeto Shark", go: { t: "shark" as const, id: c.id } })),
      ...shark.arts.filter((a) => !isDone(a)).map((a) => ({ id: `a${a.id}`, group: "Projetos Shark", title: `${artName(a)}${a.title ? ` · ${a.title}` : ""}`, sub: shark.clients.find((c) => c.id === a.clientId)?.name ?? "Shark", go: { t: "shark" as const, id: a.clientId } })),
      ...crm.clients.map((c) => ({ id: `c${c.id}`, group: "Clientes Stefanini", title: c.fantasia || c.nome, sub: [c.nome !== c.fantasia ? c.nome : "", c.cnpj].filter(Boolean).join(" · ") || "Cliente", go: { t: "crm-cliente" as const, id: c.id } })),
      ...crm.deals.map((d) => ({ id: `d${d.id}`, group: isOpportunity(d) ? "Oportunidades" : "Projetos Stefanini", title: d.opp?.nome || d.nome, sub: [cName(d.clientId), d.edital, d.tema].filter(Boolean).join(" · "), go: { t: "crm-negocio" as const, id: d.id } })),
      ...crm.contacts.map((p) => ({ id: `p${p.id}`, group: "Contatos", title: p.nome, sub: [p.cargo, cName(p.clientId)].filter(Boolean).join(" · "), go: { t: "crm-cliente" as const, id: p.clientId } })),
      ...crm.activities.filter(isActOpen).map((a) => ({ id: `x${a.id}`, group: "Compromissos", title: a.titulo, sub: [a.tipo, a.vencimento, cName(a.clientId)].filter(Boolean).join(" · "), go: actTarget(a) })),
    ];
  }, [open, tasks, crm, shark, menus]);

  const hits = useMemo(() => {
    const words = norm(q).split(/\s+/).filter(Boolean);
    if (!words.length) return index.filter((h) => h.group === "Menus" || h.group === "Tarefas").slice(0, 12);
    return index.filter((h) => words.every((w) => norm(`${h.title} ${h.sub} ${h.group}`).includes(w))).slice(0, 40);
  }, [q, index]);
  useEffect(() => setSel(0), [q]);

  if (!open) return null;
  const pick = (h: Hit) => {
    onClose();
    if (h.go.t === "menu") goMenu(h.go.id);
    else go(h.go);
  };
  let lastGroup = "";
  return (
    <div className="fixed inset-0 z-[80] flex items-start justify-center bg-black/70 px-3 pt-[10vh] backdrop-blur-sm" onMouseDown={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Busca global" className="w-full max-w-xl overflow-hidden rounded-[22px] border border-[#2a2a2a] bg-[#121212] text-[#f4f4f0] shadow-2xl" onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-3 border-b border-[#262626] px-4">
          <Search className="h-4 w-4 shrink-0 text-[#8a8a85]" />
          <input
            ref={input}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") onClose();
              else if (e.key === "ArrowDown") (e.preventDefault(), setSel((s) => Math.min(s + 1, hits.length - 1)));
              else if (e.key === "ArrowUp") (e.preventDefault(), setSel((s) => Math.max(s - 1, 0)));
              else if (e.key === "Enter" && hits[sel]) pick(hits[sel]);
            }}
            placeholder="Buscar tarefas, projetos, clientes, compromissos…"
            aria-label="Buscar"
            className="h-14 w-full bg-transparent text-[15px] outline-none placeholder:text-[#6f6f6a]"
          />
          <button onClick={onClose} aria-label="Fechar busca" className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-[#8a8a85] hover:bg-[#1f1f1f] hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>
        <ul className="max-h-[60vh] overflow-y-auto p-2" role="listbox">
          {hits.length === 0 && <li className="px-3 py-8 text-center text-sm text-[#8a8a85]">Nada encontrado para “{q}”.</li>}
          {hits.map((h, i) => {
            const head = h.group !== lastGroup;
            lastGroup = h.group;
            return (
              <li key={h.id}>
                {head && <p className="px-3 pb-1 pt-3 text-[10px] font-bold uppercase tracking-[0.14em] text-[#6f6f6a]">{h.group}</p>}
                <button
                  role="option"
                  aria-selected={i === sel}
                  onMouseEnter={() => setSel(i)}
                  onClick={() => pick(h)}
                  className={cn("flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left", i === sel ? "bg-[#1f1f1f]" : "")}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{h.title}</span>
                    <span className="block truncate text-xs text-[#8a8a85]">{h.sub}</span>
                  </span>
                  {i === sel && <CornerDownLeft className="h-3.5 w-3.5 shrink-0 text-[#8a8a85]" />}
                </button>
              </li>
            );
          })}
        </ul>
        <p className="border-t border-[#262626] px-4 py-2 text-[11px] text-[#6f6f6a]">↑ ↓ para navegar · Enter abre · Esc fecha · Ctrl+K em qualquer tela</p>
      </div>
    </div>
  );
}

/** Ctrl+K / ⌘K abre a busca em qualquer tela */
export function useCtrlK(onOpen: () => void) {
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpen();
      }
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, [onOpen]);
}

/* =============================== notificações =============================== */
const TONE = {
  late: { icon: AlertTriangle, cls: "text-[#ff6b5a]", label: "Atrasado" },
  soon: { icon: Clock3, cls: "text-[#ff9ccf]", label: "Prazo próximo" },
  info: { icon: CalendarClock, cls: "text-[#9b8cff]", label: "Novo" },
};

export function NotificationCenter({
  open,
  onClose,
  items,
  read,
  setRead,
  go,
}: {
  open: boolean;
  onClose: () => void;
  items: Notif[];
  read: string[];
  setRead: (ids: string[]) => void;
  go: (g: GoTarget) => void;
}) {
  const [tab, setTab] = useState<"novas" | "todas">("novas");
  useEffect(() => {
    if (!open) return;
    const on = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, [open, onClose]);
  if (!open) return null;
  const readSet = new Set(read);
  const unread = items.filter((n) => !readSet.has(n.id));
  const list = tab === "novas" ? unread : items;
  const mark = (id: string) => setRead([...new Set([...read, id])]);
  return (
    <div className="fixed inset-0 z-[75]" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-label="Notificações"
        onMouseDown={(e) => e.stopPropagation()}
        className="absolute right-3 top-16 flex max-h-[75vh] w-[min(400px,calc(100vw-24px))] flex-col overflow-hidden rounded-[22px] border border-[#2a2a2a] bg-[#121212] text-[#f4f4f0] shadow-2xl md:right-8 md:top-24"
      >
        <div className="flex items-center gap-2 border-b border-[#262626] px-4 py-3">
          <Bell className="h-4 w-4 text-[#ff4fa3]" />
          <p className="flex-1 text-sm font-extrabold">Notificações</p>
          {unread.length > 0 && (
            <button onClick={() => setRead([...new Set([...read, ...items.map((n) => n.id)])])} className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold text-[#c9c9c4] hover:bg-[#1f1f1f]">
              <CheckCheck className="h-3.5 w-3.5" /> Marcar todas como lidas
            </button>
          )}
          <button onClick={onClose} aria-label="Fechar notificações" className="grid h-7 w-7 place-items-center rounded-full text-[#8a8a85] hover:bg-[#1f1f1f]">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex gap-1 px-3 pt-3">
          {(["novas", "todas"] as const).map((t) => (
            <button key={t} onClick={() => setTab(t)} className={cn("rounded-full px-3 py-1 text-xs font-bold uppercase tracking-[0.08em]", tab === t ? "bg-[#ffffff] text-[#000000]" : "text-[#8a8a85] hover:text-white")}>
              {t === "novas" ? `Não lidas ${unread.length}` : `Todas ${items.length}`}
            </button>
          ))}
        </div>
        <ul className="flex-1 overflow-y-auto p-2">
          {list.length === 0 && <li className="px-3 py-10 text-center text-sm text-[#8a8a85]">{tab === "novas" ? "Nenhuma notificação nova." : "Nada pendente por aqui."}</li>}
          {list.map((n) => {
            const T = TONE[n.tone];
            const isRead = readSet.has(n.id);
            return (
              <li key={n.id} className={cn("group flex items-start gap-3 rounded-xl px-3 py-2.5 hover:bg-[#1a1a1a]", isRead && "opacity-55")}>
                <T.icon className={cn("mt-0.5 h-4 w-4 shrink-0", T.cls)} aria-label={T.label} />
                <button
                  onClick={() => {
                    mark(n.id);
                    onClose();
                    go(n.go);
                  }}
                  className="min-w-0 flex-1 text-left"
                >
                  <span className="block text-sm font-semibold leading-snug">{n.title}</span>
                  <span className="block text-xs text-[#8a8a85]">{n.detail}</span>
                </button>
                {!isRead ? (
                  <button onClick={() => mark(n.id)} title="Marcar como lida" aria-label="Marcar como lida" className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-[#8a8a85] hover:bg-[#262626] hover:text-white">
                    <CheckCheck className="h-3.5 w-3.5" />
                  </button>
                ) : (
                  <ArrowUpRight className="mt-1 h-3.5 w-3.5 shrink-0 text-[#6f6f6a]" />
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
