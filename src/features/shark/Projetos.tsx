/** Projetos: agrupam as demandas criativas. Progresso = artes efetivamente entregues. */
import { useState, type FormEvent } from "react";
import { takeIntent } from "@/lib/intent";
import { ArrowLeft, Pencil, Plus, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge, Bar, Btn, C, Chips, DueTag, Field, InnerTabs, PeopleList, StageTag, Thumb, area, inp, panel, sel, useConfirm, usePeople, Info, Empty } from "./ui";
import { PROJECT_STATUS, fullDate, shortDate, todayIso, type ProjectStatus, type SharkProject, type SharkStore } from "./data";
import { artLabel, isDelivered, projectStats, stageDue } from "./logic";
import { ArtForm } from "./ArtForm";

const STATUS_TONE: Record<ProjectStatus, "verde" | "amarelo" | "azul" | "cinza"> = { ativo: "azul", pausado: "amarelo", concluido: "verde", cancelado: "cinza" };

export function Projetos({ store }: { store: SharkStore }) {
  const { projects, openProject, setOpenProject } = store;
  const [status, setStatus] = useState<ProjectStatus | "todos">("ativo");
  const [client, setClient] = useState(0);
  const [creating, setCreating] = useState(() => takeIntent("novo-projeto-shark"));
  const open = projects.find((p) => p.id === openProject);
  if (open) return <ProjectPage store={store} p={open} onBack={() => setOpenProject(null)} />;
  const list = projects.filter((p) => (status === "todos" || p.status === status) && (!client || p.clientId === client));
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Chips<ProjectStatus | "todos">
          label="Status do projeto"
          value={status}
          onChange={setStatus}
          options={[{ value: "todos", label: "Todos", count: projects.length }, ...PROJECT_STATUS.map((s) => ({ value: s.id, label: s.label, count: projects.filter((p) => p.status === s.id).length }))]}
        />
        <select aria-label="Filtrar projetos por cliente" value={client} onChange={(e) => setClient(Number(e.target.value))} className={cn(sel, "w-auto")}>
          <option value={0}>Todos os clientes</option>
          {store.clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <Btn kind="primary" className="ml-auto" onClick={() => setCreating((v) => !v)}>
          <Plus /> Novo projeto
        </Btn>
      </div>
      {creating && <ProjectForm store={store} onClose={() => setCreating(false)} onSaved={(id) => setOpenProject(id)} />}
      {list.length === 0 ? (
        <Empty>{projects.length ? "Nenhum projeto com esse filtro." : "Nenhum projeto ainda. Um projeto agrupa as artes de uma campanha, temporada ou entrega maior."}</Empty>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {list.map((p) => {
            const st = projectStats(p, store.arts);
            const c = store.clients.find((x) => x.id === p.clientId);
            return (
              <button key={p.id} onClick={() => setOpenProject(p.id)} className={cn(panel, "text-left hover:bg-[#151515]")}>
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-lg font-extrabold">{p.name}</p>
                    <p className="flex items-center gap-1.5 truncate text-xs text-[#8a8a85]">
                      <i className="h-2 w-2 rounded-full" style={{ background: c?.color }} /> {c?.name}
                      {p.owner ? ` · ${p.owner}` : ""}
                    </p>
                  </div>
                  <Badge tone={STATUS_TONE[p.status]}>{PROJECT_STATUS.find((s) => s.id === p.status)?.label}</Badge>
                </div>
                <div className="mt-3">
                  <Bar pct={st.pct * 100} color={st.complete ? C.verde : C.azul} />
                </div>
                <div className="mt-2 grid grid-cols-4 gap-1 text-center">
                  {[
                    ["Total", st.total],
                    ["Andamento", st.inProgress],
                    ["Pendentes", st.pending],
                    ["Entregues", st.delivered],
                  ].map(([k, v]) => (
                    <div key={k as string}>
                      <p className="text-lg font-extrabold tabular-nums">{v}</p>
                      <p className="text-[10px] uppercase tracking-[0.06em] text-[#8a8a85]">{k}</p>
                    </div>
                  ))}
                </div>
                <p className="mt-2 text-xs text-[#bdbdb8]">
                  {Math.round(st.pct * 100)}% concluído{st.nextDue ? ` · próxima entrega ${shortDate(st.nextDue)}` : ""}
                  {st.late ? ` · ${st.late} atrasada(s)` : ""}
                </p>
                {st.complete && p.status === "ativo" && <p className="mt-1 text-xs font-semibold text-[#4be38d]">Todas as artes entregues — pode concluir o projeto</p>}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function ProjectForm({ store, p, onClose, onSaved }: { store: SharkStore; p?: SharkProject; onClose: () => void; onSaved?: (id: number) => void }) {
  const people = usePeople(store);
  const [d, setD] = useState({
    name: p?.name ?? "",
    clientId: p?.clientId ?? store.clients[0]?.id ?? 0,
    description: p?.description ?? "",
    objective: p?.objective ?? "",
    identity: p?.identity ?? "",
    references: p?.references ?? "",
    start: p?.start ?? todayIso(),
    deadline: p?.deadline ?? "",
    owner: p?.owner ?? store.me,
    status: (p?.status ?? "ativo") as ProjectStatus,
  });
  const [err, setErr] = useState("");
  const set = (x: Partial<typeof d>) => setD((o) => ({ ...o, ...x }));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!d.name.trim()) return setErr("Dê um nome ao projeto.");
    if (!d.clientId) return setErr("Escolha o cliente.");
    const id = store.saveProject({ ...d, name: d.name.trim(), id: p?.id });
    onSaved?.(id);
    onClose();
  };
  return (
    <form onSubmit={submit} aria-label={p ? "Editar projeto" : "Novo projeto"} className={cn(panel, "space-y-3")}>
      <PeopleList id="proj-people" people={people} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Nome do projeto" className="sm:col-span-2">{(id) => <input id={id} value={d.name} onChange={(e) => set({ name: e.target.value })} className={inp} autoFocus />}</Field>
        <Field label="Cliente">
          {(id) => (
            <select id={id} value={d.clientId} onChange={(e) => set({ clientId: Number(e.target.value) })} className={sel}>
              {store.clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Status">
          {(id) => (
            <select id={id} value={d.status} onChange={(e) => set({ status: e.target.value as ProjectStatus })} className={sel}>
              {PROJECT_STATUS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Responsável">{(id) => <input id={id} value={d.owner} onChange={(e) => set({ owner: e.target.value })} list="proj-people" className={inp} />}</Field>
        <Field label="Início">{(id) => <input id={id} type="date" value={d.start} onChange={(e) => set({ start: e.target.value })} className={inp} />}</Field>
        <Field label="Prazo final">{(id) => <input id={id} type="date" value={d.deadline} onChange={(e) => set({ deadline: e.target.value })} className={inp} />}</Field>
        <div />
        <Field label="Descrição" className="sm:col-span-2">{(id) => <textarea id={id} value={d.description} onChange={(e) => set({ description: e.target.value })} className={area} />}</Field>
        <Field label="Objetivo" className="sm:col-span-2">{(id) => <textarea id={id} value={d.objective} onChange={(e) => set({ objective: e.target.value })} className={area} />}</Field>
        <Field label="Identidade visual" className="sm:col-span-2">{(id) => <textarea id={id} value={d.identity} onChange={(e) => set({ identity: e.target.value })} placeholder="Cores, fontes, estilo do projeto" className={area} />}</Field>
        <Field label="Referências" className="sm:col-span-2">{(id) => <textarea id={id} value={d.references} onChange={(e) => set({ references: e.target.value })} placeholder="Links, inspirações" className={area} />}</Field>
      </div>
      {err && <p className="text-sm text-[#ff6b5a]">{err}</p>}
      <div className="flex justify-end gap-2">
        <Btn onClick={onClose}>Cancelar</Btn>
        <Btn kind="primary" type="submit">
          {p ? "Salvar projeto" : "Criar projeto"}
        </Btn>
      </div>
    </form>
  );
}

type PT = "artes" | "cronograma" | "entregas" | "historico" | "sobre";

function ProjectPage({ store, p, onBack }: { store: SharkStore; p: SharkProject; onBack: () => void }) {
  const [tab, setTab] = useState<PT>("artes");
  const [view, setView] = useState<"todas" | "pendentes" | "concluidas">("todas");
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);
  const { confirm, node } = useConfirm();
  const st = projectStats(p, store.arts);
  const c = store.clients.find((x) => x.id === p.clientId);
  const arts = st.arts.filter((a) => (view === "todas" ? true : view === "concluidas" ? isDelivered(a) : !isDelivered(a)));
  const cron = st.arts
    .map((a) => ({ a, due: stageDue(a)?.date ?? a.doneAt ?? a.deliveryDue ?? a.deadline }))
    .filter((x) => x.due)
    .sort((x, y) => x.due!.localeCompare(y.due!));
  const delivered = st.arts.filter((a) => isDelivered(a)).sort((x, y) => (y.doneAt ?? "").localeCompare(x.doneAt ?? ""));

  return (
    <div className="space-y-5" data-testid="projeto-detalhe">
      <div className="flex flex-wrap items-center gap-2">
        <Btn onClick={onBack}>
          <ArrowLeft /> Projetos
        </Btn>
        <Btn kind={editing ? "solid" : "ghost"} className="ml-auto" onClick={() => setEditing((v) => !v)}>
          <Pencil /> {editing ? "Fechar edição" : "Editar projeto"}
        </Btn>
        <Btn kind="danger" onClick={() => confirm(`Excluir o projeto ${p.name}? As artes continuam existindo, só deixam de estar agrupadas.`, () => (store.removeProject(p.id), onBack()))}>
          <Trash2 /> Excluir
        </Btn>
      </div>
      <div className={panel}>
        <div className="flex flex-wrap items-start gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="text-3xl font-extrabold tracking-[-0.03em]">{p.name}</h2>
            <p className="mt-1 text-sm text-[#8a8a85]">
              {c?.name}
              {p.owner ? ` · ${p.owner}` : ""}
              {p.start ? ` · início ${fullDate(p.start)}` : ""}
              {p.deadline ? ` · prazo ${fullDate(p.deadline)}` : ""}
            </p>
          </div>
          <Badge tone={STATUS_TONE[p.status]}>{PROJECT_STATUS.find((s) => s.id === p.status)?.label}</Badge>
        </div>
        <div className="mt-4">
          <Bar pct={st.pct * 100} color={st.complete ? C.verde : C.azul} />
          <p className="mt-1.5 text-sm text-[#bdbdb8]">
            Progresso geral: <b>{Math.round(st.pct * 100)}%</b> ({st.delivered} de {st.total} artes entregues). Só artes com entrega registrada contam como concluídas.
          </p>
        </div>
        {st.complete && p.status === "ativo" && (
          <div className="mt-3 flex flex-wrap items-center gap-3 rounded-2xl border border-[#1f4a33] bg-[#0d1f15] p-3 text-sm text-[#4be38d]">
            Todas as artes deste projeto foram entregues.
            <Btn kind="ok" onClick={() => store.saveProject({ ...p, status: "concluido" })}>
              Marcar projeto como concluído
            </Btn>
          </div>
        )}
      </div>
      {editing && <ProjectForm store={store} p={p} onClose={() => setEditing(false)} />}
      <InnerTabs<PT>
        label="Seções do projeto"
        value={tab}
        onChange={setTab}
        tabs={[
          { id: "artes", label: "Artes", count: st.total },
          { id: "cronograma", label: "Cronograma", count: cron.length },
          { id: "entregas", label: "Entregas", count: delivered.length },
          { id: "historico", label: "Histórico" },
          { id: "sobre", label: "Sobre" },
        ]}
      />
      {tab === "artes" && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Chips
              label="Quais artes"
              value={view}
              onChange={setView}
              options={[
                { value: "todas", label: "Todas", count: st.total },
                { value: "pendentes", label: "Pendentes", count: st.total - st.delivered },
                { value: "concluidas", label: "Concluídas", count: st.delivered },
              ]}
            />
            <Btn kind="primary" className="ml-auto" onClick={() => setAdding((v) => !v)}>
              <Plus /> Nova arte no projeto
            </Btn>
          </div>
          {adding && <ArtForm store={store} defaultProject={p.id} onClose={() => setAdding(false)} />}
          {arts.length === 0 ? (
            <Empty>Nenhuma arte aqui.</Empty>
          ) : (
            <ul className="grid gap-2 md:grid-cols-2">
              {arts.map((a) => (
                <li key={a.id}>
                  <button onClick={() => store.setOpenArt(a.id)} className="flex w-full items-center gap-3 rounded-2xl border border-[#262626] bg-[#0f0f0f] p-2.5 text-left hover:bg-[#151515]">
                    <Thumb art={a} color={c?.color} className="h-12 w-12 shrink-0" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{artLabel(a)}</span>
                      <span className="block truncate text-xs text-[#8a8a85]">{a.owner ?? "sem responsável"}</span>
                    </span>
                    <StageTag stage={a.status} />
                    <DueTag art={a} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {tab === "cronograma" && (
        <div className={panel}>
          {cron.length === 0 ? (
            <p className="text-sm text-[#8a8a85]">Nenhuma arte com prazo ainda.</p>
          ) : (
            <ol className="space-y-2">
              {cron.map(({ a, due }) => (
                <li key={a.id} className="flex items-center gap-3 text-sm">
                  <span className="w-16 shrink-0 font-semibold tabular-nums text-[#bdbdb8]">{shortDate(due!)}</span>
                  <button onClick={() => store.setOpenArt(a.id)} className="min-w-0 flex-1 truncate text-left hover:underline">
                    {artLabel(a)}
                  </button>
                  <StageTag stage={a.status} />
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
      {tab === "entregas" && (
        <div className={panel}>
          {delivered.length === 0 ? (
            <p className="text-sm text-[#8a8a85]">Nenhuma entrega registrada.</p>
          ) : (
            <ul className="space-y-2">
              {delivered.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="w-16 font-semibold tabular-nums text-[#bdbdb8]">{a.doneAt && shortDate(a.doneAt)}</span>
                  <button onClick={() => store.setOpenArt(a.id)} className="min-w-0 flex-1 truncate text-left hover:underline">
                    {artLabel(a)}
                  </button>
                  <span className="text-xs text-[#8a8a85]">{a.delivery ? [a.delivery.formats, a.delivery.by].filter(Boolean).join(" · ") : "registro antigo"}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {tab === "historico" && (
        <div className={panel}>
          <ol className="space-y-2">
            {[...p.history].reverse().map((h, i) => (
              <li key={i} className="text-sm">
                {h.text}{" "}
                <span className="text-xs text-[#8a8a85]">
                  · {new Date(h.at).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })}
                  {h.by ? ` · ${h.by}` : ""}
                </span>
              </li>
            ))}
          </ol>
        </div>
      )}
      {tab === "sobre" && (
        <dl className={cn(panel, "grid gap-4 sm:grid-cols-2")}>
          <Info k="Descrição" v={p.description} />
          <Info k="Objetivo" v={p.objective} />
          <Info k="Identidade visual" v={p.identity} />
          <Info k="Referências" v={p.references} />
          <Info k="Criado em" v={fullDate(p.createdAt)} />
        </dl>
      )}
      {node}
    </div>
  );
}
