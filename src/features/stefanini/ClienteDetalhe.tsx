import { useState, type FormEvent } from "react";
import { ArrowLeft, Building2, CalendarDays, FolderKanban, ImagePlus, Pipette, HeartHandshake, History, Lightbulb, Pencil, Plus, Trash2, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { field, smallLabel, whiteCard } from "@/features/cofrinho/ui";
import {
  EVENT_TYPES,
  emptyTech,
  PROJECT_HEALTH,
  PROJECT_STATUS,
  STAGES,
  STATUS,
  brl,
  brlShort,
  emptyProject,
  fmtDate,
  fromIso,
  isActivityLate,
  isLiveProject,
  isOpen,
  todayIso,
  type Client,
  type Opportunity,
  type Project,
  type ClientStatus,
  type EventType,
  type StefaniniStore,
} from "./data";
import { ProjectEditor, ProjectPanel } from "./Projeto";
import { brandOf, brandVars, mix } from "./marca";
import { readLogo } from "./logo";
import { BrandSeal, brandBackground } from "./ClienteCard";
import { Atividades } from "./Atividades";
import { Mascote, NivelDots, Termometro, contactInsight, type Insight } from "./perfil";
import { ContactActions, ContactEditor, ContactMini, EditorButtons, OppCard, OppEditor } from "./parts";

export function ClienteDetalhe({ store, clientId, onBack }: { store: StefaniniStore; clientId: number; onBack: () => void }) {
  const { clients, setClients, contacts, setContacts, events, setEvents, opps, setOpps, removeClient, projects, saveProject } = store;
  const client = clients.find((c) => c.id === clientId);
  const [editContact, setEditContact] = useState<number | "new" | null>(null);
  const [editOpp, setEditOpp] = useState<number | "new" | null>(null);
  const [editHeader, setEditHeader] = useState(false);
  const [typeFilter, setTypeFilter] = useState<EventType | "todos">("todos");
  const [projectFilter, setProjectFilter] = useState<number>(0);
  const [selProject, setSelProject] = useState<number | null>(null);
  const [draftProject, setDraftProject] = useState<Project | null>(null);

  if (!client) return null;

  const brand = brandOf(client);
  const onBrand = brand.ink === "#ffffff";
  const muted = onBrand ? "rgba(255,255,255,.74)" : "rgba(0,0,0,.6)";
  const glass = onBrand ? "rgba(255,255,255,.13)" : "rgba(255,255,255,.5)";

  const people = contacts.filter((c) => c.clientId === client.id).sort((a, b) => Number(Boolean(b.primary)) - Number(Boolean(a.primary)));
  const insights = new Map(people.map((p) => [p.id, contactInsight(p, events, opps, store.activities)]));
  const primary = people.find((p) => p.primary) ?? people[0];
  const history = events.filter((e) => e.clientId === client.id).sort((a, b) => (a.date < b.date ? 1 : -1));
  const theirOpps = opps.filter((o) => o.clientId === client.id);
  const theirProjects = projects
    .filter((p) => p.clientId === client.id)
    .sort((a, b) => Number(isLiveProject(b)) - Number(isLiveProject(a)) || (a.createdAt < b.createdAt ? -1 : 1));
  const openValue = theirOpps.filter(isOpen).reduce((a, o) => a + o.value, 0);
  const wonValue = theirOpps.filter((o) => o.stage === "ganha").reduce((a, o) => a + o.value, 0);
  const contractTotal = theirProjects.filter(isLiveProject).reduce((a, p) => a + p.contractValue, 0);
  const lastEvent = history[0];
  const lastWho = lastEvent && contacts.find((c) => c.id === lastEvent.contactId);
  const temps = [...insights.values()].map((i) => i.temp);
  const relTemp = temps.length ? Math.round(temps.reduce((a, b) => a + b, 0) / temps.length) : 0;
  const bestLevel = Math.max(1, ...[...insights.values()].map((i) => i.level));
  const talks90 = history.filter((e) => Date.now() - +fromIso(e.date) < 90 * 86_400_000).length;
  const focus = theirProjects.find((p) => p.id === selProject);
  const projectOptions = theirProjects.map((p) => ({ id: p.id, name: p.name }));
  const projectsOf = (contactId: number) => theirProjects.filter((p) => p.contactIds.includes(contactId));

  const saveContact = (c: (typeof contacts)[number]) =>
    setContacts((l) => {
      let next = l.some((x) => x.id === c.id) ? l.map((x) => (x.id === c.id ? c : x)) : [...l, c];
      if (c.primary) next = next.map((x) => (x.clientId === c.clientId && x.id !== c.id ? { ...x, primary: false } : x));
      return next;
    });

  const openProject = (id: number) => {
    setSelProject((cur) => (cur === id ? null : id));
    setTimeout(() => document.getElementById("projeto-foco")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  };

  const oppEditor = (o?: Opportunity, projectId?: number) => (
    <OppEditor
      key={o?.id ?? "new"}
      opp={o}
      clientId={client.id}
      projects={projectOptions}
      projectId={projectId}
      onCancel={() => setEditOpp(null)}
      onDelete={
        o
          ? () => {
              setOpps((l) => l.filter((x) => x.id !== o.id));
              setEditOpp(null);
            }
          : undefined
      }
      onSave={(n) => {
        setOpps((l) => (l.some((x) => x.id === n.id) ? l.map((x) => (x.id === n.id ? n : x)) : [...l, n]));
        setEditOpp(null);
      }}
    />
  );
  const oppCard = (o: Opportunity) =>
    editOpp === o.id ? (
      oppEditor(o)
    ) : (
      <OppCard key={o.id} opp={o} onEdit={() => setEditOpp(o.id)} onStage={(s) => setOpps((l) => l.map((x) => (x.id === o.id ? { ...x, stage: s, probability: STAGES.find((st) => st.id === s)!.prob } : x)))} />
    );

  const shownHistory = history.filter((e) => (typeFilter === "todos" || e.type === typeFilter) && (!projectFilter || e.projectId === projectFilter));

  return (
    <div className="space-y-5" data-testid="cliente-detalhe" style={brandVars(client) as React.CSSProperties}>
      <button onClick={onBack} className="flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm hover:bg-neutral-200">
        <ArrowLeft className="h-4 w-4" /> Todos os clientes
      </button>

      {/* ---------- quem é o cliente, nas cores dele ---------- */}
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
        <header className="grain overflow-hidden rounded-[30px] p-5 shadow-[0_18px_40px_-22px_rgba(0,0,0,.55)] sm:p-7" style={brandBackground(client)} data-testid="cliente-hero">
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <div className="min-w-0">
              <div className="flex items-start gap-4">
                <BrandSeal client={client} size={84} />
                <div className="min-w-0 flex-1 pt-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">{client.name}</h2>
                    <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", STATUS[client.status].cls)}>{STATUS[client.status].label}</span>
                    <button onClick={() => setEditHeader(true)} aria-label="Editar cliente" className="grid h-8 w-8 place-items-center rounded-full" style={{ background: glass }}>
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="mt-1 text-sm" style={{ color: muted }}>
                    {[client.segment, client.city, `cliente desde ${fmtDate(client.since)}`].filter(Boolean).join(" · ")}
                  </p>
                </div>
              </div>
              <p className="mt-4 max-w-3xl text-[15px] leading-relaxed" style={{ color: client.about.summary ? undefined : muted }}>
                {client.about.summary || "Conte aqui quem é o cliente: o que faz, como se organiza, o que é importante para ele. Use o lápis."}
              </p>
              <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[
                  ["Projetos ativos", String(theirProjects.filter(isLiveProject).length), `${theirProjects.length} no total`],
                  ["Em contratos", contractTotal ? brlShort(contractTotal) : "—", "projetos ativos"],
                  ["Pipeline aberto", brlShort(openValue), `${theirOpps.filter(isOpen).length} oportunidade(s)`],
                  ["Já vendido", brlShort(wonValue), `${theirOpps.filter((o) => o.stage === "ganha").length} ganha(s)`],
                ].map(([k, v, n]) => (
                  <div key={k} className="min-w-0 rounded-2xl px-3 py-2.5 backdrop-blur-sm" style={{ background: glass }}>
                    <p className="truncate text-[11px]" style={{ color: muted }}>
                      {k}
                    </p>
                    <p className="truncate text-xl font-semibold tabular-nums leading-tight">{v}</p>
                    <p className="truncate text-[11px]" style={{ color: muted }}>
                      {n}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* nosso relacionamento com o cliente */}
            <div className="flex min-w-0 flex-col rounded-[24px] p-4 backdrop-blur-sm sm:p-5" style={{ background: glass }}>
              <p className="flex items-center gap-2 text-sm font-medium">
                <HeartHandshake className="h-4 w-4" /> Nosso relacionamento
              </p>
              {people.length ? (
                <>
                  <div className="mt-3">
                    <Termometro value={relTemp} dark={onBrand} />
                  </div>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    <NivelDots level={bestLevel} dark={onBrand} />
                    <span className="text-xs" style={{ color: muted }}>
                      {talks90} conversa{talks90 === 1 ? "" : "s"} em 90 dias
                    </span>
                  </div>
                  <p className="mt-2 text-xs" style={{ color: muted }}>
                    {lastEvent ? `Última: ${fmtDate(lastEvent.date)}${lastWho ? ` com ${lastWho.name}` : ""} · ${lastEvent.title}` : "Nenhuma conversa registrada ainda."}
                  </p>
                  <div className="mt-3 flex -space-x-2.5">
                    {people.slice(0, 7).map((p) => (
                      <Mascote key={p.id} contact={p} mood={insights.get(p.id)!.temp} className="h-9 w-9 ring-2 ring-white/80" />
                    ))}
                    {people.length > 7 && <span className="grid h-9 w-9 place-items-center rounded-full bg-white text-xs font-medium text-ink">+{people.length - 7}</span>}
                  </div>
                </>
              ) : (
                <p className="mt-2 text-sm" style={{ color: muted }}>
                  Cadastre as pessoas do cliente para medir a temperatura do relacionamento.
                </p>
              )}
              {primary && (
                <div className="mt-auto flex items-center gap-3 pt-4">
                  <Mascote contact={primary} mood={insights.get(primary.id)!.temp} className="h-11 w-11" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{primary.name}</p>
                    <p className="truncate font-mono text-xs" style={{ color: muted }}>
                      {primary.phone || primary.email}
                    </p>
                  </div>
                  <ContactActions contact={primary} dark={onBrand} />
                </div>
              )}
            </div>
          </div>
        </header>
      )}

      {/* ---------- projetos (1 cliente → N projetos) ---------- */}
      <section className={whiteCard} aria-labelledby="projetos-titulo" data-testid="cliente-projetos">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <BrandTitle id="projetos-titulo" icon={<FolderKanban />} title="Projetos" subtitle={theirProjects.length ? `${theirProjects.length} projeto(s) · ${theirProjects.filter(isLiveProject).length} ativo(s) · clique para ver por dentro` : "Cada cliente pode ter vários projetos"} />
          <Button variant="lime" className="h-9 px-4" onClick={() => setDraftProject(emptyProject(client.id))}>
            <Plus /> Novo projeto
          </Button>
        </div>
        {draftProject && (
          <div className="mt-4 rounded-[22px] border-2 border-dashed border-neutral-300 p-4">
            <p className="text-sm font-medium">Novo projeto</p>
            <ProjectEditor
              store={store}
              project={draftProject}
              onCancel={() => setDraftProject(null)}
              onSave={(p) => {
                saveProject(p);
                setDraftProject(null);
                setSelProject(p.id);
              }}
            />
          </div>
        )}
        <div className="mt-4 grid items-stretch gap-4 md:grid-cols-2 xl:grid-cols-3">
          {theirProjects.length === 0 && !draftProject && (
            <button onClick={() => setDraftProject(emptyProject(client.id))} className="rounded-[22px] border-2 border-dashed border-neutral-200 px-4 py-8 text-sm text-neutral-500 hover:border-ink hover:text-ink md:col-span-2 xl:col-span-3">
              Nenhum projeto ainda. Cadastre o primeiro: o que fazemos para a {client.name}, quem participa e quanto vale.
            </button>
          )}
          {theirProjects.map((p) => (
            <ProjectCard key={p.id} store={store} project={p} brandColor={brand.primary} insights={insights} selected={p.id === selProject} onOpen={() => openProject(p.id)} />
          ))}
        </div>
      </section>

      {/* ---------- projeto aberto: tudo dele num lugar ---------- */}
      {focus && (
        <div id="projeto-foco" className="grid scroll-mt-4 items-start gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
          <ProjectPanel key={focus.id} store={store} project={focus} onClose={() => setSelProject(null)} />
          <div className="space-y-5">
            <section className={whiteCard}>
              <BrandTitle icon={<Users />} title="Pessoas neste projeto" subtitle={people.some((c) => focus.contactIds.includes(c.id)) ? `${people.filter((c) => focus.contactIds.includes(c.id)).length} pessoa(s)` : "Edite o projeto (lápis) para vincular as pessoas"} />
              <div className="mt-3 grid gap-2">
                {people
                  .filter((c) => focus.contactIds.includes(c.id))
                  .map((c) => (
                    <ContactMini key={c.id} contact={c} insight={insights.get(c.id)!} />
                  ))}
              </div>
            </section>
            <section className={whiteCard}>
              <div className="flex items-end justify-between gap-3">
                <BrandTitle icon={<Lightbulb />} title="Oportunidades do projeto" subtitle={brl.format(theirOpps.filter((o) => o.projectId === focus.id && isOpen(o)).reduce((a, o) => a + o.value, 0)) + " em aberto"} />
                <Button variant="light" className="h-9 px-3" onClick={() => setEditOpp("new")} aria-label="Nova oportunidade no projeto">
                  <Plus />
                </Button>
              </div>
              <div className="mt-3 space-y-3">
                {editOpp === "new" && oppEditor(undefined, focus.id)}
                {theirOpps.filter((o) => o.projectId === focus.id).length === 0 && editOpp !== "new" && <p className="text-sm text-neutral-500">Nenhuma oportunidade ligada a este projeto.</p>}
                {theirOpps.filter((o) => o.projectId === focus.id).map(oppCard)}
              </div>
            </section>
            <section className={whiteCard}>
              <BrandTitle icon={<History />} title="Últimos acontecimentos" subtitle="Só deste projeto" />
              <ol className="mt-3 space-y-2.5">
                {history.filter((e) => e.projectId === focus.id).length === 0 && <li className="text-sm text-neutral-500">Nada registrado neste projeto. Ao registrar no histórico, escolha o projeto.</li>}
                {history
                  .filter((e) => e.projectId === focus.id)
                  .slice(0, 5)
                  .map((e) => (
                    <li key={e.id} className="flex gap-3">
                      <span className={cn("mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full", EVENT_TYPES[e.type].dot)} />
                      <div className="min-w-0">
                        <p className="text-sm font-medium">{e.title}</p>
                        <p className="text-xs text-neutral-500">{fmtDate(e.date)}</p>
                      </div>
                    </li>
                  ))}
              </ol>
            </section>
          </div>
        </div>
      )}

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        {/* ---------- oportunidades, por projeto ---------- */}
        <section className={whiteCard} aria-labelledby="opps-titulo">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <BrandTitle id="opps-titulo" icon={<Lightbulb />} title="Oportunidades" subtitle={`${brl.format(openValue)} em aberto · ${brl.format(wonValue)} ganho`} />
            <Button variant="lime" className="h-9 px-4" onClick={() => setEditOpp("new")}>
              <Plus /> Anotar
            </Button>
          </div>
          <div className="mt-4 space-y-5">
            {editOpp === "new" && !focus && oppEditor()}
            {theirOpps.length === 0 && editOpp !== "new" && <p className="text-sm text-neutral-500">Nenhuma oportunidade anotada.</p>}
            {[...theirProjects.map((p) => ({ id: p.id, name: p.name })), { id: 0, name: "Sem projeto" }].map((g) => {
              const items = theirOpps.filter((o) => (o.projectId ?? 0) === g.id || (g.id === 0 && o.projectId && !theirProjects.some((p) => p.id === o.projectId)));
              if (!items.length) return null;
              const openSum = items.filter(isOpen).reduce((a, o) => a + o.value, 0);
              return (
                <div key={g.id}>
                  <p className="mb-2 flex items-center gap-2 text-sm">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: g.id ? brand.primary : "#d4d4d4" }} />
                    <span className="font-medium">{g.name}</span>
                    <span className="text-neutral-500">· {items.length} · {brlShort(openSum)} em aberto</span>
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">{items.map(oppCard)}</div>
                </div>
              );
            })}
          </div>
        </section>

        {/* ---------- pessoas (perfil reduzido) ---------- */}
        <section className={whiteCard} aria-labelledby="contatos-titulo">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <BrandTitle id="contatos-titulo" icon={<Users />} title="Com quem falar" subtitle={`${people.length} pessoa(s) · temperatura e nível de cada uma`} />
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
          <div className="mt-4 grid items-start gap-2.5 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
            {people.length === 0 && editContact !== "new" && <p className="text-sm text-neutral-500">Nenhum contato ainda.</p>}
            {people.map((p) =>
              editContact === p.id ? (
                <div key={p.id} className="sm:col-span-2 xl:col-span-1 2xl:col-span-2">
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
                <ContactMini key={p.id} contact={p} insight={insights.get(p.id)!} projects={projectsOf(p.id)} onEdit={() => setEditContact(p.id)} />
              )
            )}
          </div>
        </section>
      </div>

      {/* ---------- atividades do cliente (as mesmas da aba Atividades) ---------- */}
      <Atividades store={store} clientId={client.id} />

      {/* ---------- histórico (timeline) ---------- */}
      <section className={whiteCard} aria-labelledby="historico-titulo">
        <BrandTitle id="historico-titulo" icon={<History />} title="Histórico" subtitle="Tudo que está acontecendo, do mais recente ao mais antigo" />
        <EventForm people={people} projects={projectOptions} onAdd={(e) => setEvents((l) => [...l, { ...e, id: Date.now(), clientId: client.id }])} />
        <div className="mt-4 flex flex-wrap items-center gap-1.5">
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
          {theirProjects.length > 0 && (
            <select value={projectFilter} onChange={(e) => setProjectFilter(Number(e.target.value))} aria-label="Filtrar histórico por projeto" className="ml-auto h-8 rounded-full bg-[#f2f2ee] px-3 text-xs outline-none">
              <option value={0}>Todos os projetos</option>
              {theirProjects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          )}
        </div>
        <ol className="mt-5" data-testid="timeline">
          {shownHistory.length === 0 && <li className="py-6 text-center text-sm text-neutral-500">Nada registrado ainda.</li>}
          {shownHistory.map((e, i, arr) => {
            const who = contacts.find((c) => c.id === e.contactId);
            const proj = theirProjects.find((p) => p.id === e.projectId);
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
                    {proj && <span className="rounded-full bg-acid-soft px-2 py-0.5 text-ink">{proj.name}</span>}
                    {who && <span>com {who.name}</span>}
                    <button onClick={() => setEvents((l) => l.filter((x) => x.id !== e.id))} aria-label={`Excluir registro ${e.title}`} className="ml-auto text-neutral-300 hover:text-red-600">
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
    </div>
  );
}

/** título de seção com o ícone na cor do cliente */
function BrandTitle({ id, icon, title, subtitle }: { id?: string; icon: React.ReactNode; title: string; subtitle?: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full [&_svg]:h-4 [&_svg]:w-4" style={{ background: "var(--brand)", color: "var(--brand-ink, #fff)" }}>
        {icon}
      </span>
      <div>
        <p id={id} className="text-xl font-light">
          {title}
        </p>
        {subtitle && <p className="text-sm text-neutral-500">{subtitle}</p>}
      </div>
    </div>
  );
}

/** card de um projeto: situação, valor, oportunidades, atividades e o relacionamento com as pessoas dele */
function ProjectCard({
  store,
  project,
  brandColor,
  insights,
  selected,
  onOpen,
}: {
  store: StefaniniStore;
  project: Project;
  brandColor: string;
  insights: Map<number, Insight>;
  selected: boolean;
  onOpen: () => void;
}) {
  const st = PROJECT_STATUS[project.status];
  const hl = PROJECT_HEALTH[project.health];
  const opps = store.opps.filter((o) => o.projectId === project.id && isOpen(o));
  const acts = store.activities.filter((a) => a.projectId === project.id && a.status !== "feita");
  const late = acts.filter(isActivityLate).length;
  const last = store.events.filter((e) => e.projectId === project.id).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
  const team = store.contacts.filter((c) => c.clientId === project.clientId && project.contactIds.includes(c.id));
  const temps = team.map((c) => insights.get(c.id)?.temp ?? 0);
  const temp = temps.length ? Math.round(temps.reduce((a, b) => a + b, 0) / temps.length) : undefined;
  return (
    <button
      onClick={onOpen}
      aria-pressed={selected}
      aria-label={`Abrir projeto ${project.name}`}
      data-project={project.name}
      className={cn(
        "relative flex flex-col overflow-hidden rounded-[24px] bg-[#f7f7f4] p-4 pl-5 text-left transition-shadow hover:shadow-md",
        selected && "bg-white shadow-md ring-2",
        !isLiveProject(project) && "opacity-70"
      )}
      style={selected ? ({ ["--tw-ring-color" as string]: brandColor } as React.CSSProperties) : undefined}
    >
      <span className="absolute inset-y-0 left-0 w-1.5" style={{ background: brandColor }} />
      <div className="flex items-start gap-2">
        <p className="min-w-0 flex-1 text-lg font-medium leading-snug">{project.name}</p>
        <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium", st.cls)}>{st.label}</span>
      </div>
      <p className="mt-1 flex items-center gap-1.5 text-xs text-neutral-500">
        <span className="h-2 w-2 rounded-full" style={{ background: hl.color }} /> {hl.label}
        {project.period && <span>· {project.period}</span>}
      </p>
      <p className="mt-2 line-clamp-2 text-sm text-neutral-600">{project.summary || "Sem descrição ainda."}</p>

      <div className="mt-3 grid grid-cols-3 gap-1.5 text-center">
        {[
          [project.contractValue ? brlShort(project.contractValue) : "—", "contrato"],
          [opps.length ? `${opps.length} · ${brlShort(opps.reduce((a, o) => a + o.value, 0))}` : "0", "oportunid."],
          [`${acts.length}${late ? ` (${late}!)` : ""}`, "atividades"],
        ].map(([v, k]) => (
          <div key={k} className="min-w-0 rounded-xl bg-white px-1.5 py-1.5">
            <p className="truncate text-sm font-semibold tabular-nums">{v}</p>
            <p className="truncate text-[10px] text-neutral-500">{k}</p>
          </div>
        ))}
      </div>

      <div className="mt-auto pt-3">
        <div className="flex items-center gap-2">
          <span className="flex -space-x-2">
            {team.slice(0, 4).map((c) => (
              <Mascote key={c.id} contact={c} mood={insights.get(c.id)?.temp ?? 40} className="h-7 w-7 ring-2 ring-white" />
            ))}
          </span>
          <span className="min-w-0 flex-1 truncate text-xs text-neutral-500">
            {team.length ? `${team.length} pessoa(s)` : "ninguém vinculado"}
            {last ? ` · último: ${fmtDate(last.date).slice(0, 6)}` : ""}
          </span>
        </div>
        {temp !== undefined && (
          <div className="mt-2">
            <Termometro value={temp} />
          </div>
        )}
      </div>
    </button>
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
function EventForm({
  people,
  projects = [],
  onAdd,
}: {
  people: { id: number; name: string }[];
  projects?: { id: number; name: string }[];
  onAdd: (e: { date: string; type: EventType; title: string; text: string; contactId?: number; projectId?: number }) => void;
}) {
  const [projectId, setProjectId] = useState<string>("");
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(todayIso());
  const [type, setType] = useState<EventType>("reunião");
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [contactId, setContactId] = useState<string>("");

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAdd({ date, type, title: title.trim(), text: text.trim(), contactId: contactId ? Number(contactId) : undefined, projectId: projectId ? Number(projectId) : undefined });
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
        {projects.length > 0 && (
          <label className="sm:col-span-3">
            <span className={smallLabel}>Projeto</span>
            <select value={projectId} onChange={(e) => setProjectId(e.target.value)} className={field}>
              <option value="">Cliente como um todo</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
        )}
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
        <label className="sm:col-span-2 lg:col-span-4">
          <span className={smallLabel}>Quem é o cliente</span>
          <textarea
            value={c.about.summary}
            onChange={(e) => set("about", { ...c.about, summary: e.target.value })}
            rows={3}
            className="w-full rounded-2xl bg-[#f2f2ee] px-4 py-2.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-acid"
            placeholder="O que o cliente faz, como se organiza, o que é importante para ele..."
          />
        </label>
        <div className="sm:col-span-2 lg:col-span-4">
          <LogoField client={c} onChange={(patch) => setC((x) => ({ ...x, ...patch }))} />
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

/* ---------- logo do cliente: envio + cores tiradas da imagem ---------- */
function LogoField({ client, onChange }: { client: Client; onChange: (patch: Partial<Client>) => void }) {
  const [palette, setPalette] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const b = brandOf(client);
  const preview = { ...client, name: client.name || "Cliente" };

  const upload = async (file?: File) => {
    if (!file) return;
    setErr("");
    setBusy(true);
    try {
      const { dataUrl, palette: pal } = await readLogo(file);
      setPalette(pal);
      const primary = pal[0] ?? b.primary;
      const accent = pal.find((x) => x !== primary) ?? mix(primary, "#ffffff", 0.55);
      onChange({ logo: dataUrl, brand: { primary, accent }, color: primary });
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Não consegui ler essa imagem.");
    } finally {
      setBusy(false);
    }
  };
  const setBrand = (k: "primary" | "accent", v: string) => {
    const cur = client.brand ?? { primary: b.primary, accent: b.accent };
    onChange({ brand: { ...cur, [k]: v }, ...(k === "primary" ? { color: v } : {}) });
  };
  const swatches = [...new Set([...palette, b.primary, b.accent])];

  return (
    <div className="grid gap-4 rounded-[22px] bg-[#f6f6f3] p-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] sm:p-4">
      <div>
        <span className={smallLabel}>Logo do cliente</span>
        <div className="flex items-center gap-3">
          <label
            className="grid h-24 w-24 shrink-0 cursor-pointer place-items-center overflow-hidden rounded-2xl border-2 border-dashed border-neutral-300 bg-white text-center text-[11px] text-neutral-500 hover:border-ink"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              upload(e.dataTransfer.files?.[0]);
            }}
          >
            {client.logo ? <img src={client.logo} alt="Logo do cliente" className="h-[80%] w-[80%] object-contain" /> : busy ? "Lendo…" : (
              <span className="flex flex-col items-center gap-1 px-2">
                <ImagePlus className="h-5 w-5" /> Enviar logo
              </span>
            )}
            <input type="file" accept="image/*" className="sr-only" aria-label="Enviar logo do cliente" onChange={(e) => upload(e.target.files?.[0])} />
          </label>
          <div className="min-w-0 space-y-1.5 text-xs text-neutral-500">
            <p>PNG, JPG, SVG ou WebP. As cores da página do cliente vêm do logo.</p>
            {client.logo && (
              <button type="button" onClick={() => onChange({ logo: undefined, brand: undefined })} className="text-red-600 underline">
                Remover logo e cores
              </button>
            )}
            {err && <p className="text-red-600">{err}</p>}
          </div>
        </div>
      </div>

      <div className="min-w-0">
        <span className={smallLabel}>Cores do cliente {palette.length > 0 && "· tiradas do logo"}</span>
        <div className="grain flex items-center gap-3 rounded-2xl p-3" style={brandBackground(preview)}>
          <BrandSeal client={preview} size={44} />
          <span className="min-w-0 flex-1 truncate font-semibold">{preview.name}</span>
          <span className="rounded-full bg-white px-3 py-1 text-xs font-medium text-ink">prévia</span>
        </div>
        {(["primary", "accent"] as const).map((k) => (
          <div key={k} className="mt-2 flex flex-wrap items-center gap-1.5">
            <span className="w-16 text-xs text-neutral-500">{k === "primary" ? "Principal" : "Destaque"}</span>
            {swatches.map((col) => (
              <button
                key={col}
                type="button"
                onClick={() => setBrand(k, col)}
                aria-label={`${k === "primary" ? "Cor principal" : "Cor de destaque"} ${col}`}
                className={cn("h-7 w-7 rounded-full ring-1 ring-black/10", b[k].toLowerCase() === col.toLowerCase() && "ring-2 ring-ink ring-offset-2")}
                style={{ background: col }}
              />
            ))}
            <label className="relative grid h-7 w-7 cursor-pointer place-items-center rounded-full bg-white text-neutral-500 ring-1 ring-black/10" title="Escolher outra cor">
              <Pipette className="h-3.5 w-3.5" />
              <input type="color" value={b[k]} onChange={(e) => setBrand(k, e.target.value)} className="absolute inset-0 cursor-pointer opacity-0" aria-label={`Escolher ${k === "primary" ? "cor principal" : "cor de destaque"}`} />
            </label>
          </div>
        ))}
      </div>
    </div>
  );
}
