/**
 * Mudança de etapa com as regras do fluxo:
 *  - "Aprovado" pede quem aprovou e qual versão;
 *  - "Ajustes solicitados" pede a lista de ajustes (cada um vira pendência da arte);
 *  - "Entregue" só com registro de entrega (data, versão final, arquivos, formatos, link);
 *  - pular etapas ou desfazer uma entrega pede confirmação.
 */
import { useState, type FormEvent } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Btn, Field, FileBox, Sheet, area, inp, sel, useConfirm, usePeople, PeopleList } from "./ui";
import { PRIOS, isNaturalMove, stageLabel, todayIso, type Art, type Delivery, type Prio, type SharkFile, type SharkStore, type Stage } from "./data";
import { artLabel, lastVersion, vLabel } from "./logic";

type Dialog = { kind: "aprovar" | "ajustes" | "entregar"; art: Art; to: Stage } | null;

export function useMover(store: SharkStore, onDone?: (msg: string) => void) {
  const [dialog, setDialog] = useState<Dialog>(null);
  const { confirm, node: confirmNode } = useConfirm();

  const request = (art: Art, to: Stage) => {
    const from = art.status;
    if (from === to) return;
    const open = () => {
      if (to === "aprovado") return setDialog({ kind: "aprovar", art, to });
      if (to === "ajustes") return setDialog({ kind: "ajustes", art, to });
      if (to === "entregue") return setDialog({ kind: "entregar", art, to });
      store.moveArt(art.id, to);
      onDone?.(`${artLabel(art)} → ${stageLabel(to)}`);
    };
    if (from === "entregue") return confirm(`Desfazer a entrega de ${artLabel(art)} e voltar para "${stageLabel(to)}"? O registro da entrega fica guardado no histórico.`, open);
    if (!isNaturalMove(from, to) && to !== "aprovado" && to !== "ajustes" && to !== "entregue")
      return confirm(`Mover ${artLabel(art)} de "${stageLabel(from)}" para "${stageLabel(to)}" pula etapas do fluxo. Confirmar?`, open);
    open();
  };

  const close = () => setDialog(null);
  const node = (
    <>
      {confirmNode}
      {dialog?.kind === "aprovar" && <ApproveSheet store={store} art={dialog.art} onClose={close} onDone={onDone} />}
      {dialog?.kind === "ajustes" && <AdjustSheet store={store} art={dialog.art} onClose={close} onDone={onDone} />}
      {dialog?.kind === "entregar" && <DeliverSheet store={store} art={dialog.art} onClose={close} onDone={onDone} />}
    </>
  );
  return { request, node };
}

function VersionPick({ art, value, onChange, id }: { art: Art; value: number | ""; onChange: (n: number | "") => void; id: string }) {
  const vs = [...(art.versions ?? [])].sort((a, b) => b.n - a.n);
  return (
    <select id={id} value={value} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : "")} className={sel}>
      <option value="">{vs.length ? "Sem versão vinculada" : "Nenhuma versão registrada"}</option>
      {vs.map((v) => (
        <option key={v.id} value={v.n}>
          {vLabel(v.n)}
          {v.changes ? ` · ${v.changes.slice(0, 40)}` : ""}
        </option>
      ))}
    </select>
  );
}

export function ApproveSheet({ store, art, onClose, onDone }: { store: SharkStore; art: Art; onClose: () => void; onDone?: (m: string) => void }) {
  const [by, setBy] = useState("");
  const [at, setAt] = useState(todayIso());
  const [versionN, setVersionN] = useState<number | "">(lastVersion(art)?.n ?? "");
  const [notes, setNotes] = useState("");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    store.moveArt(art.id, "aprovado", { approval: { result: "aprovado", by: by.trim(), at, versionN: versionN || undefined, notes: notes.trim() } });
    onDone?.(`${artLabel(art)} aprovada`);
    onClose();
  };
  return (
    <Sheet title={`Aprovar ${artLabel(art)}`} onClose={onClose}>
      <form onSubmit={submit} aria-label="Registrar aprovação" className="space-y-4">
        <p className="text-sm text-[#8a8a85]">A aprovação fica vinculada à versão escolhida e libera a etapa de entrega. Aprovar não conta como entregue.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Quem aprovou">{(id) => <input id={id} value={by} onChange={(e) => setBy(e.target.value)} placeholder="Ex.: cliente, nome do contato" className={inp} />}</Field>
          <Field label="Quando">{(id) => <input id={id} type="date" value={at} max={todayIso()} onChange={(e) => setAt(e.target.value || todayIso())} className={inp} />}</Field>
          <Field label="Versão aprovada" className="sm:col-span-2">{(id) => <VersionPick id={id} art={art} value={versionN} onChange={setVersionN} />}</Field>
          <Field label="Observações" className="sm:col-span-2">{(id) => <textarea id={id} value={notes} onChange={(e) => setNotes(e.target.value)} className={area} />}</Field>
        </div>
        <div className="flex justify-end gap-2">
          <Btn onClick={onClose}>Cancelar</Btn>
          <Btn kind="ok" type="submit">
            Registrar aprovação
          </Btn>
        </div>
      </form>
    </Sheet>
  );
}

export function AdjustSheet({ store, art, onClose, onDone, keepStage }: { store: SharkStore; art: Art; onClose: () => void; onDone?: (m: string) => void; keepStage?: boolean }) {
  const people = usePeople(store);
  const [origin, setOrigin] = useState<"cliente" | "interno">(art.status === "revisao_interna" ? "interno" : "cliente");
  const [items, setItems] = useState<{ text: string; owner: string; prio: Prio; due: string }[]>([{ text: "", owner: art.owner ?? "", prio: "media", due: "" }]);
  const [err, setErr] = useState("");
  const set = (i: number, p: Partial<(typeof items)[number]>) => setItems((l) => l.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const list = items.filter((x) => x.text.trim()).map((x) => ({ text: x.text.trim(), owner: x.owner.trim(), prio: x.prio, due: x.due || undefined, origin }));
    if (!list.length) return setErr("Descreva pelo menos um ajuste.");
    if (keepStage) store.addAdjustments(art.id, list);
    else
      store.moveArt(art.id, "ajustes", {
        adjustments: list,
        approval: origin === "cliente" && art.status === "cliente" ? { result: "ajustes", by: "", versionN: lastVersion(art)?.n, notes: list.map((x) => x.text).join("; ") } : undefined,
      });
    onDone?.(`${list.length} ajuste(s) registrado(s)`);
    onClose();
  };
  return (
    <Sheet title={`Ajustes · ${artLabel(art)}`} onClose={onClose}>
      <form onSubmit={submit} aria-label="Solicitar ajustes" className="space-y-4">
        <div role="group" aria-label="Quem pediu" className="flex gap-2">
          {(["cliente", "interno"] as const).map((o) => (
            <Btn key={o} kind={origin === o ? "solid" : "ghost"} aria-pressed={origin === o} onClick={() => setOrigin(o)}>
              {o === "cliente" ? "Cliente pediu" : "Revisão interna"}
            </Btn>
          ))}
        </div>
        <PeopleList id="adj-people" people={people} />
        {items.map((x, i) => (
          <div key={i} className="space-y-2 rounded-2xl border border-[#262626] p-3">
            <div className="flex gap-2">
              <input value={x.text} onChange={(e) => set(i, { text: e.target.value })} placeholder="Ex.: alterar a cor do fundo" className={inp} aria-label={`Ajuste ${i + 1}`} autoFocus={i === items.length - 1} />
              {items.length > 1 && (
                <Btn onClick={() => setItems((l) => l.filter((_, j) => j !== i))} aria-label={`Remover ajuste ${i + 1}`} className="w-9 px-0">
                  <Trash2 />
                </Btn>
              )}
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              <input value={x.owner} onChange={(e) => set(i, { owner: e.target.value })} list="adj-people" placeholder="Responsável" className={inp} aria-label={`Responsável pelo ajuste ${i + 1}`} />
              <select value={x.prio} onChange={(e) => set(i, { prio: e.target.value as Prio })} className={sel} aria-label={`Prioridade do ajuste ${i + 1}`}>
                {PRIOS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
              <input type="date" value={x.due} onChange={(e) => set(i, { due: e.target.value })} className={inp} aria-label={`Prazo do ajuste ${i + 1}`} />
            </div>
          </div>
        ))}
        <Btn onClick={() => setItems((l) => [...l, { text: "", owner: art.owner ?? "", prio: "media", due: "" }])}>
          <Plus /> Mais um ajuste
        </Btn>
        {err && <p className="text-sm text-[#ff6b5a]">{err}</p>}
        <div className="flex justify-end gap-2">
          <Btn onClick={onClose}>Cancelar</Btn>
          <Btn kind="primary" type="submit">
            {keepStage ? "Registrar ajustes" : "Registrar e mover para Ajustes"}
          </Btn>
        </div>
      </form>
    </Sheet>
  );
}

export function DeliverSheet({ store, art, onClose, onDone }: { store: SharkStore; art: Art; onClose: () => void; onDone?: (m: string) => void }) {
  const approved = art.status === "aprovado" || !!art.approvedAt;
  const [d, setD] = useState<Delivery>({ at: todayIso(), by: store.me, versionN: (art.approvals ?? []).filter((x) => x.result === "aprovado").slice(-1)[0]?.versionN ?? lastVersion(art)?.n, files: [], formats: "", link: "", notes: "" });
  const [ok, setOk] = useState(approved);
  const [err, setErr] = useState("");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!ok) return setErr("Confirme que quer entregar uma arte que ainda não foi aprovada.");
    if (d.link && !/^https?:\/\//i.test(d.link.trim())) return setErr("O link precisa começar com http:// ou https://");
    store.moveArt(art.id, "entregue", { delivery: { ...d, link: d.link.trim(), formats: d.formats.trim(), notes: d.notes.trim(), by: d.by.trim() } });
    onDone?.(`${artLabel(art)} entregue`);
    onClose();
  };
  return (
    <Sheet title={`Registrar entrega · ${artLabel(art)}`} onClose={onClose}>
      <form onSubmit={submit} aria-label="Registrar entrega" className="space-y-4">
        <p className="text-sm text-[#8a8a85]">A arte só passa a contar como entregue com este registro.</p>
        {!approved && (
          <label className="flex items-start gap-2 rounded-2xl border border-[#5a4a1a] bg-[#1d1808] p-3 text-sm text-[#ffd84d]">
            <input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} className="mt-0.5 accent-[#ffd84d]" />
            Esta arte ainda não tem aprovação registrada. Entregar assim mesmo.
          </label>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Data da entrega">{(id) => <input id={id} type="date" value={d.at} max={todayIso()} onChange={(e) => setD({ ...d, at: e.target.value || todayIso() })} className={inp} />}</Field>
          <Field label="Responsável">{(id) => <input id={id} value={d.by} onChange={(e) => setD({ ...d, by: e.target.value })} className={inp} />}</Field>
          <Field label="Versão final">{(id) => <VersionPick id={id} art={art} value={d.versionN ?? ""} onChange={(n) => setD({ ...d, versionN: n || undefined })} />}</Field>
          <Field label="Formatos entregues">{(id) => <input id={id} value={d.formats} onChange={(e) => setD({ ...d, formats: e.target.value })} placeholder="PNG, PDF, MP4…" className={inp} />}</Field>
          <Field label="Link de compartilhamento" className="sm:col-span-2">{(id) => <input id={id} value={d.link} onChange={(e) => setD({ ...d, link: e.target.value })} placeholder="https://drive…" className={inp} />}</Field>
          <div className="sm:col-span-2">
            <FileBox files={d.files} onChange={(files: SharkFile[]) => setD({ ...d, files })} scope={`art-${art.id}-entrega`} kind="entrega" label="Arquivos entregues" />
          </div>
          <Field label="Observações" className="sm:col-span-2">{(id) => <textarea id={id} value={d.notes} onChange={(e) => setD({ ...d, notes: e.target.value })} className={area} />}</Field>
        </div>
        {err && <p className="text-sm text-[#ff6b5a]">{err}</p>}
        <div className="flex justify-end gap-2">
          <Btn onClick={onClose}>Cancelar</Btn>
          <Btn kind="ok" type="submit">
            Registrar entrega
          </Btn>
        </div>
      </form>
    </Sheet>
  );
}
