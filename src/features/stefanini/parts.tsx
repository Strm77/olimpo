import { useState, type FormEvent } from "react";
import { Check, Copy, Mail, MessageCircle, Pencil, Phone, Star, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { field, smallLabel } from "@/features/cofrinho/ui";
import {
  STAGES,
  TAGS,
  brl,
  digits,
  fmtDate,
  initials,
  parseBRL,
  stageOf,
  todayIso,
  type Client,
  type Contact,
  type ContactTag,
  type OppStage,
  type Opportunity,
} from "./data";

export function ClientAvatar({ client, size = "md" }: { client: Pick<Client, "name" | "color">; size?: "sm" | "md" | "lg" }) {
  return (
    <span
      className={cn(
        "grid shrink-0 place-items-center rounded-2xl font-semibold text-ink",
        size === "sm" ? "h-8 w-8 rounded-xl text-[11px]" : size === "lg" ? "h-16 w-16 text-xl" : "h-11 w-11 text-sm"
      )}
      style={{ background: client.color }}
    >
      {initials(client.name) || client.name[0]}
    </span>
  );
}

/* ---------- ações rápidas: ligar, WhatsApp, e-mail, copiar ---------- */
export function ContactActions({ contact, dark }: { contact: Contact; dark?: boolean }) {
  const [copied, setCopied] = useState(false);
  const phone = digits(contact.phone);
  const btn = cn(
    "grid h-9 w-9 place-items-center rounded-full transition-colors [&_svg]:h-4 [&_svg]:w-4",
    dark ? "bg-white/10 text-white hover:bg-acid hover:text-ink" : "bg-white text-ink hover:bg-ink hover:text-acid"
  );
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(contact.phone || contact.email);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* sem permissão de área de transferência: ignora */
    }
  };
  return (
    <div className="flex gap-1.5">
      {phone && (
        <a href={`tel:+55${phone}`} className={btn} aria-label={`Ligar para ${contact.name}`} title={`Ligar: ${contact.phone}`}>
          <Phone />
        </a>
      )}
      {phone && (
        <a href={`https://wa.me/55${phone}`} target="_blank" rel="noreferrer" className={btn} aria-label={`WhatsApp de ${contact.name}`} title="WhatsApp">
          <MessageCircle />
        </a>
      )}
      {contact.email && (
        <a href={`mailto:${contact.email}`} className={btn} aria-label={`E-mail para ${contact.name}`} title={contact.email}>
          <Mail />
        </a>
      )}
      <button type="button" onClick={copy} className={btn} aria-label={`Copiar contato de ${contact.name}`} title="Copiar número">
        {copied ? <Check /> : <Copy />}
      </button>
    </div>
  );
}

export function ContactCard({ contact, onEdit, client, onOpenClient }: { contact: Contact; onEdit?: () => void; client?: Client; onOpenClient?: () => void }) {
  return (
    <article data-contact={contact.name} className={cn("flex flex-col rounded-[22px] p-4", contact.primary ? "bg-ink text-white" : "bg-[#f6f6f3]")}>
      <div className="flex items-start gap-3">
        <span className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-full text-sm font-medium", contact.primary ? "bg-acid text-ink" : "bg-white text-ink")}>
          {initials(contact.name)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 font-medium leading-snug">
            {contact.name}
            {contact.primary && <Star className="h-3.5 w-3.5 shrink-0 fill-acid text-acid" aria-label="Contato principal" />}
          </p>
          <p className={cn("text-sm leading-snug", contact.primary ? "text-white/70" : "text-neutral-600")}>{contact.role}</p>
          {client && (
            <button onClick={onOpenClient} className={cn("mt-0.5 truncate text-xs underline-offset-2 hover:underline", contact.primary ? "text-acid" : "text-[#2147c9]")}>
              {client.name}
            </button>
          )}
        </div>
        {onEdit && (
          <button onClick={onEdit} aria-label={`Editar ${contact.name}`} className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-full", contact.primary ? "bg-white/10 hover:bg-white/20" : "bg-white hover:bg-neutral-200")}>
            <Pencil className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
      {contact.does && <p className={cn("mt-3 text-sm leading-snug", contact.primary ? "text-white/85" : "text-neutral-700")}>{contact.does}</p>}
      <div className="mt-3 flex flex-wrap gap-1">
        {contact.tags.map((t) => (
          <span key={t} className={cn("rounded-full px-2 py-0.5 text-[11px]", contact.primary ? "bg-white/10" : "bg-white")}>
            {t}
          </span>
        ))}
      </div>
      <div className={cn("mt-auto pt-3 text-sm", contact.primary ? "text-white/85" : "text-neutral-700")}>
        <p className="font-mono text-[13px]">{contact.phone || "sem telefone"}</p>
        <p className="truncate text-xs opacity-75">{contact.email}</p>
      </div>
      <div className="mt-3">
        <ContactActions contact={contact} dark={contact.primary} />
      </div>
    </article>
  );
}

/* ---------- formulário de contato ---------- */
export function ContactEditor({
  contact,
  clients,
  clientId,
  onSave,
  onDelete,
  onCancel,
}: {
  contact?: Contact;
  clients?: Client[];
  clientId?: number;
  onSave: (c: Contact) => void;
  onDelete?: () => void;
  onCancel: () => void;
}) {
  const [c, setC] = useState<Contact>(
    contact ?? { id: Date.now(), clientId: clientId ?? clients?.[0]?.id ?? 0, name: "", role: "", does: "", phone: "", email: "", tags: [] }
  );
  const [error, setError] = useState("");
  const set = <K extends keyof Contact>(k: K, v: Contact[K]) => setC((x) => ({ ...x, [k]: v }));
  const toggleTag = (t: ContactTag) => set("tags", c.tags.includes(t) ? c.tags.filter((x) => x !== t) : [...c.tags, t]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!c.name.trim()) return setError("Informe o nome.");
    if (!c.clientId) return setError("Escolha o cliente.");
    if (c.email && !/^\S+@\S+\.\S+$/.test(c.email)) return setError("E-mail inválido.");
    onSave({ ...c, name: c.name.trim() });
  };

  return (
    <form onSubmit={submit} className="rounded-[22px] border-2 border-dashed border-neutral-300 bg-white p-4" aria-label={contact ? "Editar contato" : "Novo contato"}>
      <p className="mb-3 text-sm font-medium">{contact ? "Editar contato" : "Novo contato"}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {clients && (
          <label className="sm:col-span-2">
            <span className={smallLabel}>Cliente</span>
            <select value={c.clientId} onChange={(e) => set("clientId", Number(e.target.value))} className={field}>
              {clients.map((cl) => (
                <option key={cl.id} value={cl.id}>
                  {cl.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          <span className={smallLabel}>Nome</span>
          <input value={c.name} onChange={(e) => set("name", e.target.value)} className={field} placeholder="Nome completo" />
        </label>
        <label>
          <span className={smallLabel}>Cargo</span>
          <input value={c.role} onChange={(e) => set("role", e.target.value)} className={field} placeholder="Ex.: Gerente de TI" />
        </label>
        <label>
          <span className={smallLabel}>Telefone / WhatsApp</span>
          <input value={c.phone} onChange={(e) => set("phone", e.target.value)} className={field} placeholder="(61) 90000-0000" inputMode="tel" />
        </label>
        <label>
          <span className={smallLabel}>E-mail</span>
          <input value={c.email} onChange={(e) => set("email", e.target.value)} className={field} placeholder="nome@empresa.com" inputMode="email" />
        </label>
        <label className="sm:col-span-2">
          <span className={smallLabel}>O que faz / quando procurar</span>
          <textarea
            value={c.does}
            onChange={(e) => set("does", e.target.value)}
            rows={2}
            className="w-full rounded-2xl bg-[#f2f2ee] px-4 py-2.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-acid"
            placeholder="Ex.: aprova orçamento, cuida das medições..."
          />
        </label>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        {TAGS.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => toggleTag(t)}
            aria-pressed={c.tags.includes(t)}
            className={cn("rounded-full px-3 py-1 text-xs", c.tags.includes(t) ? "bg-ink text-acid" : "bg-[#f2f2ee] text-neutral-600")}
          >
            {t}
          </button>
        ))}
        <label className="ml-2 flex items-center gap-1.5 text-xs text-neutral-600">
          <input type="checkbox" checked={Boolean(c.primary)} onChange={(e) => set("primary", e.target.checked)} className="h-4 w-4 accent-[#0d0d0d]" />
          Contato principal
        </label>
      </div>
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-600">
          {error}
        </p>
      )}
      <EditorButtons onDelete={onDelete} onCancel={onCancel} />
    </form>
  );
}

export function EditorButtons({ onDelete, onCancel }: { onDelete?: () => void; onCancel: () => void }) {
  return (
    <div className="mt-4 flex flex-wrap justify-end gap-2">
      {onDelete && (
        <Button type="button" variant="outline" className="mr-auto h-9 border-red-200 px-4 text-red-600 hover:bg-red-50 hover:text-red-700" onClick={onDelete}>
          <Trash2 /> Excluir
        </Button>
      )}
      <Button type="button" variant="ghost" className="h-9 px-4" onClick={onCancel}>
        Cancelar
      </Button>
      <Button type="submit" variant="lime" className="h-9 px-5">
        <Check /> Salvar
      </Button>
    </div>
  );
}

/* ---------- oportunidade ---------- */
export function OppCard({ opp, client, onEdit, onStage, onOpenClient }: { opp: Opportunity; client?: Client; onEdit: () => void; onStage: (s: OppStage) => void; onOpenClient?: () => void }) {
  const st = stageOf(opp.stage);
  return (
    <article data-opp={opp.title} className={cn("rounded-[22px] p-4", opp.stage === "ganha" ? "bg-acid/60" : opp.stage === "perdida" ? "bg-[#f6f6f3] opacity-70" : "bg-[#f6f6f3]")}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-medium leading-snug">{opp.title}</p>
          {client && (
            <button onClick={onOpenClient} className="mt-0.5 text-xs text-[#2147c9] underline-offset-2 hover:underline">
              {client.name}
            </button>
          )}
        </div>
        <button onClick={onEdit} aria-label={`Editar ${opp.title}`} className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white hover:bg-neutral-200">
          <Pencil className="h-3.5 w-3.5" />
        </button>
      </div>
      <p className="mt-2 text-2xl font-light tabular-nums">{brl.format(opp.value)}</p>
      <p className="text-xs text-neutral-500">
        {opp.probability}% de chance · fecha em {fmtDate(opp.closeDate)}
      </p>
      {opp.notes && <p className="mt-2 text-sm text-neutral-700">{opp.notes}</p>}
      <div className="mt-3 flex items-center gap-2">
        <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", st.cls)}>{st.label}</span>
        <select
          value={opp.stage}
          onChange={(e) => onStage(e.target.value as OppStage)}
          aria-label={`Etapa de ${opp.title}`}
          className="ml-auto h-8 rounded-full border-0 bg-white px-3 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acid"
        >
          {STAGES.map((s) => (
            <option key={s.id} value={s.id}>
              Mover para: {s.label}
            </option>
          ))}
        </select>
      </div>
    </article>
  );
}

export function OppEditor({
  opp,
  clients,
  clientId,
  onSave,
  onDelete,
  onCancel,
}: {
  opp?: Opportunity;
  clients?: Client[];
  clientId?: number;
  onSave: (o: Opportunity) => void;
  onDelete?: () => void;
  onCancel: () => void;
}) {
  const [o, setO] = useState({
    id: opp?.id ?? Date.now(),
    clientId: opp?.clientId ?? clientId ?? clients?.[0]?.id ?? 0,
    title: opp?.title ?? "",
    value: opp ? String(opp.value).replace(".", ",") : "",
    stage: opp?.stage ?? ("ideia" as OppStage),
    probability: String(opp?.probability ?? 10),
    closeDate: opp?.closeDate ?? todayIso(),
    notes: opp?.notes ?? "",
  });
  const [error, setError] = useState("");
  const set = (k: keyof typeof o, v: string | number) => setO((x) => ({ ...x, [k]: v }));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const value = parseBRL(o.value);
    if (!o.title.trim()) return setError("Descreva a oportunidade.");
    if (value === null) return setError("Informe um valor válido (ex.: 150.000,00).");
    if (!o.clientId) return setError("Escolha o cliente.");
    onSave({
      id: o.id,
      clientId: o.clientId,
      title: o.title.trim(),
      value,
      stage: o.stage,
      probability: Math.min(100, Math.max(0, Number(o.probability) || 0)),
      closeDate: o.closeDate,
      notes: o.notes.trim(),
      contactId: opp?.contactId,
    });
  };

  return (
    <form onSubmit={submit} className="rounded-[22px] border-2 border-dashed border-neutral-300 bg-white p-4" aria-label={opp ? "Editar oportunidade" : "Nova oportunidade"}>
      <p className="mb-3 text-sm font-medium">{opp ? "Editar oportunidade" : "Nova oportunidade"}</p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {clients && (
          <label>
            <span className={smallLabel}>Cliente</span>
            <select value={o.clientId} onChange={(e) => set("clientId", Number(e.target.value))} className={field}>
              {clients.map((cl) => (
                <option key={cl.id} value={cl.id}>
                  {cl.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className={clients ? "lg:col-span-2" : "sm:col-span-2 lg:col-span-3"}>
          <span className={smallLabel}>Oportunidade</span>
          <input value={o.title} onChange={(e) => set("title", e.target.value)} className={field} placeholder="Ex.: Squad de dados" />
        </label>
        <label>
          <span className={smallLabel}>Valor</span>
          <input value={o.value} onChange={(e) => set("value", e.target.value)} className={field} placeholder="0,00" inputMode="decimal" />
        </label>
        <label>
          <span className={smallLabel}>Etapa</span>
          <select
            value={o.stage}
            onChange={(e) => {
              const s = e.target.value as OppStage;
              setO((x) => ({ ...x, stage: s, probability: String(stageOf(s).prob) }));
            }}
            className={field}
          >
            {STAGES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className={smallLabel}>Chance (%)</span>
          <input value={o.probability} onChange={(e) => set("probability", e.target.value)} className={field} inputMode="numeric" />
        </label>
        <label>
          <span className={smallLabel}>Previsão de fechamento</span>
          <input type="date" value={o.closeDate} onChange={(e) => set("closeDate", e.target.value)} className={field} />
        </label>
        <label className="sm:col-span-2">
          <span className={smallLabel}>Anotações</span>
          <input value={o.notes} onChange={(e) => set("notes", e.target.value)} className={field} placeholder="Próximo passo, dor do cliente..." />
        </label>
      </div>
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-600">
          {error}
        </p>
      )}
      <EditorButtons onDelete={onDelete} onCancel={onCancel} />
    </form>
  );
}
