/** Cadastro e edição de uma arte (a demanda). O briefing completo fica na ficha da arte. */
import { useState, type FormEvent } from "react";
import { Plus, X } from "lucide-react";
import { Btn, Field, IconBtn, PeopleList, area, inp, panel, sel, usePeople } from "./ui";
import { PRIOS, STAGES, emptyBriefing, normStage, todayIso, type Art, type Prio, type SharkStore, type Stage } from "./data";
import { cn } from "@/lib/utils";

export function ArtForm({ store, art, defaultClient, defaultProject, onClose, onSaved }: { store: SharkStore; art?: Art; defaultClient?: number; defaultProject?: number; onClose: () => void; onSaved?: (id: number) => void }) {
  const { clients, projects, types, setTypes } = store;
  const people = usePeople(store);
  const startClient = art?.clientId ?? defaultClient ?? (defaultProject ? projects.find((p) => p.id === defaultProject)?.clientId : undefined) ?? clients[0]?.id ?? 0;
  const [clientId, setClientId] = useState(startClient);
  const c = clients.find((x) => x.id === clientId);
  const ctl = c?.control;
  const byStage = ctl?.kind === "pilotos" || ctl?.kind === "etapas_extras";
  const [f, setF] = useState({
    title: art?.title ?? "",
    projectId: art?.projectId ?? defaultProject ?? 0,
    type: art?.type ?? "",
    description: art?.description ?? "",
    objetivo: art?.briefing?.objetivo ?? "",
    owner: art?.owner ?? "",
    reviewer: art?.reviewer ?? "",
    prio: (art?.prio ?? "media") as Prio,
    status: (art?.status ?? "briefing") as Stage,
    createdAt: art?.createdAt ?? todayIso(),
    deadline: art?.deadline ?? "",
    deadlineApproval: art?.deadlineApproval ?? "",
    deliveryDue: art?.deliveryDue ?? "",
    etapa: art?.etapa ?? c?.currentStage ?? 1,
    pilot: art?.pilot ?? (ctl?.kind === "pilotos" ? ctl.pilots[0]?.name ?? "" : ""),
    extra: art?.extra ?? false,
  });
  const [newType, setNewType] = useState("");
  const [addingType, setAddingType] = useState(false);
  const set = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }));
  const clientProjects = projects.filter((p) => p.clientId === clientId && (p.status === "ativo" || p.status === "pausado" || p.id === f.projectId));

  const pickClient = (id: number) => {
    setClientId(id);
    const nc = clients.find((x) => x.id === id);
    set({ projectId: 0, etapa: nc?.currentStage ?? 1, pilot: nc?.control.kind === "pilotos" ? nc.control.pilots[0]?.name ?? "" : "", extra: false });
  };
  const saveType = () => {
    const t = newType.trim();
    if (!t) return;
    if (!types.includes(t)) setTypes([...types.filter((x) => x !== "Outros"), t, ...(types.includes("Outros") ? ["Outros"] : [])]);
    set({ type: t });
    setNewType("");
    setAddingType(false);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!c) return;
    const common = {
      clientId: c.id,
      title: f.title.trim(),
      projectId: f.projectId || undefined,
      type: f.type || undefined,
      description: f.description.trim() || undefined,
      owner: f.owner.trim() || undefined,
      reviewer: f.reviewer.trim() || undefined,
      prio: f.prio,
      deadline: f.deadline || undefined,
      deadlineApproval: f.deadlineApproval || undefined,
      deliveryDue: f.deliveryDue || undefined,
      etapa: byStage ? f.etapa : undefined,
      pilot: ctl?.kind === "pilotos" ? f.pilot || ctl.pilots[0]?.name : undefined,
      extra: ctl?.kind === "etapas_extras" ? f.extra : undefined,
    };
    if (art) {
      store.updateArt(art.id, { ...common, createdAt: f.createdAt || art.createdAt, briefing: { ...(art.briefing ?? emptyBriefing()), objetivo: f.objetivo.trim() } }, "Dados da arte editados");
      onSaved?.(art.id);
    } else {
      const created = store.addArt({ ...common, status: normStage(f.status), createdAt: f.createdAt || todayIso(), briefing: f.objetivo.trim() ? { ...emptyBriefing(), objetivo: f.objetivo.trim() } : undefined });
      onSaved?.(created.id);
    }
    onClose();
  };

  if (!c)
    return (
      <div className={panel}>
        <p className="text-sm text-[#8a8a85]">Cadastre um cliente primeiro (aba Clientes).</p>
      </div>
    );

  return (
    <form onSubmit={submit} noValidate aria-label={art ? "Editar arte" : "Nova arte"} className={cn(panel, "animate-in fade-in slide-in-from-top-2")}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-xl font-extrabold tracking-[-0.02em]">
          {art ? `Editar Arte ${art.no}` : "Nova arte"} {!art && <span className="text-[#5c5c58]">· Arte {store.nextNo(c.id)}</span>}
        </p>
        <IconBtn label="Fechar" onClick={onClose}>
          <X />
        </IconBtn>
      </div>
      <PeopleList id="art-people" people={people} />
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Cliente">
          {(id) => (
            <select id={id} value={clientId} onChange={(e) => pickClient(Number(e.target.value))} className={sel}>
              {clients.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Projeto">
          {(id) => (
            <select id={id} value={f.projectId} onChange={(e) => set({ projectId: Number(e.target.value) })} className={sel}>
              <option value={0}>Sem projeto</option>
              {clientProjects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Nome da arte (opcional)">{(id) => <input id={id} value={f.title} onChange={(e) => set({ title: e.target.value })} placeholder="Ex.: post do grid" className={inp} />}</Field>
        <Field label="Tipo de peça">
          {(id) =>
            addingType ? (
              <div className="flex gap-1.5">
                <input id={id} value={newType} onChange={(e) => setNewType(e.target.value)} placeholder="Novo tipo" className={inp} autoFocus onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), saveType())} />
                <Btn kind="primary" onClick={saveType} className="px-3">
                  OK
                </Btn>
              </div>
            ) : (
              <select id={id} value={f.type} onChange={(e) => (e.target.value === "__novo" ? setAddingType(true) : set({ type: e.target.value }))} className={sel}>
                <option value="">Não definido</option>
                {types.map((t) => (
                  <option key={t}>{t}</option>
                ))}
                <option value="__novo">+ Cadastrar novo tipo…</option>
              </select>
            )
          }
        </Field>
        <Field label="Responsável pela criação">{(id) => <input id={id} value={f.owner} onChange={(e) => set({ owner: e.target.value })} list="art-people" className={inp} />}</Field>
        <Field label="Responsável pela revisão">{(id) => <input id={id} value={f.reviewer} onChange={(e) => set({ reviewer: e.target.value })} list="art-people" className={inp} />}</Field>
        <Field label="Prioridade">
          {(id) => (
            <select id={id} value={f.prio} onChange={(e) => set({ prio: e.target.value as Prio })} className={sel}>
              {PRIOS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          )}
        </Field>
        {!art ? (
          <Field label="Começa em">
            {(id) => (
              <select id={id} value={f.status} onChange={(e) => set({ status: e.target.value as Stage })} className={sel}>
                {STAGES.filter((s) => s.id !== "entregue").map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            )}
          </Field>
        ) : (
          <Field label="Data de entrada">{(id) => <input id={id} type="date" value={f.createdAt} onChange={(e) => set({ createdAt: e.target.value })} className={inp} />}</Field>
        )}
        <Field label="Prazo de criação">{(id) => <input id={id} type="date" value={f.deadline} onChange={(e) => set({ deadline: e.target.value })} className={inp} />}</Field>
        <Field label="Prazo de aprovação">{(id) => <input id={id} type="date" value={f.deadlineApproval} onChange={(e) => set({ deadlineApproval: e.target.value })} className={inp} />}</Field>
        <Field label="Data de entrega combinada">{(id) => <input id={id} type="date" value={f.deliveryDue} onChange={(e) => set({ deliveryDue: e.target.value })} className={inp} />}</Field>
        {!art && <Field label="Data de entrada">{(id) => <input id={id} type="date" value={f.createdAt} onChange={(e) => set({ createdAt: e.target.value })} className={inp} />}</Field>}
        {byStage && (
          <Field label="Etapa do cliente">
            {(id) => (
              <select id={id} value={f.etapa} onChange={(e) => set({ etapa: Number(e.target.value) })} className={sel}>
                {Array.from({ length: (ctl as { stages: number }).stages }, (_, i) => (
                  <option key={i} value={i + 1}>
                    Etapa {i + 1}
                  </option>
                ))}
              </select>
            )}
          </Field>
        )}
        {ctl?.kind === "pilotos" && (
          <Field label="Piloto">
            {(id) => (
              <select id={id} value={f.pilot || ctl.pilots[0]?.name} onChange={(e) => set({ pilot: e.target.value })} className={sel}>
                {ctl.pilots.map((p) => (
                  <option key={p.name}>{p.name}</option>
                ))}
              </select>
            )}
          </Field>
        )}
        {ctl?.kind === "etapas_extras" && (
          <label className="flex h-10 items-center gap-2 self-end rounded-xl border border-[#2c2c2c] px-3 text-sm">
            <input type="checkbox" checked={f.extra} onChange={(e) => set({ extra: e.target.checked })} className="accent-[#ff4d17]" /> Arte extra
          </label>
        )}
        <Field label="Descrição" className="sm:col-span-2">{(id) => <textarea id={id} value={f.description} onChange={(e) => set({ description: e.target.value })} className={area} />}</Field>
        <Field label="Objetivo da peça (briefing)" className="sm:col-span-2">{(id) => <textarea id={id} value={f.objetivo} onChange={(e) => set({ objetivo: e.target.value })} placeholder="O resto do briefing fica na ficha da arte" className={area} />}</Field>
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <Btn onClick={onClose}>Cancelar</Btn>
        <Btn kind="primary" type="submit">
          <Plus /> {art ? "Salvar" : `Criar Arte ${store.nextNo(c.id)}`}
        </Btn>
      </div>
    </form>
  );
}
