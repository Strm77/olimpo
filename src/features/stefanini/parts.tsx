import { useState, type FormEvent } from "react";
import { ArrowUpRight, Check, ChevronDown, Copy, Mail, MessageCircle, Pencil, Phone, Star, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { field, smallLabel } from "@/features/cofrinho/ui";
import {
  STAGES,
  TAGS,
  brl,
  digits,
  fmtDate,
  parseBRL,
  stageOf,
  todayIso,
  type Client,
  type Contact,
  type ContactTag,
  type OppStage,
  type Opportunity,
} from "./data";
import { brandOf, type BrandSource } from "./marca";
import { LEVELS, Mascote, NivelDots, Termometro, personColor, tempInfo, type Insight } from "./perfil";

export function ClientAvatar({ client, size = "md" }: { client: BrandSource; size?: "sm" | "md" | "lg" }) {
  const b = brandOf(client);
  const long = b.mark.length > 3;
  const box = size === "sm" ? "h-8 w-8 rounded-xl" : size === "lg" ? "h-16 w-16 rounded-2xl" : "h-11 w-11 rounded-2xl";
  if (b.logo)
    return (
      <span className={cn("grid shrink-0 place-items-center overflow-hidden bg-white ring-2", box)} style={{ ["--tw-ring-color" as string]: b.primary }} aria-hidden>
        <img src={b.logo} alt="" className="h-[78%] w-[78%] object-contain" />
      </span>
    );
  return (
    <span
      className={cn(
        "relative grid shrink-0 place-items-center overflow-hidden rounded-2xl font-bold tracking-tight",
        size === "sm" ? "h-8 w-8 rounded-xl" : size === "lg" ? "h-16 w-16" : "h-11 w-11"
      )}
      style={{ background: b.primary, color: b.ink }}
      aria-hidden
    >
      <span className="absolute -bottom-1/4 -right-1/4 h-3/4 w-3/4 rounded-full" style={{ background: b.accent, opacity: 0.9 }} />
      <span
        className={cn(
          "relative leading-none",
          size === "sm" ? (long ? "text-[6.5px]" : "text-[11px]") : size === "lg" ? (long ? "text-[12px]" : "text-xl") : long ? "text-[8.5px]" : "text-sm"
        )}
      >
        {b.mark}
      </span>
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

export function ContactCard({
  contact,
  onEdit,
  client,
  onOpenClient,
  insight,
  defaultOpen = false,
}: {
  contact: Contact;
  onEdit?: () => void;
  client?: Client;
  onOpenClient?: () => void;
  insight?: Insight;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const col = personColor(contact);
  const temp = insight?.temp ?? contact.temp ?? 40;
  const level = insight?.level ?? contact.level ?? 1;
  const brand = client ? brandOf(client) : null;
  const first = contact.name.split(/\s+/)[0];
  const phone = digits(contact.phone);
  const talkHref = phone ? `https://wa.me/55${phone}` : contact.email ? `mailto:${contact.email}` : undefined;
  return (
    <article data-contact={contact.name} className="overflow-hidden rounded-[26px] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.05)]">
      {/* faixa colorida, com textura */}
      <div
        className={cn("grain transition-[height] duration-300", open ? "h-24" : "h-16")}
        style={{ background: `radial-gradient(120% 140% at 15% 0%, ${col.light} 0%, transparent 55%), radial-gradient(90% 120% at 100% 100%, ${col.deep} 0%, transparent 60%), ${col.base}` }}
      >
        <div className="flex items-start justify-end gap-1.5 p-2.5">
          {client && (
            <button
              onClick={onOpenClient}
              className="max-w-[60%] truncate rounded-full px-2.5 py-1 text-[11px] font-semibold shadow-sm"
              style={{ background: brand!.primary, color: brand!.ink }}
              title={`Abrir ${client.name}`}
            >
              {client.name}
            </button>
          )}
          {contact.primary && (
            <span className="grid h-6 w-6 place-items-center rounded-full bg-white/90" title="Contato principal">
              <Star className="h-3.5 w-3.5 fill-ink text-ink" aria-label="Contato principal" />
            </span>
          )}
        </div>
      </div>

      <div className="px-4 pb-4">
        <div className="relative z-10 -mt-9 flex items-end gap-3">
          <Mascote contact={contact} mood={temp} ring className={open ? "h-20 w-20" : "h-[68px] w-[68px]"} />
          <div className="ml-auto flex gap-1.5 pb-1">
            {onEdit && (
              <button onClick={onEdit} aria-label={`Editar ${contact.name}`} className="grid h-8 w-8 place-items-center rounded-full bg-[#f2f2ee] hover:bg-neutral-200">
                <Pencil className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              onClick={() => setOpen((o) => !o)}
              aria-expanded={open}
              aria-label={open ? `Recolher ${contact.name}` : `Expandir ${contact.name}`}
              className="grid h-8 w-8 place-items-center rounded-full bg-ink text-white hover:bg-ink-700"
            >
              <ChevronDown className={cn("h-4 w-4 transition-transform", open && "rotate-180")} />
            </button>
          </div>
        </div>

        <button onClick={() => setOpen((o) => !o)} className="mt-2 block w-full text-left">
          <p className="truncate text-lg font-medium leading-tight">{contact.name}</p>
          <p className="truncate text-sm text-neutral-500">{contact.role || "sem cargo"}</p>
        </button>

        <div className="mt-3 space-y-2">
          <Termometro value={temp} compact={!open} />
          <div className="flex items-center justify-between gap-2">
            <NivelDots level={level} />
            {!open && <span className="text-xs font-medium tabular-nums" style={{ color: tempInfo(temp).color === "#facc15" ? "#a16207" : tempInfo(temp).color }}>{temp}° {tempInfo(temp).label}</span>}
          </div>
        </div>

        {open && (
          <div className="mt-4 space-y-3">
            {insight && (
              <div className="grid grid-cols-3 divide-x divide-neutral-200 rounded-2xl bg-[#f6f6f3] py-2.5 text-center">
                {[
                  [String(insight.talks), "conversas"],
                  [String(insight.opps), "oportunid."],
                  [insight.daysSince === undefined ? "—" : insight.daysSince === 0 ? "hoje" : `${insight.daysSince}d`, "último papo"],
                ].map(([v, k]) => (
                  <div key={k} className="min-w-0 px-1">
                    <p className="font-semibold tabular-nums">{v}</p>
                    <p className="truncate text-[11px] text-neutral-500">{k}</p>
                  </div>
                ))}
              </div>
            )}
            {contact.does && <p className="text-sm leading-snug text-neutral-700">{contact.does}</p>}
            {contact.tags.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {contact.tags.map((t) => (
                  <span key={t} className="rounded-full px-2 py-0.5 text-[11px]" style={{ background: `${col.light}66` }}>
                    {t}
                  </span>
                ))}
              </div>
            )}
            <div className="text-sm text-neutral-700">
              <p className="font-mono text-[13px]">{contact.phone || "sem telefone"}</p>
              <p className="truncate text-xs opacity-75">{contact.email}</p>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <ContactActions contact={contact} />
              {talkHref && (
                <a
                  href={talkHref}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-10 items-center gap-2 rounded-full bg-ink pl-4 pr-1 text-sm text-white hover:bg-ink-700"
                >
                  Falar com {first}
                  <span className="grid h-8 w-8 place-items-center rounded-full bg-white text-ink">
                    <ArrowUpRight className="h-4 w-4" />
                  </span>
                </a>
              )}
            </div>
          </div>
        )}
      </div>
    </article>
  );
}

/** versão reduzida do perfil, para a página do cliente */
export function ContactMini({
  contact,
  insight,
  projects = [],
  onEdit,
}: {
  contact: Contact;
  insight: Insight;
  projects?: { id: number; name: string }[];
  onEdit?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const col = personColor(contact);
  const t = tempInfo(insight.temp);
  return (
    <article data-contact={contact.name} className="overflow-hidden rounded-[22px] bg-white ring-1 ring-black/5">
      <div className="flex">
        <span className="grain w-2 shrink-0" style={{ background: `linear-gradient(${col.light}, ${col.base}, ${col.deep})` }} />
        <div className="min-w-0 flex-1 p-3">
          <div className="flex items-center gap-3">
            <Mascote contact={contact} mood={insight.temp} className="h-12 w-12" />
            <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="min-w-0 flex-1 text-left">
              <p className="flex items-center gap-1.5 truncate font-medium leading-tight">
                <span className="truncate">{contact.name}</span>
                {contact.primary && <Star className="h-3.5 w-3.5 shrink-0 fill-ink text-ink" aria-label="Contato principal" />}
              </p>
              <p className="truncate text-xs text-neutral-500">{contact.role || "sem cargo"}</p>
            </button>
            <span className="shrink-0 text-xs font-medium tabular-nums" style={{ color: t.color === "#facc15" ? "#a16207" : t.color }}>
              {insight.temp}°
            </span>
            <button
              onClick={() => setOpen((o) => !o)}
              aria-label={open ? `Recolher ${contact.name}` : `Expandir ${contact.name}`}
              className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#f2f2ee] hover:bg-neutral-200"
            >
              <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", open && "rotate-180")} />
            </button>
          </div>
          <div className="mt-2.5 flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <Termometro value={insight.temp} compact />
            </div>
            <NivelDots level={insight.level} />
          </div>
          {projects.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1">
              {projects.map((p) => (
                <span key={p.id} className="max-w-full truncate rounded-full bg-acid-soft px-2 py-0.5 text-[11px] text-ink">
                  {p.name}
                </span>
              ))}
            </div>
          )}
          {open && (
            <div className="mt-3 space-y-2 border-t border-neutral-100 pt-3">
              {contact.does && <p className="text-sm leading-snug text-neutral-700">{contact.does}</p>}
              <p className="text-xs text-neutral-500">
                {insight.talks} conversa{insight.talks === 1 ? "" : "s"} · {insight.daysSince === undefined ? "nunca registrada" : insight.daysSince === 0 ? "falamos hoje" : `última há ${insight.daysSince} dia${insight.daysSince === 1 ? "" : "s"}`}
              </p>
              <p className="font-mono text-[13px]">{contact.phone || "sem telefone"}</p>
              <div className="flex items-center gap-2">
                <ContactActions contact={contact} />
                {onEdit && (
                  <button onClick={onEdit} aria-label={`Editar ${contact.name}`} className="ml-auto grid h-9 w-9 place-items-center rounded-full bg-[#f2f2ee] hover:bg-neutral-200">
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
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
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div>
          <span className={smallLabel}>
            Termômetro {typeof c.temp === "number" ? `· ${c.temp}° ${tempInfo(c.temp).label}` : "· automático (pelo histórico)"}
          </span>
          <div className="flex items-center gap-2 px-1">
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={c.temp ?? 40}
              onChange={(e) => set("temp", Number(e.target.value))}
              aria-label="Temperatura do relacionamento"
              className="h-2 flex-1 accent-[#ff8a1e]"
            />
            {typeof c.temp === "number" && (
              <button type="button" onClick={() => set("temp", undefined)} className="text-xs text-neutral-500 underline">
                auto
              </button>
            )}
          </div>
        </div>
        <label>
          <span className={smallLabel}>Nível de relacionamento</span>
          <select value={c.level ?? 0} onChange={(e) => set("level", Number(e.target.value) || undefined)} className={field}>
            <option value={0}>Automático</option>
            {LEVELS.map((l) => (
              <option key={l.n} value={l.n}>
                {l.n} · {l.label} — {l.hint}
              </option>
            ))}
          </select>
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
  projects,
  projectId,
  onSave,
  onDelete,
  onCancel,
}: {
  opp?: Opportunity;
  clients?: Client[];
  clientId?: number;
  /** projetos do cliente, para ligar a oportunidade a um deles */
  projects?: { id: number; name: string }[];
  projectId?: number;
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
    projectId: opp?.projectId ?? projectId ?? 0,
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
      projectId: o.projectId || undefined,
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
        {projects && projects.length > 0 && (
          <label>
            <span className={smallLabel}>Projeto</span>
            <select value={o.projectId} onChange={(e) => set("projectId", Number(e.target.value))} className={field}>
              <option value={0}>Sem projeto</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
        )}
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
