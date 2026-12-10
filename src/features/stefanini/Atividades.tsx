/**
 * Atividades da Stefanini: o que precisa ser feito, com prazo, prioridade e status.
 * O mesmo componente aparece em dois lugares, sempre com os mesmos dados:
 * - aba "Atividades" (todas, com filtro por cliente);
 * - página de cada cliente (só as dele).
 * Concluir uma atividade de cliente registra no Histórico dele; reabrir tira o registro.
 */
import { useMemo, useState, type FormEvent } from "react";
import { AlertTriangle, CalendarClock, Check, ListChecks, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { field, smallLabel, whiteCard } from "@/features/cofrinho/ui";
import {
  ACTIVITY_PRIORITY,
  ACTIVITY_STATUS,
  activityDays,
  activityOrder,
  fmtDate,
  isActivityLate,
  toIso,
  type Activity,
  type ActivityPriority,
  type ActivityStatus,
  type StefaniniStore,
} from "./data";
import { SectionTitle } from "./ClienteDetalhe";

type Group = "atrasadas" | "hoje" | "semana" | "depois" | "sem_prazo" | "feitas";
const GROUPS: Record<Group, string> = {
  atrasadas: "Atrasadas",
  hoje: "Hoje",
  semana: "Próximos 7 dias",
  depois: "Mais para frente",
  sem_prazo: "Sem prazo",
  feitas: "Feitas",
};
export function activityGroup(a: Activity): Group {
  if (a.status === "feita") return "feitas";
  const d = activityDays(a);
  if (d === null) return "sem_prazo";
  if (d < 0) return "atrasadas";
  if (d === 0) return "hoje";
  if (d <= 7) return "semana";
  return "depois";
}

/** texto curto do prazo: "hoje", "amanhã", "3 dias atrasada", "12 dez 2026" */
export function dueText(a: Activity) {
  const d = activityDays(a);
  if (d === null) return "sem prazo";
  if (a.status === "feita") return fmtDate(a.due);
  if (d === 0) return "hoje";
  if (d === 1) return "amanhã";
  if (d < 0) return `${-d} dia${d === -1 ? "" : "s"} atrasada`;
  if (d <= 7) return `em ${d} dias`;
  return fmtDate(a.due);
}

type StatusFilter = "abertas" | ActivityStatus | "todas";

export function Atividades({ store, clientId, projectId }: { store: StefaniniStore; clientId?: number; projectId?: number }) {
  const { activities, clients, activityClient, setActivityClient, goClient, goActivities } = store;
  const fixed = clientId !== undefined; // dentro da página do cliente
  const filterClient = fixed ? clientId : activityClient;
  const [status, setStatus] = useState<StatusFilter>("abertas");
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<number | "new" | null>(null);
  const [showDone, setShowDone] = useState(false);

  const scoped = useMemo(
    () => activities.filter((a) => (filterClient == null || a.clientId === filterClient) && (projectId == null || a.projectId === projectId)),
    [activities, filterClient, projectId]
  );
  const query = q.trim().toLowerCase();
  const clientName = (id?: number) => clients.find((c) => c.id === id)?.name ?? "";
  const shown = scoped
    .filter((a) => (status === "todas" ? true : status === "abertas" ? a.status !== "feita" : a.status === status))
    .filter((a) => !query || [a.title, a.notes, clientName(a.clientId)].some((x) => x.toLowerCase().includes(query)))
    .sort(activityOrder);

  const open = scoped.filter((a) => a.status !== "feita");
  const late = open.filter(isActivityLate).length;
  const today = open.filter((a) => activityDays(a) === 0).length;
  const week = open.filter((a) => (activityDays(a) ?? 99) >= 0 && (activityDays(a) ?? 99) <= 7).length;
  const doneMonth = scoped.filter((a) => a.status === "feita" && (a.doneAt ?? "").slice(0, 7) === toIso(new Date()).slice(0, 7)).length;

  const groups = (Object.keys(GROUPS) as Group[])
    .map((g) => ({ g, items: shown.filter((a) => activityGroup(a) === g) }))
    .filter((x) => x.items.length);

  const summary = [
    { label: "Atrasadas", value: late, warn: late > 0, onClick: () => setStatus("abertas") },
    { label: "Para hoje", value: today, onClick: () => setStatus("abertas") },
    { label: "Próximos 7 dias", value: week, onClick: () => setStatus("abertas") },
    { label: "Feitas no mês", value: doneMonth, onClick: () => setStatus("feita") },
  ];

  return (
    <section className={whiteCard} aria-labelledby={fixed ? "atividades-cliente-titulo" : "atividades-titulo"} data-testid={fixed ? "atividades-cliente" : "atividades"}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <SectionTitle
          id={fixed ? "atividades-cliente-titulo" : "atividades-titulo"}
          icon={<ListChecks />}
          title="Atividades"
          subtitle={open.length ? `${open.length} em aberto${late ? ` · ${late} atrasada${late > 1 ? "s" : ""}` : ""}` : "Nada pendente"}
        />
        <div className="flex gap-2">
          {fixed && (
            <Button variant="light" className="h-9 px-4" onClick={() => goActivities(clientId)}>
              Ver na aba Atividades
            </Button>
          )}
          <Button variant="lime" className="h-9 px-4" onClick={() => setEditing("new")} aria-label="Nova atividade">
            <Plus /> Nova atividade
          </Button>
        </div>
      </div>

      {/* resumo */}
      <div className={cn("mt-4 grid gap-2", fixed ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-2 lg:grid-cols-4")}>
        {summary.map((s) => (
          <button
            key={s.label}
            onClick={s.onClick}
            className={cn("rounded-2xl px-4 py-3 text-left transition-colors", s.warn ? "bg-red-50 text-red-700 hover:bg-red-100" : "bg-[#f6f6f3] hover:bg-neutral-200/70")}
          >
            <p className={cn("text-xs", s.warn ? "text-red-600" : "text-neutral-500")}>{s.label}</p>
            <p className="text-2xl font-light tabular-nums">{s.value}</p>
          </button>
        ))}
      </div>

      {/* filtros */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrar por status">
          {(["abertas", "a_fazer", "fazendo", "aguardando", "feita", "todas"] as StatusFilter[]).map((s) => (
            <button
              key={s}
              onClick={() => setStatus(s)}
              aria-pressed={status === s}
              className={cn("rounded-full px-3 py-2 text-xs md:py-1", status === s ? "bg-ink text-white" : "bg-[#f2f2ee] text-neutral-600 hover:text-ink")}
            >
              {s === "abertas" ? "Em aberto" : s === "todas" ? "Todas" : ACTIVITY_STATUS[s].label}
            </button>
          ))}
        </div>
        {!fixed && (
          <select
            aria-label="Filtrar por cliente"
            value={activityClient ?? ""}
            onChange={(e) => setActivityClient(e.target.value ? Number(e.target.value) : null)}
            className={cn(field, "h-9 w-auto min-w-[160px] rounded-full")}
          >
            <option value="">Todos os clientes</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        )}
        <div className="relative ml-auto w-full sm:w-56">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar atividade" aria-label="Buscar atividade" className={cn(field, "h-9 pl-9")} />
        </div>
      </div>

      {editing === "new" && (
        <ActivityForm store={store} fixedClient={fixed ? clientId : (activityClient ?? undefined)} fixedProject={projectId} onClose={() => setEditing(null)} />
      )}

      {/* lista agrupada */}
      <div className="mt-5 space-y-5">
        {groups.length === 0 && editing !== "new" && (
          <p className="rounded-2xl border-2 border-dashed border-neutral-200 py-8 text-center text-sm text-neutral-500">
            {scoped.length === 0 ? "Nenhuma atividade ainda. Clique em “Nova atividade”." : "Nada com esse filtro."}
          </p>
        )}
        {groups.map(({ g, items }) => {
          const collapsed = g === "feitas" && status === "todas" && !showDone;
          return (
            <div key={g} data-group={g}>
              <button
                type="button"
                onClick={() => g === "feitas" && setShowDone((v) => !v)}
                className={cn("mb-2 flex items-center gap-2 px-1 text-xs font-medium uppercase tracking-wide", g === "atrasadas" ? "text-red-600" : "text-neutral-500", g !== "feitas" && "cursor-default")}
              >
                {g === "atrasadas" && <AlertTriangle className="h-3.5 w-3.5" />}
                {GROUPS[g]} <span className="rounded-full bg-[#f2f2ee] px-2 py-px text-[11px] text-neutral-600">{items.length}</span>
              </button>
              {!collapsed && (
                <ul className="space-y-2">
                  {items.map((a) =>
                    editing === a.id ? (
                      <li key={a.id}>
                        <ActivityForm store={store} activity={a} fixedClient={fixed ? clientId : undefined} onClose={() => setEditing(null)} />
                      </li>
                    ) : (
                      <ActivityRow key={a.id} store={store} a={a} showClient={!fixed} onEdit={() => setEditing(a.id)} onClient={() => a.clientId && goClient(a.clientId)} />
                    )
                  )}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function ActivityRow({ store, a, showClient, onEdit, onClient }: { store: StefaniniStore; a: Activity; showClient: boolean; onEdit: () => void; onClient: () => void }) {
  const { clients, contacts, opps, setActivityStatus, removeActivity } = store;
  const client = clients.find((c) => c.id === a.clientId);
  const who = contacts.find((c) => c.id === a.contactId);
  const opp = opps.find((o) => o.id === a.oppId);
  const project = store.projects.find((p) => p.id === a.projectId);
  const done = a.status === "feita";
  const late = isActivityLate(a);
  return (
    <li className={cn("group flex items-start gap-3 rounded-2xl bg-[#f6f6f3] p-3", done && "opacity-70")} data-activity={a.title}>
      <button
        onClick={() => setActivityStatus(a.id, done ? "a_fazer" : "feita")}
        aria-label={done ? `Reabrir ${a.title}` : `Concluir ${a.title}`}
        aria-pressed={done}
        className={cn("mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 transition-colors", done ? "border-ink bg-ink text-acid" : "border-neutral-300 bg-white hover:border-ink")}
      >
        {done && <Check className="h-3.5 w-3.5" />}
      </button>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className={cn("h-2 w-2 shrink-0 rounded-full", ACTIVITY_PRIORITY[a.priority].dot)} title={`Prioridade ${ACTIVITY_PRIORITY[a.priority].label}`} />
          <p className={cn("font-medium leading-snug", done && "line-through")}>{a.title}</p>
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-neutral-500">
          <span className={cn("flex items-center gap-1", late && "font-medium text-red-600")}>
            <CalendarClock className="h-3.5 w-3.5" /> {dueText(a)}
          </span>
          {showClient && client && (
            <button onClick={onClient} className="rounded-full bg-white px-2 py-0.5 text-[#2147c9] hover:underline" aria-label={`Abrir cliente ${client.name}`}>
              {client.name}
            </button>
          )}
          {project && <span className="rounded-full bg-acid-soft px-2 py-0.5 text-ink">{project.name}</span>}
          {who && <span>com {who.name}</span>}
          {opp && <span className="truncate">· {opp.title}</span>}
          {done && a.doneAt && <span>· feita em {fmtDate(a.doneAt)}</span>}
        </div>
        {a.notes && <p className="mt-1 whitespace-pre-wrap text-sm text-neutral-600">{a.notes}</p>}
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <select
          aria-label={`Status de ${a.title}`}
          value={a.status}
          onChange={(e) => setActivityStatus(a.id, e.target.value as ActivityStatus)}
          className={cn("h-7 rounded-full border-0 px-2 text-xs outline-none focus-visible:ring-2 focus-visible:ring-acid", ACTIVITY_STATUS[a.status].cls)}
        >
          {(Object.keys(ACTIVITY_STATUS) as ActivityStatus[]).map((s) => (
            <option key={s} value={s}>
              {ACTIVITY_STATUS[s].label}
            </option>
          ))}
        </select>
        <button onClick={onEdit} aria-label={`Editar ${a.title}`} className="grid h-7 w-7 place-items-center rounded-full text-neutral-400 hover:bg-white hover:text-ink">
          <Pencil className="h-3.5 w-3.5" />
        </button>
        <button
          onClick={() => window.confirm(`Excluir a atividade "${a.title}"?`) && removeActivity(a.id)}
          aria-label={`Excluir ${a.title}`}
          className="grid h-7 w-7 place-items-center rounded-full text-neutral-400 hover:bg-white hover:text-red-600"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </li>
  );
}

function ActivityForm({ store, activity, fixedClient, fixedProject, onClose }: { store: StefaniniStore; activity?: Activity; fixedClient?: number; fixedProject?: number; onClose: () => void }) {
  const { clients, contacts, opps, saveActivity } = store;
  const [d, setD] = useState({
    title: activity?.title ?? "",
    notes: activity?.notes ?? "",
    due: activity?.due ?? "",
    priority: activity?.priority ?? ("media" as ActivityPriority),
    status: activity?.status ?? ("a_fazer" as ActivityStatus),
    clientId: activity?.clientId ?? fixedClient,
    contactId: activity?.contactId,
    oppId: activity?.oppId,
    projectId: activity?.projectId ?? fixedProject,
  });
  const [err, setErr] = useState("");
  const people = contacts.filter((c) => c.clientId === d.clientId);
  const theirOpps = opps.filter((o) => o.clientId === d.clientId);
  const theirProjects = store.projects.filter((p) => p.clientId === d.clientId);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (d.title.trim().length < 2) return setErr("Escreva o que precisa ser feito.");
    saveActivity({
      ...(activity ?? { id: Date.now(), createdAt: toIso(new Date()) }),
      title: d.title.trim(),
      notes: d.notes.trim(),
      due: d.due,
      priority: d.priority,
      status: d.status,
      clientId: d.clientId,
      contactId: people.some((p) => p.id === d.contactId) ? d.contactId : undefined,
      oppId: theirOpps.some((o) => o.id === d.oppId) ? d.oppId : undefined,
      projectId: theirProjects.some((p) => p.id === d.projectId) ? d.projectId : undefined,
    } as Activity);
    onClose();
  };

  return (
    <form onSubmit={submit} noValidate className="mt-4 space-y-3 rounded-2xl border-2 border-dashed border-neutral-300 p-4" aria-label={activity ? "Editar atividade" : "Nova atividade"}>
      <div className="flex items-center justify-between">
        <p className="font-medium">{activity ? "Editar atividade" : "Nova atividade"}</p>
        <button type="button" onClick={onClose} aria-label="Cancelar" className="text-neutral-400 hover:text-ink">
          <X className="h-4 w-4" />
        </button>
      </div>
      <div>
        <label htmlFor="atv-titulo" className={smallLabel}>
          O que fazer
        </label>
        <input id="atv-titulo" autoFocus value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} placeholder="Ex.: Enviar proposta revisada" className={field} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label htmlFor="atv-cliente" className={smallLabel}>
            Cliente
          </label>
          <select
            id="atv-cliente"
            value={d.clientId ?? ""}
            onChange={(e) => setD({ ...d, clientId: e.target.value ? Number(e.target.value) : undefined, contactId: undefined, oppId: undefined, projectId: undefined })}
            className={field}
          >
            <option value="">Sem cliente</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="atv-prazo" className={smallLabel}>
            Prazo
          </label>
          <input id="atv-prazo" type="date" value={d.due} onChange={(e) => setD({ ...d, due: e.target.value })} className={field} />
        </div>
        <div>
          <label htmlFor="atv-prioridade" className={smallLabel}>
            Prioridade
          </label>
          <select id="atv-prioridade" value={d.priority} onChange={(e) => setD({ ...d, priority: e.target.value as ActivityPriority })} className={field}>
            {(Object.keys(ACTIVITY_PRIORITY) as ActivityPriority[]).map((p) => (
              <option key={p} value={p}>
                {ACTIVITY_PRIORITY[p].label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="atv-status" className={smallLabel}>
            Status
          </label>
          <select id="atv-status" value={d.status} onChange={(e) => setD({ ...d, status: e.target.value as ActivityStatus })} className={field}>
            {(Object.keys(ACTIVITY_STATUS) as ActivityStatus[]).map((s) => (
              <option key={s} value={s}>
                {ACTIVITY_STATUS[s].label}
              </option>
            ))}
          </select>
        </div>
      </div>
      {d.clientId !== undefined && (people.length > 0 || theirOpps.length > 0 || theirProjects.length > 0) && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {theirProjects.length > 0 && (
            <div>
              <label htmlFor="atv-projeto" className={smallLabel}>
                Projeto
              </label>
              <select id="atv-projeto" value={d.projectId ?? ""} onChange={(e) => setD({ ...d, projectId: e.target.value ? Number(e.target.value) : undefined })} className={field}>
                <option value="">Sem projeto</option>
                {theirProjects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          {people.length > 0 && (
            <div>
              <label htmlFor="atv-contato" className={smallLabel}>
                Com quem
              </label>
              <select id="atv-contato" value={d.contactId ?? ""} onChange={(e) => setD({ ...d, contactId: e.target.value ? Number(e.target.value) : undefined })} className={field}>
                <option value="">Ninguém específico</option>
                {people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          {theirOpps.length > 0 && (
            <div>
              <label htmlFor="atv-opp" className={smallLabel}>
                Oportunidade
              </label>
              <select id="atv-opp" value={d.oppId ?? ""} onChange={(e) => setD({ ...d, oppId: e.target.value ? Number(e.target.value) : undefined })} className={field}>
                <option value="">Nenhuma</option>
                {theirOpps.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.title}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      )}
      <div>
        <label htmlFor="atv-notas" className={smallLabel}>
          Observações
        </label>
        <textarea id="atv-notas" rows={2} value={d.notes} onChange={(e) => setD({ ...d, notes: e.target.value })} className={cn(field, "h-auto rounded-2xl py-2.5")} />
      </div>
      {err && <p className="text-sm text-red-600">{err}</p>}
      {d.status === "feita" && d.clientId !== undefined && activity?.status !== "feita" && (
        <p className="text-xs text-neutral-500">Ao salvar como feita, ela também entra no Histórico do cliente.</p>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="light" className="h-9 px-4" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit" variant="lime" className="h-9 px-4">
          {activity ? "Salvar" : "Adicionar"}
        </Button>
      </div>
    </form>
  );
}
