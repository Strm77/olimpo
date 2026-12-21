/** Ficha da arte: centro do acompanhamento individual (visão geral, briefing, arquivos, revisões, histórico, atividades). */
import { useState, type Dispatch, type FormEvent, type SetStateAction } from "react";
import { Check, CheckCircle2, Circle, Pencil, Plus, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Task } from "@/features/tarefas/TaskBlocks";
import { Badge, Btn, C, Field, FileBox, Info, InnerTabs, PrioTag, Sheet, StageTag, Thumb, area, h2, inp, lbl, panel, sel, useConfirm, useToast } from "./ui";
import { STAGES, emptyBriefing, fullDate, prioInfo, shortDate, stageLabel, todayIso, type ApprovalResult, type Art, type Briefing, type SharkFile, type SharkStore, type VersionKind } from "./data";
import { approvedOn, artLabel, createdOn, deliveredOn, isLegacy, pendingAdjustments, stageDue, vLabel } from "./logic";
import { AdjustSheet, useMover } from "./Mover";
import { ArtForm } from "./ArtForm";
import { storeSharkFile } from "./files";

type T = "geral" | "briefing" | "arquivos" | "revisoes" | "historico" | "atividades";

export function ArtSheet({ store, id, tasks, setTasks, onClose }: { store: SharkStore; id: number; tasks: Task[]; setTasks: Dispatch<SetStateAction<Task[]>>; onClose: () => void }) {
  const art = store.arts.find((a) => a.id === id);
  const [tab, setTab] = useState<T>("geral");
  const [editing, setEditing] = useState(false);
  const { toast, node: toastNode } = useToast();
  const mover = useMover(store, toast);
  const { confirm, node: confirmNode } = useConfirm();
  if (!art) return null;
  const c = store.clients.find((x) => x.id === art.clientId);
  const project = store.projects.find((p) => p.id === art.projectId);
  const myTasks = tasks.filter((t) => t.sharkArtId === art.id);
  const tabs: { id: T; label: string; count?: number }[] = [
    { id: "geral", label: "Visão geral" },
    { id: "briefing", label: "Briefing" },
    { id: "arquivos", label: "Arquivos", count: (art.versions?.length ?? 0) + (art.delivery?.files.length ?? 0) },
    { id: "revisoes", label: "Revisões", count: pendingAdjustments(art).length },
    { id: "historico", label: "Histórico", count: art.history?.length },
    { id: "atividades", label: "Atividades", count: (art.comments?.length ?? 0) + myTasks.filter((t) => !t.done).length },
  ];

  return (
    <Sheet title={artLabel(art)} onClose={onClose} wide>
      <div className="space-y-5" data-testid="ficha-arte">
        <div className="flex flex-wrap items-center gap-2">
          <StageTag stage={art.status} />
          <PrioTag prio={art.prio} />
          <span className="text-sm text-[#8a8a85]">
            {c?.name}
            {project ? ` · ${project.name}` : ""}
          </span>
          {isLegacy(art) && <Badge tone="cinza">registro antigo</Badge>}
        </div>
        <InnerTabs tabs={tabs} value={tab} onChange={setTab} label="Seções da arte" />

        {tab === "geral" &&
          (editing ? (
            <ArtForm store={store} art={art} onClose={() => setEditing(false)} onSaved={() => toast("Arte salva")} />
          ) : (
            <Geral store={store} art={art} onEdit={() => setEditing(true)} onMove={(to) => mover.request(art, to)} onDelete={() => confirm(`Excluir ${artLabel(art)}? O histórico, as versões e as entregas desta arte também serão apagados.`, () => (store.removeArt(art.id), onClose()))} />
          ))}
        {tab === "briefing" && <BriefingTab store={store} art={art} onSaved={() => toast("Briefing salvo")} />}
        {tab === "arquivos" && <Arquivos store={store} art={art} toast={toast} />}
        {tab === "revisoes" && <Revisoes store={store} art={art} onMove={(to) => mover.request(art, to)} toast={toast} />}
        {tab === "historico" && <Historico art={art} />}
        {tab === "atividades" && <Atividades store={store} art={art} tasks={myTasks} setTasks={setTasks} />}
      </div>
      {mover.node}
      {confirmNode}
      {toastNode}
    </Sheet>
  );
}

function Milestone({ label, date, note }: { label: string; date?: string; note?: string }) {
  return (
    <div className={cn("rounded-2xl border p-3", date ? "border-[#1f4a33] bg-[#0d1f15]" : "border-[#262626] bg-[#0b0b0b]")}>
      <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-[#8a8a85]">
        {date ? <CheckCircle2 className="h-3.5 w-3.5 text-[#4be38d]" /> : <Circle className="h-3.5 w-3.5" />} {label}
      </p>
      <p className="mt-1 text-sm font-semibold">{date ? fullDate(date) : "Ainda não"}</p>
      {note && <p className="text-[11px] text-[#5c5c58]">{note}</p>}
    </div>
  );
}

function Geral({ store, art, onEdit, onMove, onDelete }: { store: SharkStore; art: Art; onEdit: () => void; onMove: (to: Art["status"]) => void; onDelete: () => void }) {
  const c = store.clients.find((x) => x.id === art.clientId);
  const due = stageDue(art);
  const legacy = isLegacy(art);
  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-[180px_1fr]">
        <Thumb art={art} color={c?.color} className="aspect-square w-full" />
        <dl className="grid grid-cols-2 gap-3 self-start">
          <Info k="Cliente" v={<button className="hover:underline" onClick={() => c && store.goClient(c.id)}>{c?.name}</button>} />
          <Info k="Projeto" v={store.projects.find((p) => p.id === art.projectId)?.name} />
          <Info k="Tipo de peça" v={art.type} />
          <Info k="Prioridade" v={prioInfo(art.prio).label} />
          <Info k="Criação" v={art.owner} />
          <Info k="Revisão" v={art.reviewer} />
          <Info k="Entrada" v={fullDate(art.createdAt)} />
          <Info k="Prazo atual" v={due ? `${fullDate(due.date)} · ${due.label}` : art.doneAt ? "Entregue" : "Sem prazo"} />
          <Info k="Prazo de criação" v={art.deadline && fullDate(art.deadline)} />
          <Info k="Prazo de aprovação" v={art.deadlineApproval && fullDate(art.deadlineApproval)} />
          <Info k="Entrega combinada" v={art.deliveryDue && fullDate(art.deliveryDue)} />
          {(art.etapa || art.pilot || art.extra) && <Info k="Controle do cliente" v={[art.etapa ? `Etapa ${art.etapa}` : "", art.pilot ?? "", art.extra ? "Extra" : ""].filter(Boolean).join(" · ")} />}
        </dl>
      </div>
      {art.description && <p className="whitespace-pre-line rounded-2xl bg-[#0b0b0b] p-3 text-sm text-[#d6d6d0]">{art.description}</p>}

      <div>
        <p className={lbl}>Marcos (contados separadamente)</p>
        <div className="grid gap-2 sm:grid-cols-3">
          <Milestone label="Arte criada" date={createdOn(art)} note={legacy && createdOn(art) ? "registro antigo: data da entrega" : art.producedAt ? undefined : "1ª versão ou saída da criação"} />
          <Milestone label="Arte aprovada" date={approvedOn(art)} note={legacy && approvedOn(art) ? "registro antigo: data da entrega" : undefined} />
          <Milestone label="Arte entregue" date={deliveredOn(art)} note={art.delivery ? `por ${art.delivery.by || "—"}` : deliveredOn(art) ? "registro antigo" : "só com registro de entrega"} />
        </div>
      </div>

      <div>
        <p className={lbl}>Mover para</p>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Mover para a etapa">
          {STAGES.map((s) => (
            <button
              key={s.id}
              disabled={s.id === art.status}
              onClick={() => onMove(s.id)}
              className={cn("flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold", s.id === art.status ? "border-[#ffffff] bg-[#ffffff] text-[#000000]" : "border-[#2c2c2c] text-[#d6d6d0] hover:bg-[#1c1c1c]")}
            >
              <i className="h-2 w-2 rounded-full" style={{ background: s.color }} />
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <Btn kind="solid" onClick={onEdit}>
          <Pencil /> Editar dados
        </Btn>
        <Btn kind="danger" onClick={onDelete} className="ml-auto">
          <Trash2 /> Excluir arte
        </Btn>
      </div>
    </div>
  );
}

function BriefingTab({ store, art, onSaved }: { store: SharkStore; art: Art; onSaved: () => void }) {
  const [b, setB] = useState<Briefing>(art.briefing ?? emptyBriefing());
  const set = (p: Partial<Briefing>) => setB((x) => ({ ...x, ...p }));
  const fields: [keyof Briefing, string, string?][] = [
    ["objetivo", "Objetivo da peça"],
    ["publico", "Público-alvo"],
    ["texto", "Texto obrigatório"],
    ["referencias", "Referências visuais", "links ou descrição"],
    ["dimensoes", "Dimensões", "1080×1350"],
    ["formato", "Formato de entrega", "PNG, PDF…"],
    ["cores", "Cores"],
    ["identidade", "Identidade visual"],
    ["obsCliente", "Observações do cliente"],
  ];
  const save = (next = b) => {
    store.updateArt(art.id, { briefing: next }, "Briefing atualizado");
    onSaved();
  };
  return (
    <form
      aria-label="Briefing"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
      className="space-y-4"
    >
      <div className="grid gap-3 sm:grid-cols-2">
        {fields.map(([k, label, ph]) => (
          <Field key={k} label={label} className={k === "objetivo" || k === "texto" || k === "obsCliente" || k === "referencias" ? "sm:col-span-2" : undefined}>
            {(id) =>
              k === "dimensoes" || k === "formato" || k === "cores" || k === "publico" ? (
                <input id={id} value={b[k] as string} onChange={(e) => set({ [k]: e.target.value })} placeholder={ph} className={inp} />
              ) : (
                <textarea id={id} value={b[k] as string} onChange={(e) => set({ [k]: e.target.value })} placeholder={ph} className={area} />
              )
            }
          </Field>
        ))}
      </div>
      <FileBox
        files={b.files}
        onChange={(files) => {
          const next = { ...b, files };
          setB(next);
          save(next);
        }}
        scope={`art-${art.id}-briefing`}
        kind="referencia"
        label="Arquivos de referência"
      />
      <div className="flex justify-end">
        <Btn kind="primary" type="submit">
          Salvar briefing
        </Btn>
      </div>
    </form>
  );
}

const KIND_LABEL: Record<VersionKind, string> = { versao: "Versão", revisao: "Arquivo de revisão", final: "Arquivo final" };

function Arquivos({ store, art, toast }: { store: SharkStore; art: Art; toast: (m: string) => void }) {
  const [adding, setAdding] = useState(false);
  const [v, setV] = useState({ kind: "versao" as VersionKind, changes: "", notes: "", by: store.me, url: "" });
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const versions = [...(art.versions ?? [])].sort((a, b) => b.n - a.n);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!file && !v.url.trim()) return setErr("Envie um arquivo ou informe um link.");
    if (v.url.trim() && !/^https?:\/\//i.test(v.url.trim())) return setErr("O link precisa começar com http:// ou https://");
    setBusy(true);
    try {
      let stored: SharkFile | undefined;
      if (file) stored = await storeSharkFile(`art-${art.id}-versoes`, file, v.kind);
      store.addVersion(art.id, { kind: v.kind, changes: v.changes.trim(), notes: v.notes.trim(), by: v.by.trim(), url: v.url.trim() || undefined, file: stored?.file, thumb: stored?.thumb });
      toast("Versão registrada");
      setAdding(false);
      setFile(null);
      setV({ kind: "versao", changes: "", notes: "", by: store.me, url: "" });
      setErr("");
    } catch (x) {
      setErr(x instanceof Error ? x.message : "Não foi possível guardar o arquivo.");
    }
    setBusy(false);
  };
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className={h2}>Versões</h3>
          <p className="text-sm text-[#8a8a85]">Cada versão é guardada à parte; nenhuma sobrescreve a anterior.</p>
        </div>
        <Btn kind="primary" onClick={() => setAdding((x) => !x)}>
          <Plus /> Nova versão
        </Btn>
      </div>
      {adding && (
        <form onSubmit={submit} aria-label="Nova versão" className={cn(panel, "space-y-3")}>
          <p className="text-sm font-semibold">{vLabel((art.versions ?? []).reduce((m, x) => Math.max(m, x.n), 0) + 1)}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Tipo">
              {(id) => (
                <select id={id} value={v.kind} onChange={(e) => setV({ ...v, kind: e.target.value as VersionKind })} className={sel}>
                  {(Object.keys(KIND_LABEL) as VersionKind[]).map((k) => (
                    <option key={k} value={k}>
                      {KIND_LABEL[k]}
                    </option>
                  ))}
                </select>
              )}
            </Field>
            <Field label="Responsável">{(id) => <input id={id} value={v.by} onChange={(e) => setV({ ...v, by: e.target.value })} className={inp} />}</Field>
            <Field label="Arquivo">{(id) => <input id={id} type="file" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className={cn(inp, "py-1.5 file:mr-3 file:rounded-full file:border-0 file:bg-[#262626] file:px-3 file:text-[#f4f4f0]")} />}</Field>
            <Field label="ou link externo">{(id) => <input id={id} value={v.url} onChange={(e) => setV({ ...v, url: e.target.value })} placeholder="https://…" className={inp} />}</Field>
            <Field label="O que mudou" className="sm:col-span-2">{(id) => <input id={id} value={v.changes} onChange={(e) => setV({ ...v, changes: e.target.value })} className={inp} />}</Field>
            <Field label="Observações" className="sm:col-span-2">{(id) => <textarea id={id} value={v.notes} onChange={(e) => setV({ ...v, notes: e.target.value })} className={area} />}</Field>
          </div>
          {err && <p className="text-sm text-[#ff6b5a]">{err}</p>}
          <div className="flex justify-end gap-2">
            <Btn onClick={() => setAdding(false)}>Cancelar</Btn>
            <Btn kind="primary" type="submit" disabled={busy}>
              {busy ? "Guardando…" : "Registrar versão"}
            </Btn>
          </div>
        </form>
      )}
      {versions.length === 0 ? (
        <p className="text-sm text-[#5c5c58]">Nenhuma versão registrada ainda.</p>
      ) : (
        <ul className="space-y-2">
          {versions.map((x) => (
            <li key={x.id} className="flex gap-3 rounded-2xl border border-[#262626] bg-[#0b0b0b] p-3">
              {x.thumb ? <img src={x.thumb} alt={`Prévia ${vLabel(x.n)}`} className="h-16 w-16 shrink-0 rounded-xl object-cover" /> : <span className="grid h-16 w-16 shrink-0 place-items-center rounded-xl bg-[#1c1c1c] text-sm font-extrabold">{vLabel(x.n)}</span>}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">
                  {vLabel(x.n)} · {KIND_LABEL[x.kind]} <span className="font-normal text-[#8a8a85]">· {shortDate(x.at)} · {x.by || "—"}</span>
                </p>
                {x.changes && <p className="text-sm text-[#d6d6d0]">{x.changes}</p>}
                {x.notes && <p className="text-xs text-[#8a8a85]">{x.notes}</p>}
                <div className="mt-1">
                  <FileBox files={[{ id: x.id, name: x.file?.name ?? x.url ?? vLabel(x.n), at: x.at, file: x.file, url: x.url }]} scope="" label="" readOnly />
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      {art.delivery && <FileBox files={art.delivery.files} scope="" label="Arquivos entregues" readOnly />}
      <FileBox files={art.briefing?.files ?? []} scope="" label="Referências do briefing" readOnly />
    </div>
  );
}

function Revisoes({ store, art, onMove, toast }: { store: SharkStore; art: Art; onMove: (to: Art["status"]) => void; toast: (m: string) => void }) {
  const [adjOpen, setAdjOpen] = useState(false);
  const [ap, setAp] = useState({ result: "aguardando" as ApprovalResult, by: "", versionN: "" as number | "", notes: "" });
  const adj = art.adjustments ?? [];
  const approvals = [...(art.approvals ?? [])].reverse();
  const registerApproval = (e: FormEvent) => {
    e.preventDefault();
    const payload = { result: ap.result, by: ap.by.trim(), versionN: ap.versionN || undefined, notes: ap.notes.trim() };
    if (ap.result === "aprovado") return onMove("aprovado");
    if (ap.result === "ajustes") return onMove("ajustes");
    if (ap.result === "reprovado") store.moveArt(art.id, "criacao", { approval: payload, note: "reprovada" });
    else store.addApproval(art.id, payload);
    toast("Registro de aprovação salvo");
    setAp({ result: "aguardando", by: "", versionN: "", notes: "" });
  };
  return (
    <div className="space-y-6">
      <section>
        <div className="flex items-center justify-between gap-2">
          <h3 className={h2}>Ajustes</h3>
          <Btn kind="primary" onClick={() => setAdjOpen(true)}>
            <Plus /> Registrar ajustes
          </Btn>
        </div>
        {adj.length === 0 ? (
          <p className="mt-2 text-sm text-[#5c5c58]">Nenhum ajuste solicitado.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {adj.map((x) => (
              <li key={x.id} className={cn("flex items-start gap-3 rounded-2xl border p-3", x.done ? "border-[#262626] opacity-60" : "border-[#3a2a14] bg-[#160f06]")}>
                <button onClick={() => store.toggleAdjustment(art.id, x.id)} aria-label={x.done ? `Reabrir ajuste ${x.text}` : `Concluir ajuste ${x.text}`} className={cn("mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border", x.done ? "border-[#4be38d] bg-[#4be38d] text-[#000000]" : "border-[#5c5c58]")}>
                  {x.done && <Check className="h-3.5 w-3.5" />}
                </button>
                <div className="min-w-0 flex-1">
                  <p className={cn("text-sm font-semibold", x.done && "line-through")}>{x.text}</p>
                  <p className="text-[11px] text-[#8a8a85]">
                    {x.origin === "cliente" ? "Cliente" : "Revisão interna"} · pedido {shortDate(x.at)}
                    {x.owner ? ` · ${x.owner}` : ""}
                    {x.due ? ` · prazo ${shortDate(x.due)}` : ""}
                    {x.versionN ? ` · sobre ${vLabel(x.versionN)}` : ""}
                    {x.done && x.doneAt ? ` · concluído ${shortDate(x.doneAt)}` : ""}
                  </p>
                </div>
                <PrioTag prio={x.prio} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h3 className={h2}>Aprovação</h3>
        <form onSubmit={registerApproval} aria-label="Registrar aprovação na ficha" className={cn(panel, "mt-3 space-y-3")}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Resultado">
              {(id) => (
                <select id={id} value={ap.result} onChange={(e) => setAp({ ...ap, result: e.target.value as ApprovalResult })} className={sel}>
                  <option value="aguardando">Aguardando aprovação</option>
                  <option value="aprovado">Aprovado</option>
                  <option value="reprovado">Reprovado (volta para criação)</option>
                  <option value="ajustes">Ajustes solicitados</option>
                </select>
              )}
            </Field>
            {(ap.result === "aguardando" || ap.result === "reprovado") && (
              <>
                <Field label="Quem">{(id) => <input id={id} value={ap.by} onChange={(e) => setAp({ ...ap, by: e.target.value })} className={inp} />}</Field>
                <Field label="Versão">
                  {(id) => (
                    <select id={id} value={ap.versionN} onChange={(e) => setAp({ ...ap, versionN: e.target.value ? Number(e.target.value) : "" })} className={sel}>
                      <option value="">—</option>
                      {(art.versions ?? []).map((v) => (
                        <option key={v.id} value={v.n}>
                          {vLabel(v.n)}
                        </option>
                      ))}
                    </select>
                  )}
                </Field>
                <Field label="Observações">{(id) => <input id={id} value={ap.notes} onChange={(e) => setAp({ ...ap, notes: e.target.value })} className={inp} />}</Field>
              </>
            )}
          </div>
          <div className="flex justify-end">
            <Btn kind="primary" type="submit">
              {ap.result === "aprovado" ? "Continuar para aprovar" : ap.result === "ajustes" ? "Continuar para os ajustes" : "Registrar"}
            </Btn>
          </div>
        </form>
        {approvals.length > 0 && (
          <ul className="mt-3 space-y-2">
            {approvals.map((x) => (
              <li key={x.id} className="flex items-center gap-2 rounded-2xl border border-[#262626] p-3 text-sm">
                <Badge tone={x.result === "aprovado" ? "verde" : x.result === "reprovado" ? "vermelho" : x.result === "ajustes" ? "amarelo" : "cinza"}>{x.result}</Badge>
                <span className="min-w-0 flex-1">
                  {fullDate(x.at)}
                  {x.by ? ` · ${x.by}` : ""}
                  {x.versionN ? ` · ${vLabel(x.versionN)}` : ""}
                  {x.notes ? <span className="text-[#8a8a85]"> · {x.notes}</span> : null}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h3 className={h2}>Versões anteriores</h3>
        <p className="mt-1 text-sm text-[#8a8a85]">{(art.versions ?? []).length ? (art.versions ?? []).map((v) => vLabel(v.n)).join(" · ") + " — veja na aba Arquivos" : "Nenhuma versão registrada."}</p>
      </section>
      {adjOpen && <AdjustSheet store={store} art={art} onClose={() => setAdjOpen(false)} onDone={toast} keepStage={art.status === "ajustes"} />}
    </div>
  );
}

function Historico({ art }: { art: Art }) {
  const h = [...(art.history ?? [])].reverse();
  return (
    <div className="space-y-4">
      {art.delivery && (
        <div className={cn(panel, "space-y-1")}>
          <p className="text-sm font-semibold text-[#4be38d]">Entrega registrada em {fullDate(art.delivery.at)}</p>
          <p className="text-sm text-[#d6d6d0]">
            {art.delivery.by || "—"}
            {art.delivery.versionN ? ` · versão final ${vLabel(art.delivery.versionN)}` : ""}
            {art.delivery.formats ? ` · ${art.delivery.formats}` : ""}
          </p>
          {art.delivery.link && (
            <a href={art.delivery.link} target="_blank" rel="noopener noreferrer" className="block truncate text-sm text-[#6aa8ff] hover:underline">
              {art.delivery.link}
            </a>
          )}
          {art.delivery.notes && <p className="text-xs text-[#8a8a85]">{art.delivery.notes}</p>}
        </div>
      )}
      {h.length === 0 ? (
        <p className="text-sm text-[#8a8a85]">
          Registro antigo: foi criado antes do histórico existir. {art.doneAt ? `Consta como entregue em ${fullDate(art.doneAt)}.` : `Entrada em ${fullDate(art.createdAt)}.`}
        </p>
      ) : (
        <ol className="relative space-y-3 border-l border-[#262626] pl-4">
          {h.map((x, i) => (
            <li key={i} className="relative">
              <i className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full" style={{ background: x.to ? STAGES.find((s) => s.id === x.to)?.color : C.cinza }} />
              <p className="text-sm text-[#f4f4f0]">{x.text}</p>
              <p className="text-[11px] text-[#8a8a85]">
                {new Date(x.at).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })}
                {x.by ? ` · ${x.by}` : ""}
              </p>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function Atividades({ store, art, tasks, setTasks }: { store: SharkStore; art: Art; tasks: Task[]; setTasks: Dispatch<SetStateAction<Task[]>> }) {
  const [text, setText] = useState("");
  const [task, setTask] = useState({ text: "", due: "" });
  const addTask = (e: FormEvent) => {
    e.preventDefault();
    if (!task.text.trim()) return;
    setTasks((all) => [...all, { id: all.reduce((m, t) => Math.max(m, t.id), 0) + 1, text: task.text.trim(), done: false, group: "shark", due: task.due || undefined, createdAt: new Date().toISOString(), sharkArtId: art.id, sharkProjectId: art.projectId, sharkClientId: art.clientId, owner: art.owner, progress: "pendente" }]);
    setTask({ text: "", due: "" });
  };
  return (
    <div className="space-y-6">
      <section>
        <h3 className={h2}>Comentários internos</h3>
        <form
          className="mt-3 flex gap-2"
          aria-label="Novo comentário"
          onSubmit={(e) => {
            e.preventDefault();
            if (!text.trim()) return;
            store.addComment(art.id, text.trim());
            setText("");
          }}
        >
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Escreva uma observação…" className={inp} aria-label="Comentário" />
          <Btn kind="primary" type="submit">
            Enviar
          </Btn>
        </form>
        <ul className="mt-3 space-y-2">
          {[...(art.comments ?? [])].reverse().map((c) => (
            <li key={c.id} className="rounded-2xl border border-[#262626] p-3">
              <p className="whitespace-pre-line text-sm">{c.text}</p>
              <p className="text-[11px] text-[#8a8a85]">
                {c.by} · {new Date(c.at).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
              </p>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h3 className={h2}>Tarefas relacionadas</h3>
        <form onSubmit={addTask} aria-label="Nova tarefa da arte" className="mt-3 grid gap-2 sm:grid-cols-[1fr_160px_auto]">
          <input value={task.text} onChange={(e) => setTask({ ...task, text: e.target.value })} placeholder="Ex.: exportar materiais" className={inp} aria-label="Tarefa" />
          <input type="date" value={task.due} onChange={(e) => setTask({ ...task, due: e.target.value })} className={inp} aria-label="Prazo da tarefa" />
          <Btn kind="primary" type="submit">
            <Plus /> Tarefa
          </Btn>
        </form>
        <ul className="mt-3 space-y-2">
          {tasks.length === 0 && <li className="text-sm text-[#5c5c58]">Nenhuma tarefa vinculada a esta arte.</li>}
          {tasks.map((t) => (
            <li key={t.id} className="flex items-center gap-3 rounded-2xl border border-[#262626] p-3">
              <button
                onClick={() => setTasks((all) => all.map((x) => (x.id === t.id ? { ...x, done: !x.done, doneAt: x.done ? undefined : new Date().toISOString() } : x)))}
                aria-label={t.done ? `Reabrir ${t.text}` : `Concluir ${t.text}`}
                className={cn("grid h-6 w-6 shrink-0 place-items-center rounded-full border", t.done ? "border-[#4be38d] bg-[#4be38d] text-[#000000]" : "border-[#5c5c58]")}
              >
                {t.done && <Check className="h-3.5 w-3.5" />}
              </button>
              <span className={cn("min-w-0 flex-1 text-sm", t.done && "text-[#8a8a85] line-through")}>{t.text}</span>
              {t.due && <span className="text-xs text-[#8a8a85]">{shortDate(t.due)}</span>}
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-[#5c5c58]">As tarefas também aparecem no menu Tarefas (área Shark) e na aba Tarefas do Shark.</p>
      </section>
      <p className="text-xs text-[#5c5c58]">Hoje: {fullDate(todayIso())} · etapa atual: {stageLabel(art.status)}</p>
    </div>
  );
}
