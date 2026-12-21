/** Quadro Kanban: centro da operação. 8 etapas, arrastar e soltar, filtros, busca, colunas recolhíveis. */
import { useMemo, useRef, useState } from "react";
import { AlertTriangle, ArrowLeft, ArrowRight, ChevronsLeftRight, GripVertical, Layers, Plus, Search, SlidersHorizontal, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { usePersisted } from "@/lib/storage";
import { Btn, Chips, DueTag, PrioTag, Thumb, inp, sel, useToast, usePeople } from "./ui";
import { PRIOS, STAGES, artName, daysUntil, type Art, type SharkStore, type Stage } from "./data";
import { attention, isLate, pendingAdjustments, stageDue, lastVersion, vLabel } from "./logic";
import { useMover } from "./Mover";
import { ArtForm } from "./ArtForm";

type DueF = "todos" | "atrasadas" | "hoje" | "semana" | "sem";

export function Quadro({ store, preset }: { store: SharkStore; preset?: { attention?: boolean } }) {
  const { clients, arts, projects, types } = store;
  const people = usePeople(store);
  const [f, setF] = useState({ client: 0, project: 0, owner: "", prio: "", stage: "", due: "todos" as DueF, type: "", q: "", attention: preset?.attention ?? false });
  const [showFilters, setShowFilters] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [dragId, setDragId] = useState<number | null>(null);
  const dragRef = useRef<number | null>(null); // o estado pode não ter re-renderizado quando o dragover chega
  const [over, setOver] = useState<Stage | null>(null);
  const [showAllDone, setShowAllDone] = useState(false);
  const [collapsed, setCollapsed] = usePersisted<Stage[]>("shark:colunas-recolhidas", []);
  const { toast, node: toastNode } = useToast();
  const mover = useMover(store, toast);
  const today = new Date().toISOString().slice(0, 10);
  const clientById = useMemo(() => new Map(clients.map((c) => [c.id, c])), [clients]);
  const projectById = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);
  const set = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }));

  const q = f.q.trim().toLowerCase();
  const visible = arts.filter((a) => {
    if (f.client && a.clientId !== f.client) return false;
    if (f.project && a.projectId !== f.project) return false;
    if (f.owner && (a.owner ?? "") !== f.owner) return false;
    if (f.prio && (a.prio ?? "media") !== f.prio) return false;
    if (f.stage && a.status !== f.stage) return false;
    if (f.type && a.type !== f.type) return false;
    if (f.attention && !attention(a, today)) return false;
    if (f.due !== "todos") {
      const d = stageDue(a);
      if (f.due === "sem") {
        if (d) return false;
      } else if (!d) return false;
      else {
        const n = daysUntil(d.date);
        if (f.due === "atrasadas" && n >= 0) return false;
        if (f.due === "hoje" && n !== 0) return false;
        if (f.due === "semana" && (n < 0 || n > 7)) return false;
      }
    }
    if (!q) return true;
    const c = clientById.get(a.clientId);
    const p = a.projectId ? projectById.get(a.projectId) : undefined;
    return `${artName(a)} ${a.title} ${a.type ?? ""} ${c?.name ?? ""} ${p?.name ?? ""} ${a.owner ?? ""}`.toLowerCase().includes(q);
  });
  const activeFilters = [f.client, f.project, f.owner, f.prio, f.stage, f.type, f.due !== "todos", f.attention].filter(Boolean).length;

  const drop = (stage: Stage) => {
    const id = dragRef.current ?? dragId;
    const a = id != null ? arts.find((x) => x.id === id) : undefined;
    dragRef.current = null;
    if (a) mover.request(a, stage);
    setDragId(null);
    setOver(null);
  };
  const toggleCol = (s: Stage) => setCollapsed((l) => (l.includes(s) ? l.filter((x) => x !== s) : [...l, s]));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[200px] flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5c5c58]" />
          <input id="shark-busca" value={f.q} onChange={(e) => set({ q: e.target.value })} placeholder="Buscar arte, cliente ou projeto" aria-label="Buscar arte" className={cn(inp, "pl-9")} />
        </div>
        <Btn onClick={() => setShowFilters((v) => !v)} aria-expanded={showFilters}>
          <SlidersHorizontal /> Filtros {activeFilters > 0 && <span className="rounded-full bg-[#ff4d17] px-1.5 text-[10px] text-[#000000]">{activeFilters}</span>}
        </Btn>
        <Btn kind={f.attention ? "solid" : "ghost"} aria-pressed={f.attention} onClick={() => set({ attention: !f.attention })}>
          <AlertTriangle /> Precisa de atenção
        </Btn>
        <Btn kind="primary" className="ml-auto" onClick={() => setShowForm((v) => !v)}>
          <Plus /> Nova arte
        </Btn>
      </div>

      {showFilters && (
        <div className="grid gap-2 rounded-2xl border border-[#262626] bg-[#0f0f0f] p-3 sm:grid-cols-3 lg:grid-cols-6">
          <select aria-label="Filtrar por cliente" value={f.client} onChange={(e) => set({ client: Number(e.target.value), project: 0 })} className={sel}>
            <option value={0}>Todos os clientes</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select aria-label="Filtrar por projeto" value={f.project} onChange={(e) => set({ project: Number(e.target.value) })} className={sel}>
            <option value={0}>Todos os projetos</option>
            {projects
              .filter((p) => !f.client || p.clientId === f.client)
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
          </select>
          <select aria-label="Filtrar por responsável" value={f.owner} onChange={(e) => set({ owner: e.target.value })} className={sel}>
            <option value="">Todos os responsáveis</option>
            {people.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
          <select aria-label="Filtrar por prioridade" value={f.prio} onChange={(e) => set({ prio: e.target.value })} className={sel}>
            <option value="">Todas as prioridades</option>
            {PRIOS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
          <select aria-label="Filtrar por etapa" value={f.stage} onChange={(e) => set({ stage: e.target.value })} className={sel}>
            <option value="">Todas as etapas</option>
            {STAGES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
          <select aria-label="Filtrar por tipo de peça" value={f.type} onChange={(e) => set({ type: e.target.value })} className={sel}>
            <option value="">Todos os tipos</option>
            {types.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
          <div className="sm:col-span-3 lg:col-span-6">
            <Chips<DueF>
              label="Prazo"
              value={f.due}
              onChange={(due) => set({ due })}
              options={[
                { value: "todos", label: "Qualquer prazo" },
                { value: "atrasadas", label: "Atrasadas", count: arts.filter(isLate).length },
                { value: "hoje", label: "Vence hoje" },
                { value: "semana", label: "Próximos 7 dias" },
                { value: "sem", label: "Sem prazo" },
              ]}
            />
          </div>
          {activeFilters > 0 && (
            <Btn className="w-fit" onClick={() => setF({ client: 0, project: 0, owner: "", prio: "", stage: "", due: "todos", type: "", q: f.q, attention: false })}>
              <X /> Limpar filtros
            </Btn>
          )}
        </div>
      )}

      {showForm && <ArtForm store={store} onClose={() => setShowForm(false)} defaultClient={f.client || undefined} defaultProject={f.project || undefined} onSaved={() => toast("Arte criada em Briefing recebido")} />}

      <p className="hidden items-center gap-1 px-1 text-xs text-[#8a8a85] lg:flex">
        <GripVertical className="h-3.5 w-3.5" /> Arraste as artes entre as colunas. <ChevronsLeftRight className="ml-2 h-3.5 w-3.5" /> Clique no nome da coluna para recolher.
      </p>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:overflow-x-auto lg:pb-3" data-testid="kanban">
        {STAGES.map((s, si) => {
          let list = visible.filter((a) => a.status === s.id);
          const total = list.length;
          const late = list.filter(isLate).length;
          if (s.id === "entregue") list = [...list].sort((a, b) => ((b.doneAt ?? "") + b.id > (a.doneAt ?? "") + a.id ? 1 : -1));
          else list = [...list].sort((a, b) => (stageDue(a)?.date ?? "9").localeCompare(stageDue(b)?.date ?? "9"));
          const hidden = s.id === "entregue" && !showAllDone ? Math.max(0, list.length - 6) : 0;
          if (hidden) list = list.slice(0, 6);
          const isCol = collapsed.includes(s.id);
          return (
            <section
              key={s.id}
              data-stage={s.id}
              aria-label={s.label}
              onDragOver={(e) => {
                if (dragRef.current == null && dragId == null) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
                if (over !== s.id) setOver(s.id);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver((o) => (o === s.id ? null : o));
              }}
              onDrop={(e) => {
                e.preventDefault();
                drop(s.id);
              }}
              className={cn(
                "shrink-0 rounded-[20px] border border-[#262626] bg-[#0f0f0f] p-2.5 transition-colors lg:flex lg:max-h-[calc(100dvh-220px)] lg:flex-col",
                isCol ? "lg:w-[64px]" : "lg:w-[272px]",
                over === s.id && "border-[#ff4d17] bg-[#1a0f0a]"
              )}
            >
              <button onClick={() => toggleCol(s.id)} aria-expanded={!isCol} aria-label={`${isCol ? "Abrir" : "Recolher"} coluna ${s.label}`} className={cn("flex w-full items-center gap-2 rounded-xl px-1.5 pb-2 pt-1 text-left", isCol && "lg:flex-col lg:items-center")}>
                <i className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: s.color }} />
                <span className={cn("min-w-0 flex-1", isCol && "lg:hidden")}>
                  <span className="block text-sm font-extrabold leading-tight">{s.label}</span>
                  <span className="block text-[11px] text-[#8a8a85]">{s.hint}</span>
                </span>
                {isCol && <span className="hidden text-[11px] font-bold text-[#8a8a85] [writing-mode:vertical-rl] lg:block">{s.short}</span>}
                {late > 0 && (
                  <span title={`${late} atrasada(s)`} className="rounded-full bg-[#ff6b5a] px-1.5 text-[10px] font-extrabold text-[#000000]">
                    {late}!
                  </span>
                )}
                <span className={cn("grid h-6 min-w-6 place-items-center rounded-full px-1.5 text-[11px] font-bold tabular-nums", s.id === "entregue" ? "bg-[#ffffff] text-[#000000]" : "bg-[#1c1c1c]")}>{total}</span>
              </button>
              {!isCol && (
                <div className="space-y-2 lg:min-h-[60px] lg:overflow-y-auto lg:pr-0.5">
                  {list.length === 0 && <p className="rounded-xl border border-dashed border-[#2c2c2c] px-3 py-5 text-center text-xs text-[#5c5c58]">{over === s.id ? "Solte aqui" : "Nada por aqui"}</p>}
                  {list.map((a) => (
                    <Card
                      key={a.id}
                      art={a}
                      store={store}
                      dragging={dragId === a.id}
                      onDragStart={() => {
                        dragRef.current = a.id;
                        setDragId(a.id);
                      }}
                      onDragEnd={() => {
                        dragRef.current = null;
                        setDragId(null);
                        setOver(null);
                      }}
                      onPrev={si > 0 ? () => mover.request(a, STAGES[si - 1].id) : undefined}
                      onNext={si < STAGES.length - 1 ? () => mover.request(a, STAGES[si + 1].id) : undefined}
                    />
                  ))}
                  {hidden > 0 && (
                    <button onClick={() => setShowAllDone(true)} className="w-full rounded-full border border-[#2c2c2c] py-2 text-xs text-[#bdbdb8] hover:bg-[#1c1c1c]">
                      + {hidden} entregue(s) — ver todas
                    </button>
                  )}
                  {s.id === "entregue" && showAllDone && total > 6 && (
                    <button onClick={() => setShowAllDone(false)} className="w-full rounded-full border border-[#2c2c2c] py-2 text-xs text-[#bdbdb8] hover:bg-[#1c1c1c]">
                      Mostrar só as recentes
                    </button>
                  )}
                </div>
              )}
            </section>
          );
        })}
      </div>
      {mover.node}
      {toastNode}
    </div>
  );
}

function Card({ art: a, store, dragging, onDragStart, onDragEnd, onPrev, onNext }: { art: Art; store: SharkStore; dragging: boolean; onDragStart: () => void; onDragEnd: () => void; onPrev?: () => void; onNext?: () => void }) {
  const c = store.clients.find((x) => x.id === a.clientId);
  const p = a.projectId ? store.projects.find((x) => x.id === a.projectId) : undefined;
  const pend = pendingAdjustments(a).length;
  const lv = lastVersion(a);
  const tags = [a.etapa ? `Etapa ${a.etapa}` : "", a.pilot ?? "", a.extra ? "Extra" : ""].filter(Boolean);
  return (
    <article
      draggable
      data-art={artName(a)}
      onDragStart={(e) => {
        onDragStart();
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", String(a.id));
      }}
      onDragEnd={onDragEnd}
      className={cn("group rounded-2xl border border-[#262626] bg-[#151515] p-2.5 lg:cursor-grab lg:active:cursor-grabbing", dragging && "opacity-40", isLate(a) && "border-[#5a2a24]")}
    >
      {/* div (e não <button>) para o arrastar começar de qualquer ponto do card */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => store.setOpenArt(a.id)}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), store.setOpenArt(a.id))}
        className="flex w-full cursor-pointer gap-2.5 rounded-xl text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#ff4d17]"
        aria-label={`Abrir ${artName(a)}`}
      >
        <Thumb art={a} color={c?.color} className="pointer-events-none h-14 w-14 shrink-0" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-extrabold leading-tight">
            {artName(a)}
            {a.title && <span className="font-semibold text-[#8a8a85]"> · {a.title}</span>}
          </span>
          <span className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-[#8a8a85]">
            <i className="h-2 w-2 shrink-0 rounded-full" style={{ background: c?.color }} />
            <span className="truncate">
              {c?.name}
              {p ? ` · ${p.name}` : ""}
            </span>
          </span>
          <span className="mt-0.5 block truncate text-[11px] text-[#bdbdb8]">{a.owner ? `👤 ${a.owner}` : <span className="text-[#5c5c58]">sem responsável</span>}</span>
        </span>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1">
        {a.prio && a.prio !== "media" && <PrioTag prio={a.prio} />}
        <DueTag art={a} />
        {a.type && <span className="rounded-full bg-[#1c1c1c] px-2 py-0.5 text-[10px] text-[#bdbdb8]">{a.type}</span>}
        {lv && (
          <span className="inline-flex items-center gap-0.5 rounded-full bg-[#1c1c1c] px-2 py-0.5 text-[10px] text-[#bdbdb8]">
            <Layers className="h-3 w-3" /> {vLabel(lv.n)}
          </span>
        )}
        {pend > 0 && <span className="rounded-full bg-[#ff9f43] px-2 py-0.5 text-[10px] font-bold text-[#000000]">{pend} ajuste(s)</span>}
        {tags.map((t) => (
          <span key={t} className="rounded-full bg-[#1c1c1c] px-2 py-0.5 text-[10px] text-[#8a8a85]">
            {t}
          </span>
        ))}
      </div>
      {/* setas: no celular/tablet (e como alternativa ao arrastar) */}
      <div className="mt-2 flex items-center justify-between lg:hidden">
        <button aria-label="Voltar etapa" disabled={!onPrev} onClick={onPrev} className="grid h-8 w-8 place-items-center rounded-full border border-[#2c2c2c] disabled:opacity-30">
          <ArrowLeft className="h-4 w-4" />
        </button>
        <button aria-label="Avançar etapa" disabled={!onNext} onClick={onNext} className="grid h-8 w-8 place-items-center rounded-full border border-[#2c2c2c] disabled:opacity-30">
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </article>
  );
}
