/** Peças visuais do Shark no padrão escuro do Olimpo (reaproveita o kit do Cofrinho). */
import { useId, useRef, useState, type ReactNode } from "react";
import { CalendarDays, ExternalLink, FileText, Link2, Loader2, Paperclip, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Btn, C, IconBtn, inp, lbl } from "@/features/cofrinho/kit";
import { daysUntil, prioInfo, shortDate, stageInfo, todayIso, uid, type Art, type Prio, type SharkFile, type SharkStore, type Stage } from "./data";
import { fmtSize, openFile, storeSharkFile } from "./files";
import { artThumb, stageDue } from "./logic";

export * from "@/features/cofrinho/kit";

export function StageTag({ stage, className }: { stage: Stage; className?: string }) {
  const s = stageInfo(stage);
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#222] bg-[#0b0b0b] px-2 py-0.5 text-[11px] font-semibold text-[#d6d6d0]", className)}>
      <i className="h-2 w-2 shrink-0 rounded-full" style={{ background: s.color }} aria-hidden />
      {s.short}
    </span>
  );
}

export function PrioTag({ prio, className }: { prio?: Prio; className?: string }) {
  const p = prioInfo(prio);
  return (
    <span className={cn("inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.08em] text-[#000000]", className)} style={{ background: p.color }}>
      {p.label}
    </span>
  );
}

export function DueTag({ art }: { art: Art }) {
  const due = stageDue(art);
  if (!due) return art.doneAt ? <span className="text-[11px] text-[#8a8a85]">Entregue {shortDate(art.doneAt)}</span> : null;
  const d = daysUntil(due.date);
  const text = d < 0 ? `Atrasada ${-d}d` : d === 0 ? "Hoje" : d === 1 ? "Amanhã" : shortDate(due.date);
  const tone = d < 0 ? { bg: "#ff4fa3", fg: "#000000" } : d <= 2 ? { bg: "#ffd84d", fg: "#000000" } : { bg: "#1c1c1c", fg: "#d6d6d0" };
  return (
    <span title={due.label} className="inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ background: tone.bg, color: tone.fg }}>
      <CalendarDays className="h-3 w-3" /> {text}
    </span>
  );
}

/** miniatura da peça (ou a cor do cliente quando ainda não há imagem) */
export function Thumb({ art, color, className }: { art: Art; color?: string; className?: string }) {
  const t = artThumb(art);
  return t ? (
    <img src={t} alt={`Prévia da Arte ${art.no}`} className={cn("rounded-xl border border-[#222] bg-[#0b0b0b] object-cover", className)} />
  ) : (
    <div className={cn("grid place-items-center rounded-xl border border-dashed border-[#222] text-[10px] font-bold uppercase tracking-[0.1em] text-[#5c5c58]", className)} style={{ background: `linear-gradient(135deg, ${color ?? "#1c1c1c"}33, #0b0b0b)` }} aria-hidden>
      sem prévia
    </div>
  );
}

export function Field({ label, children, className }: { label: string; children: (id: string) => ReactNode; className?: string }) {
  const id = useId();
  return (
    <div className={cn("min-w-0", className)}>
      <label htmlFor={id} className={lbl}>
        {label}
      </label>
      {children(id)}
    </div>
  );
}
export const area = cn(inp, "h-auto min-h-[76px] py-2 leading-relaxed");
export const sel = cn(inp, "pr-8");

/** nomes já usados no Shark (responsáveis), para sugerir ao digitar */
export function usePeople(store: SharkStore, extra: string[] = []) {
  const set = new Set<string>([store.me, ...extra]);
  for (const a of store.arts) {
    if (a.owner) set.add(a.owner);
    if (a.reviewer) set.add(a.reviewer);
  }
  for (const p of store.projects) if (p.owner) set.add(p.owner);
  return [...set].filter(Boolean).sort((a, b) => a.localeCompare(b));
}
export function PeopleList({ id, people }: { id: string; people: string[] }) {
  return (
    <datalist id={id}>
      {people.map((p) => (
        <option key={p} value={p} />
      ))}
    </datalist>
  );
}

/** lista de arquivos com envio, link externo, abrir e remover */
export function FileBox({ files, onChange, scope, kind, label = "Arquivos", accept, readOnly }: { files: SharkFile[]; onChange?: (f: SharkFile[]) => void; scope: string; kind?: string; label?: string; accept?: string; readOnly?: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [link, setLink] = useState("");
  const [addingLink, setAddingLink] = useState(false);
  const pick = async (list: FileList | null) => {
    if (!list?.length || !onChange) return;
    setBusy(true);
    setErr("");
    const got: SharkFile[] = [];
    for (const f of Array.from(list)) {
      try {
        got.push(await storeSharkFile(scope, f, kind));
      } catch (e) {
        setErr(e instanceof Error ? e.message : "Não foi possível guardar o arquivo.");
      }
    }
    onChange([...files, ...got]);
    setBusy(false);
  };
  const addLink = () => {
    const u = link.trim();
    if (!/^https?:\/\//i.test(u)) return setErr("O link precisa começar com http:// ou https://");
    onChange?.([...files, { id: uid(), name: u.replace(/^https?:\/\//i, "").slice(0, 60), url: u, at: todayIso(), kind }]);
    setLink("");
    setAddingLink(false);
    setErr("");
  };
  const open = (f: SharkFile) => {
    if (f.url) window.open(f.url, "_blank", "noopener");
    else if (f.file) openFile(f.file).catch((e) => setErr(e.message));
  };
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <p className={cn(lbl, "mb-0")}>{label}</p>
        {!readOnly && (
          <div className="ml-auto flex gap-2">
            <Btn onClick={() => ref.current?.click()} disabled={busy} className="h-8 px-3 text-xs">
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Paperclip className="h-3.5 w-3.5" />} Enviar
            </Btn>
            <Btn onClick={() => setAddingLink((v) => !v)} className="h-8 px-3 text-xs">
              <Link2 className="h-3.5 w-3.5" /> Link
            </Btn>
            <input ref={ref} type="file" multiple accept={accept} className="hidden" onChange={(e) => pick(e.target.files).finally(() => (e.target.value = ""))} aria-label={`Enviar ${label.toLowerCase()}`} />
          </div>
        )}
      </div>
      {addingLink && (
        <div className="mt-2 flex gap-2">
          <input value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://drive…" className={inp} aria-label="Link externo" onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addLink())} />
          <Btn kind="primary" onClick={addLink}>
            Adicionar
          </Btn>
        </div>
      )}
      {err && <p className="mt-2 text-xs text-[#ff4fa3]">{err}</p>}
      {files.length === 0 ? (
        <p className="mt-2 text-sm text-[#5c5c58]">Nenhum arquivo.</p>
      ) : (
        <ul className="mt-2 grid gap-2 sm:grid-cols-2">
          {files.map((f) => (
            <li key={f.id} className="flex min-w-0 items-center gap-2 rounded-xl border border-[#222] bg-[#0b0b0b] p-2">
              {f.thumb ? <img src={f.thumb} alt="" className="h-10 w-10 shrink-0 rounded-lg object-cover" /> : <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-[#1c1c1c]">{f.url ? <Link2 className="h-4 w-4 text-[#8a8a85]" /> : <FileText className="h-4 w-4 text-[#8a8a85]" />}</span>}
              <button onClick={() => open(f)} className="min-w-0 flex-1 text-left">
                <span className="block truncate text-sm font-semibold text-[#f4f4f0] hover:underline">{f.name}</span>
                <span className="text-[11px] text-[#8a8a85]">
                  {f.url ? "link externo" : f.file ? `${fmtSize(f.file.size)} · ${f.file.where === "nuvem" ? "na nuvem" : "neste aparelho"}` : ""} · {shortDate(f.at)}
                </span>
              </button>
              <IconBtn label={`Abrir ${f.name}`} onClick={() => open(f)}>
                <ExternalLink className="h-4 w-4" />
              </IconBtn>
              {!readOnly && onChange && (
                <IconBtn label={`Remover ${f.name}`} onClick={() => onChange(files.filter((x) => x.id !== f.id))}>
                  <Trash2 className="h-4 w-4" />
                </IconBtn>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** abas internas (fichas) */
export function InnerTabs<T extends string>({ tabs, value, onChange, label }: { tabs: { id: T; label: string; count?: number }[]; value: T; onChange: (t: T) => void; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
      {tabs.map((t) => (
        <button
          key={t.id}
          role="tab"
          aria-selected={value === t.id}
          onClick={() => onChange(t.id)}
          className={cn("shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold uppercase tracking-[0.06em] transition-colors", value === t.id ? "bg-[#f4f4f0] text-[#000000]" : "bg-[#121212] text-[#8a8a85] hover:text-[#f4f4f0]")}
        >
          {t.label}
          {t.count != null && t.count > 0 && <span className={cn("ml-1.5 rounded-full px-1.5 tabular-nums", value === t.id ? "bg-[#000] text-[#fff]" : "text-[#5c5c58]")}>{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

/** linha "rótulo: valor" usada nas fichas */
export function Info({ k, v }: { k: string; v: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#5c5c58]">{k}</dt>
      <dd className="mt-0.5 break-words text-sm text-[#f4f4f0]">{v || <span className="text-[#5c5c58]">—</span>}</dd>
    </div>
  );
}

export const dot = (color: string) => <i className="inline-block h-2 w-2 shrink-0 rounded-full" style={{ background: color }} aria-hidden />;
export { C };
