import { useState, type FormEvent } from "react";
import { ArrowLeft, Building2, CalendarDays, History, Lightbulb, Pencil, Plus, Trash2, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { field, smallLabel, whiteCard } from "@/features/cofrinho/ui";
import {
  EVENT_TYPES,
  emptyTech,
  STATUS,
  brl,
  fmtDate,
  isOpen,
  todayIso,
  type Client,
  type ClientStatus,
  type EventType,
  type StefaniniStore,
} from "./data";
import { ProjectPanel } from "./Projeto";
import { Atividades } from "./Atividades";
import { contactInsight } from "./perfil";
import { ClientAvatar, ContactActions, ContactCard, ContactEditor, EditorButtons, OppCard, OppEditor } from "./parts";

export function ClienteDetalhe({ store, clientId, onBack }: { store: StefaniniStore; clientId: number; onBack: () => void }) {
  const { clients, setClients, contacts, setContacts, events, setEvents, opps, setOpps, removeClient } = store;
  const client = clients.find((c) => c.id === clientId);
  const [editContact, setEditContact] = useState<number | "new" | null>(null);
  const [editOpp, setEditOpp] = useState<number | "new" | null>(null);
  const [editHeader, setEditHeader] = useState(false);
  const [typeFilter, setTypeFilter] = useState<EventType | "todos">("todos");

  if (!client) return null;

  const people = contacts.filter((c) => c.clientId === client.id).sort((a, b) => Number(Boolean(b.primary)) - Number(Boolean(a.primary)));
  const primary = people.find((p) => p.primary) ?? people[0];
  const history = events.filter((e) => e.clientId === client.id).sort((a, b) => (a.date < b.date ? 1 : -1));
  const theirOpps = opps.filter((o) => o.clientId === client.id);
  const openValue = theirOpps.filter(isOpen).reduce((a, o) => a + o.value, 0);
  const wonValue = theirOpps.filter((o) => o.stage === "ganha").reduce((a, o) => a + o.value, 0);
  const lastEvent = history[0];

  const saveContact = (c: (typeof contacts)[number]) =>
    setContacts((l) => {
      let next = l.some((x) => x.id === c.id) ? l.map((x) => (x.id === c.id ? c : x)) : [...l, c];
      if (c.primary) next = next.map((x) => (x.clientId === c.clientId && x.id !== c.id ? { ...x, primary: false } : x));
      return next;
    });

  return (
    <div className="space-y-5" data-testid="cliente-detalhe">
      <button onClick={onBack} className="flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm hover:bg-neutral-200">
        <ArrowLeft className="h-4 w-4" /> Todos os clientes
      </button>

      {/* ---------- cabeçalho do cliente ---------- */}
      {editHeader ? (
        <HeaderEditor
          client={client}
          onCancel={() => setEditHeader(false)}
          onDelete={() => {
            removeClient(client.id);
            onBack();
          }}
          onSave={(c) => {
            setClients((l) => l.map((x) => (x.id === c.id ? c : x)));
            setEditHeader(false);
          }}
        />
      ) : (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <div className={cn(whiteCard, "flex flex-col gap-5 sm:flex-row sm:items-center")}>
            <ClientAvatar client={client} size="lg" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-3xl font-light tracking-tight">{client.name}</h2>
                <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", STATUS[client.status].cls)}>{STATUS[client.status].label}</span>
                <button onClick={() => setEditHeader(true)} aria-label="Editar cliente" className="grid h-8 w-8 place-items-center rounded-full bg-[#f2f2ee] hover:bg-neutral-200">
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              </div>
              <p className="mt-1 text-sm text-neutral-500">
                {client.segment} · {client.city} · cliente desde {fmtDate(client.since)}
              </p>
              <div className="mt-4 grid grid-cols-2 gap-2 2xl:grid-cols-4">
                {[
                  ["Contrato", client.about.contractValue ? brl.format(client.about.contractValue) : "—"],
                  ["Vendido", brl.format(wonValue)],
                  ["Em aberto", brl.format(openValue)],
                  ["Última interação", lastEvent ? fmtDate(lastEvent.date) : "—"],
                ].map(([k, v]) => (
                  <div key={k} className="rounded-2xl bg-[#f6f6f3] px-3 py-2">
                    <p className="text-[11px] text-neutral-500">{k}</p>
                    <p className="truncate text-sm font-medium tabular-nums">{v}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* falar agora: contato principal com acesso rápido */}
          <div className="flex flex-col justify-between rounded-[26px] bg-ink p-5 text-white sm:p-6">
            <p className="text-sm text-white/60">Falar agora</p>
            {primary ? (
              <>
                <div className="mt-2">
                  <p className="text-2xl font-light">{primary.name}</p>
                  <p className="text-sm text-white/70">{primary.role}</p>
                  <p className="mt-2 font-mono text-lg text-acid">{primary.phone}</p>
                  <p className="truncate text-xs text-white/60">{primary.email}</p>
                </div>
                <div className="mt-4">
                  <ContactActions contact={primary} dark />
                </div>
              </>
            ) : (
              <p className="mt-2 text-sm text-white/70">Cadastre um contato para ter acesso rápido aqui.</p>
            )}
          </div>
        </div>
      )}

      {/* ---------- contatos ---------- */}
      <section className={whiteCard} aria-labelledby="contatos-titulo">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <SectionTitle id="contatos-titulo" icon={<Users />} title="Com quem falar" subtitle={`${people.length} pessoa(s) · o que cada uma faz e como encontrar`} />
          <Button variant="lime" className="h-9 px-4" onClick={() => setEditContact("new")}>
            <Plus /> Novo contato
          </Button>
        </div>
        {editContact === "new" && (
          <div className="mt-4">
            <ContactEditor
              clientId={client.id}
              onCancel={() => setEditContact(null)}
              onSave={(c) => {
                saveContact(c);
                setEditContact(null);
              }}
            />
          </div>
        )}
        <div className="mt-4 grid items-start gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {people.length === 0 && editContact !== "new" && <p className="text-sm text-neutral-500">Nenhum contato ainda.</p>}
          {people.map((p) =>
            editContact === p.id ? (
              <div key={p.id} className="sm:col-span-2">
                <ContactEditor
                  contact={p}
                  onCancel={() => setEditContact(null)}
                  onDelete={() => {
                    setContacts((l) => l.filter((x) => x.id !== p.id));
                    setEditContact(null);
                  }}
                  onSave={(c) => {
                    saveContact(c);
                    setEditContact(null);
                  }}
                />
              </div>
            ) : (
              <ContactCard key={p.id} contact={p} insight={contactInsight(p, store.events, store.opps, store.activities)} onEdit={() => setEditContact(p.id)} />
            )
          )}
        </div>
      </section>

      {/* ---------- atividades do cliente (as mesmas da aba Atividades) ---------- */}
      <Atividades store={store} clientId={client.id} />

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        {/* ---------- histórico (timeline) ---------- */}
        <section className={whiteCard} aria-labelledby="historico-titulo">
          <SectionTitle id="historico-titulo" icon={<History />} title="Histórico" subtitle="Tudo que está acontecendo, do mais recente ao mais antigo" />
          <EventForm
            people={people}
            onAdd={(e) => setEvents((l) => [...l, { ...e, id: Date.now(), clientId: client.id }])}
          />
          <div className="mt-4 flex flex-wrap gap-1.5">
            {(["todos", ...Object.keys(EVENT_TYPES)] as (EventType | "todos")[]).map((t) => (
              <button
                key={t}
                onClick={() => setTypeFilter(t)}
                aria-pressed={typeFilter === t}
                className={cn("rounded-full px-3 py-1 text-xs", typeFilter === t ? "bg-ink text-white" : "bg-[#f2f2ee] text-neutral-600")}
              >
                {t === "todos" ? "Tudo" : EVENT_TYPES[t].label}
              </button>
            ))}
          </div>
          <ol className="mt-5" data-testid="timeline">
            {history.filter((e) => typeFilter === "todos" || e.type === typeFilter).length === 0 && (
              <li className="py-6 text-center text-sm text-neutral-500">Nada registrado ainda.</li>
            )}
            {history
              .filter((e) => typeFilter === "todos" || e.type === typeFilter)
              .map((e, i, arr) => {
                const who = contacts.find((c) => c.id === e.contactId);
                return (
                  <li key={e.id} className="group flex gap-4">
                    <div className="flex w-4 flex-col items-center">
                      <span className={cn("mt-1.5 h-3.5 w-3.5 shrink-0 rounded-full ring-4 ring-white", EVENT_TYPES[e.type].dot)} />
                      {i < arr.length - 1 && <span className="w-px flex-1 bg-neutral-200" />}
                    </div>
                    <div className="mb-5 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-neutral-500">
                        <span className="font-medium text-ink">{fmtDate(e.date)}</span>
                        <span className="rounded-full bg-[#f2f2ee] px-2 py-0.5">{EVENT_TYPES[e.type].label}</span>
                        {who && <span>com {who.name}</span>}
                        <button
                          onClick={() => setEvents((l) => l.filter((x) => x.id !== e.id))}
                          aria-label={`Excluir registro ${e.title}`}
                          className="ml-auto text-neutral-300 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <p className="mt-1 font-medium">{e.title}</p>
                      {e.text && <p className="mt-0.5 text-sm leading-relaxed text-neutral-600">{e.text}</p>}
                    </div>
                  </li>
                );
              })}
          </ol>
        </section>

        <div className="space-y-5">
          {/* ---------- sobre o projeto: negócio e técnico ---------- */}
          <ProjectPanel store={store} client={client} />

          {/* ---------- oportunidades do cliente ---------- */}
          <section className={whiteCard} aria-labelledby="opps-titulo">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <SectionTitle id="opps-titulo" icon={<Lightbulb />} title="Oportunidades" subtitle={`${brl.format(openValue)} em aberto`} />
              <Button variant="lime" className="h-9 px-4" onClick={() => setEditOpp("new")}>
                <Plus /> Anotar
              </Button>
            </div>
            <div className="mt-4 space-y-3">
              {editOpp === "new" && (
                <OppEditor
                  clientId={client.id}
                  onCancel={() => setEditOpp(null)}
                  onSave={(o) => {
                    setOpps((l) => [...l, o]);
                    setEditOpp(null);
                  }}
                />
              )}
              {theirOpps.length === 0 && editOpp !== "new" && <p className="text-sm text-neutral-500">Nenhuma oportunidade anotada.</p>}
              {theirOpps.map((o) =>
                editOpp === o.id ? (
                  <OppEditor
                    key={o.id}
                    opp={o}
                    onCancel={() => setEditOpp(null)}
                    onDelete={() => {
                      setOpps((l) => l.filter((x) => x.id !== o.id));
                      setEditOpp(null);
                    }}
                    onSave={(n) => {
                      setOpps((l) => l.map((x) => (x.id === n.id ? n : x)));
                      setEditOpp(null);
                    }}
                  />
                ) : (
                  <OppCard key={o.id} opp={o} onEdit={() => setEditOpp(o.id)} onStage={(s) => setOpps((l) => l.map((x) => (x.id === o.id ? { ...x, stage: s } : x)))} />
                )
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

export function SectionTitle({ id, icon, title, subtitle }: { id?: string; icon: React.ReactNode; title: string; subtitle?: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#dfe7ff] text-[#2147c9] [&_svg]:h-4 [&_svg]:w-4">{icon}</span>
      <div>
        <p id={id} className="text-xl font-light">
          {title}
        </p>
        {subtitle && <p className="text-sm text-neutral-500">{subtitle}</p>}
      </div>
    </div>
  );
}

/* ---------- novo registro no histórico ---------- */
function EventForm({ people, onAdd }: { people: { id: number; name: string }[]; onAdd: (e: { date: string; type: EventType; title: string; text: string; contactId?: number }) => void }) {
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(todayIso());
  const [type, setType] = useState<EventType>("reunião");
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [contactId, setContactId] = useState<string>("");

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAdd({ date, type, title: title.trim(), text: text.trim(), contactId: contactId ? Number(contactId) : undefined });
    setTitle("");
    setText("");
    setOpen(false);
  };

  if (!open)
    return (
      <button onClick={() => setOpen(true)} className="mt-4 flex w-full items-center gap-2 rounded-2xl border-2 border-dashed border-neutral-200 px-4 py-3 text-sm text-neutral-500 hover:border-ink hover:text-ink">
        <Plus className="h-4 w-4" /> Registrar acontecimento (reunião, ligação, proposta...)
      </button>
    );

  return (
    <form onSubmit={submit} className="mt-4 rounded-2xl border-2 border-dashed border-neutral-300 p-4" aria-label="Novo registro">
      <div className="grid gap-3 sm:grid-cols-3">
        <label>
          <span className={smallLabel}>Data</span>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={field} />
        </label>
        <label>
          <span className={smallLabel}>Tipo</span>
          <select value={type} onChange={(e) => setType(e.target.value as EventType)} className={field}>
            {Object.entries(EVENT_TYPES).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className={smallLabel}>Com quem</span>
          <select value={contactId} onChange={(e) => setContactId(e.target.value)} className={field}>
            <option value="">—</option>
            {people.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <label className="sm:col-span-3">
          <span className={smallLabel}>O que aconteceu</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} className={field} placeholder="Ex.: Reunião de status" />
        </label>
        <label className="sm:col-span-3">
          <span className={smallLabel}>Detalhes</span>
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={2} className="w-full rounded-2xl bg-[#f2f2ee] px-4 py-2.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-acid" placeholder="Decisões, pendências, próximos passos..." />
        </label>
      </div>
      <div className="mt-3 flex justify-end gap-2">
        <Button type="button" variant="ghost" className="h-9 px-4" onClick={() => setOpen(false)}>
          Cancelar
        </Button>
        <Button type="submit" variant="lime" className="h-9 px-5">
          <Plus /> Registrar
        </Button>
      </div>
    </form>
  );
}

/* ---------- editar dados do cliente ---------- */
export function HeaderEditor({ client, onSave, onDelete, onCancel }: { client?: Client; onSave: (c: Client) => void; onDelete?: () => void; onCancel: () => void }) {
  const [c, setC] = useState<Client>(
    client ?? {
      id: Date.now(),
      name: "",
      segment: "",
      city: "",
      status: "prospect",
      since: todayIso(),
      color: "#d6f35b",
      about: { summary: "", scope: [], stack: "", period: "", contractValue: 0, team: "" },
      tech: emptyTech(),
    }
  );
  const [error, setError] = useState("");
  const set = <K extends keyof Client>(k: K, v: Client[K]) => setC((x) => ({ ...x, [k]: v }));
  const colors = ["#d6f35b", "#f5c400", "#3b6cf6", "#7c4ddb", "#ff7a00", "#14b8a6", "#ec4899", "#a3a3a3"];
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!c.name.trim()) return setError("Informe o nome do cliente.");
        onSave({ ...c, name: c.name.trim() });
      }}
      className={cn(whiteCard, "border-2 border-dashed border-neutral-300")}
      aria-label={client ? "Editar cliente" : "Novo cliente"}
    >
      <SectionTitle icon={<Building2 />} title={client ? "Editar cliente" : "Novo cliente"} />
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label>
          <span className={smallLabel}>Nome</span>
          <input value={c.name} onChange={(e) => set("name", e.target.value)} className={field} placeholder="Ex.: Correios" />
        </label>
        <label>
          <span className={smallLabel}>Segmento</span>
          <input value={c.segment} onChange={(e) => set("segment", e.target.value)} className={field} placeholder="Ex.: Logística" />
        </label>
        <label>
          <span className={smallLabel}>Cidade</span>
          <input value={c.city} onChange={(e) => set("city", e.target.value)} className={field} />
        </label>
        <label>
          <span className={smallLabel}>Status</span>
          <select value={c.status} onChange={(e) => set("status", e.target.value as ClientStatus)} className={field}>
            {Object.entries(STATUS).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className={smallLabel}>
            <CalendarDays className="mr-1 inline h-3 w-3" />
            Cliente desde
          </span>
          <input type="date" value={c.since} onChange={(e) => set("since", e.target.value)} className={field} />
        </label>
        <div className="sm:col-span-2 lg:col-span-3">
          <span className={smallLabel}>Cor</span>
          <div className="flex flex-wrap gap-2">
            {colors.map((col) => (
              <button
                key={col}
                type="button"
                onClick={() => set("color", col)}
                aria-label={`Cor ${col}`}
                className={cn("h-8 w-8 rounded-full", c.color === col && "ring-2 ring-ink ring-offset-2")}
                style={{ background: col }}
              />
            ))}
          </div>
        </div>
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
