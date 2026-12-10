import { useState, type ReactNode } from "react";
import { ArrowRight, Boxes, Cpu, ExternalLink, FileText, GitBranch, Pencil, Plug, Server, TriangleAlert, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { field, smallLabel, whiteCard } from "@/features/cofrinho/ui";
import { PROJECT_HEALTH, PROJECT_KIND, PROJECT_STATUS, type ProjectKind, brl, fmtDate, parseBRL, todayIso, type Project, type ProjectHealth, type ProjectStatus, type StefaniniStore, type TechInfo } from "./data";
import { EditorButtons } from "./parts";

/** Um projeto do cliente com duas visões: Negócio (do que se trata) e Técnico (como funciona por dentro). */
export function ProjectPanel({
  store,
  project,
  title,
  headerExtra,
  startEditing = false,
  onClose,
}: {
  store: StefaniniStore;
  project: Project;
  title?: string;
  headerExtra?: ReactNode;
  startEditing?: boolean;
  onClose?: () => void;
}) {
  const { aboutView: view, setAboutView: setView, saveProject, removeProject } = store;
  const [editing, setEditing] = useState(startEditing);

  const save = (patch: Partial<Project>) => {
    saveProject({ ...project, ...patch });
    setEditing(false);
  };

  return (
    <section className={whiteCard} aria-label={`Projeto ${project.name}`} data-testid="projeto">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-acid-soft text-ink [&_svg]:h-4 [&_svg]:w-4">
            {view === "tecnico" ? <Cpu /> : <FileText />}
          </span>
          <div className="min-w-0">
            <p className="truncate text-xl font-light">{title ?? (project.name || "Projeto sem nome")}</p>
            <p className="text-sm text-neutral-500">{view === "tecnico" ? `Como funciona tecnicamente · atualizado em ${fmtDate(project.tech.updatedAt)}` : "Do que se trata, escopo e contrato"}</p>
          </div>
          {headerExtra}
        </div>
        <div className="flex items-center gap-2">
          <div role="tablist" aria-label="Visão do projeto" className="inline-flex rounded-full bg-[#f2f2ee] p-1">
            {(["negocio", "tecnico"] as const).map((v) => (
              <button
                key={v}
                role="tab"
                aria-selected={view === v}
                onClick={() => {
                  setView(v);
                  setEditing(false);
                }}
                className={cn("rounded-full px-3.5 py-1.5 text-sm", view === v ? "bg-ink text-white" : "text-neutral-600 hover:text-ink")}
              >
                {v === "negocio" ? "Negócio" : "Técnico"}
              </button>
            ))}
          </div>
          {!editing && (
            <button onClick={() => setEditing(true)} aria-label={view === "tecnico" ? "Editar visão técnica" : "Editar projeto"} className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#f2f2ee] hover:bg-neutral-200">
              <Pencil className="h-3.5 w-3.5" />
            </button>
          )}
          {onClose && (
            <button onClick={onClose} aria-label="Fechar projeto" className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#f2f2ee] hover:bg-neutral-200">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {view === "negocio" ? (
        editing ? (
          <ProjectEditor
            store={store}
            project={project}
            onCancel={() => setEditing(false)}
            onSave={(p) => save(p)}
            onDelete={() => {
              if (!window.confirm(`Excluir o projeto "${project.name}"? Oportunidades, atividades e histórico continuam no cliente.`)) return;
              removeProject(project.id);
              onClose?.();
            }}
          />
        ) : (
          <BusinessView project={project} />
        )
      ) : editing ? (
        <TechEditor tech={project.tech} onCancel={() => setEditing(false)} onSave={(tech) => save({ tech })} />
      ) : (
        <TechView tech={project.tech} onEdit={() => setEditing(true)} />
      )}
    </section>
  );
}

function BusinessView({ project }: { project: Project }) {
  return (
    <div className="mt-4 space-y-4">
      <p className="leading-relaxed text-neutral-800">{project.summary || "Descreva aqui do que se trata o projeto."}</p>
      {project.scope.length > 0 && (
        <div>
          <p className="text-xs text-neutral-500">Escopo</p>
          <ul className="mt-1.5 space-y-1.5">
            {project.scope.map((s) => (
              <li key={s} className="flex gap-2 text-sm">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-acid-600" />
                {s}
              </li>
            ))}
          </ul>
        </div>
      )}
      <dl className="grid grid-cols-2 gap-2 text-sm">
        {[
          ["Tecnologias", project.stack],
          ["Equipe", project.team],
          ["Período", project.period],
          ["Valor do contrato", project.contractValue ? brl.format(project.contractValue) : "—"],
        ].map(([k, v]) => (
          <div key={k} className="rounded-2xl bg-[#f6f6f3] px-3 py-2">
            <dt className="text-[11px] text-neutral-500">{k}</dt>
            <dd>{v || "—"}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/* ---------- visão técnica ---------- */
function TechView({ tech, onEdit }: { tech: TechInfo; onEdit: () => void }) {
  const empty = !tech.overview && !tech.flow.length && !tech.components.length;
  if (empty)
    return (
      <button onClick={onEdit} className="mt-4 w-full rounded-2xl border-2 border-dashed border-neutral-200 px-4 py-8 text-sm text-neutral-500 hover:border-ink hover:text-ink">
        Ainda não há anotações técnicas. Clique para descrever como o projeto funciona.
      </button>
    );

  const split = (line: string) => {
    const i = line.indexOf(":");
    return i > 0 ? [line.slice(0, i).trim(), line.slice(i + 1).trim()] : [line, ""];
  };

  return (
    <div className="mt-4 space-y-5" data-testid="visao-tecnica">
      {tech.overview && (
        <div>
          <p className="text-xs text-neutral-500">Como funciona</p>
          <p className="mt-1 whitespace-pre-line leading-relaxed text-neutral-800">{tech.overview}</p>
        </div>
      )}

      {tech.flow.length > 0 && (
        <div>
          <p className="text-xs text-neutral-500">Caminho principal</p>
          <ol className="mt-2 flex flex-wrap items-center gap-1.5" aria-label="Fluxo do sistema">
            {tech.flow.map((step, i) => (
              <li key={`${step}-${i}`} className="flex items-center gap-1.5">
                <span className={cn("rounded-xl px-3 py-2 text-sm", i === 0 ? "bg-ink text-white" : i === tech.flow.length - 1 ? "bg-[#dfe7ff] text-[#2147c9]" : "bg-[#f2f2ee]")}>{step}</span>
                {i < tech.flow.length - 1 && <ArrowRight className="h-4 w-4 shrink-0 text-neutral-400" />}
              </li>
            ))}
          </ol>
        </div>
      )}

      {tech.components.length > 0 && (
        <TechList icon={<Boxes />} label="Componentes">
          {tech.components.map((c) => {
            const [name, what] = split(c);
            return (
              <li key={c} className="rounded-xl bg-[#f6f6f3] px-3 py-2 text-sm">
                <span className="font-medium">{name}</span>
                {what && <span className="text-neutral-600"> — {what}</span>}
              </li>
            );
          })}
        </TechList>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {tech.integrations.length > 0 && (
          <TechList icon={<Plug />} label="Integrações">
            {tech.integrations.map((c) => (
              <li key={c} className="text-sm">
                {c}
              </li>
            ))}
          </TechList>
        )}
        {tech.repos.length > 0 && (
          <TechList icon={<GitBranch />} label="Repositórios">
            {tech.repos.map((c) => (
              <li key={c} className="font-mono text-[13px]">
                {c}
              </li>
            ))}
          </TechList>
        )}
      </div>

      {tech.environments.length > 0 && (
        <TechList icon={<Server />} label="Ambientes">
          {tech.environments.map((env) => {
            const [name, rest] = split(env);
            const url = rest.match(/https?:\/\/\S+/)?.[0];
            return (
              <li key={env} className="flex flex-wrap items-center gap-x-2 text-sm">
                <span className="font-medium">{name}</span>
                {url ? (
                  <a href={url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 break-all text-[#2147c9] hover:underline">
                    {url} <ExternalLink className="h-3 w-3 shrink-0" />
                  </a>
                ) : (
                  <span className="text-neutral-600">{rest}</span>
                )}
              </li>
            );
          })}
        </TechList>
      )}

      {tech.risks.length > 0 && (
        <div className="rounded-2xl bg-amber-50 p-3 ring-1 ring-amber-200">
          <p className="flex items-center gap-1.5 text-xs font-medium text-amber-800">
            <TriangleAlert className="h-3.5 w-3.5" /> Pontos de atenção
          </p>
          <ul className="mt-1.5 space-y-1 text-sm text-amber-950">
            {tech.risks.map((r) => (
              <li key={r}>• {r}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function TechList({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div>
      <p className="flex items-center gap-1.5 text-xs text-neutral-500 [&_svg]:h-3.5 [&_svg]:w-3.5">
        {icon} {label}
      </p>
      <ul className="mt-1.5 space-y-1.5">{children}</ul>
    </div>
  );
}

const area = "w-full rounded-2xl bg-[#f2f2ee] px-4 py-2.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-acid";
const lines = (s: string) => s.split("\n").map((x) => x.trim()).filter(Boolean);

function TechEditor({ tech, onSave, onCancel }: { tech: TechInfo; onSave: (t: TechInfo) => void; onCancel: () => void }) {
  const [overview, setOverview] = useState(tech.overview);
  const [flow, setFlow] = useState(tech.flow.join(" > "));
  const [components, setComponents] = useState(tech.components.join("\n"));
  const [integrations, setIntegrations] = useState(tech.integrations.join("\n"));
  const [environments, setEnvironments] = useState(tech.environments.join("\n"));
  const [repos, setRepos] = useState(tech.repos.join("\n"));
  const [risks, setRisks] = useState(tech.risks.join("\n"));

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSave({
          overview: overview.trim(),
          flow: flow.split(/>|\n/).map((x) => x.trim()).filter(Boolean),
          components: lines(components),
          integrations: lines(integrations),
          environments: lines(environments),
          repos: lines(repos),
          risks: lines(risks),
          updatedAt: todayIso(),
        });
      }}
      className="mt-4 space-y-3"
      aria-label="Editar visão técnica"
    >
      <label className="block">
        <span className={smallLabel}>Como funciona (texto livre)</span>
        <textarea value={overview} onChange={(e) => setOverview(e.target.value)} rows={5} className={area} placeholder="Explique o fluxo, onde os dados nascem, o que chama o quê..." />
      </label>
      <label className="block">
        <span className={smallLabel}>Caminho principal (separe as etapas com &gt;)</span>
        <input value={flow} onChange={(e) => setFlow(e.target.value)} className={field} placeholder="Portal > API Gateway > Serviço > Banco" />
      </label>
      <label className="block">
        <span className={smallLabel}>Componentes (um por linha, "Nome: o que faz")</span>
        <textarea value={components} onChange={(e) => setComponents(e.target.value)} rows={4} className={area} />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className={smallLabel}>Integrações (uma por linha)</span>
          <textarea value={integrations} onChange={(e) => setIntegrations(e.target.value)} rows={3} className={area} />
        </label>
        <label className="block">
          <span className={smallLabel}>Repositórios (um por linha)</span>
          <textarea value={repos} onChange={(e) => setRepos(e.target.value)} rows={3} className={area} />
        </label>
      </div>
      <label className="block">
        <span className={smallLabel}>Ambientes (um por linha, "Nome: link")</span>
        <textarea value={environments} onChange={(e) => setEnvironments(e.target.value)} rows={3} className={area} />
      </label>
      <label className="block">
        <span className={smallLabel}>Pontos de atenção (um por linha)</span>
        <textarea value={risks} onChange={(e) => setRisks(e.target.value)} rows={3} className={area} />
      </label>
      <p className="px-1 text-xs text-neutral-500">Não guarde senhas ou chaves de acesso aqui; anote só onde encontrá-las.</p>
      <EditorButtons onCancel={onCancel} />
    </form>
  );
}

export function ProjectEditor({
  store,
  project,
  onSave,
  onCancel,
  onDelete,
}: {
  store: StefaniniStore;
  project: Project;
  onSave: (p: Project) => void;
  onCancel: () => void;
  onDelete?: () => void;
}) {
  const [name, setName] = useState(project.name);
  const [status, setStatus] = useState<ProjectStatus>(project.status);
  const [kind, setKind] = useState<ProjectKind>(project.kind ?? "demanda");
  const [health, setHealth] = useState<ProjectHealth>(project.health);
  const [summary, setSummary] = useState(project.summary);
  const [scope, setScope] = useState(project.scope.join("\n"));
  const [stack, setStack] = useState(project.stack);
  const [period, setPeriod] = useState(project.period);
  const [team, setTeam] = useState(project.team);
  const [value, setValue] = useState(project.contractValue ? String(project.contractValue).replace(".", ",") : "");
  const [people, setPeople] = useState<number[]>(project.contactIds);
  const [error, setError] = useState("");
  const theirContacts = store.contacts.filter((c) => c.clientId === project.clientId);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) return setError("Dê um nome ao projeto.");
        onSave({ ...project, name: name.trim(), kind, status, health, summary: summary.trim(), scope: lines(scope), stack, period, team, contractValue: parseBRL(value) ?? 0, contactIds: people });
      }}
      className="mt-4 space-y-3"
      aria-label="Editar projeto"
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="sm:col-span-2">
          <span className={smallLabel}>Nome do projeto</span>
          <input autoFocus={!project.name} value={name} onChange={(e) => setName(e.target.value)} className={field} placeholder="Ex.: Sustentação do Portal" />
        </label>
        <label>
          <span className={smallLabel}>Situação</span>
          <select value={status} onChange={(e) => setStatus(e.target.value as ProjectStatus)} className={field}>
            {Object.entries(PROJECT_STATUS).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className={smallLabel}>Saúde</span>
          <select value={health} onChange={(e) => setHealth(e.target.value as ProjectHealth)} className={field}>
            {Object.entries(PROJECT_HEALTH).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div>
        <span className={smallLabel}>De onde vem este projeto</span>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(PROJECT_KIND) as ProjectKind[]).map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={kind === k}
              onClick={() => setKind(k)}
              className={cn("rounded-2xl px-4 py-2 text-left text-sm", kind === k ? "bg-ink text-white" : "bg-[#f2f2ee] text-neutral-700")}
            >
              <span className="block font-medium">{PROJECT_KIND[k].label}</span>
              <span className={cn("block text-xs", kind === k ? "text-white/60" : "text-neutral-500")}>{PROJECT_KIND[k].hint}</span>
            </button>
          ))}
        </div>
      </div>
      <label className="block">
        <span className={smallLabel}>Do que se trata</span>
        <textarea value={summary} onChange={(e) => setSummary(e.target.value)} rows={3} className={area} />
      </label>
      <label className="block">
        <span className={smallLabel}>Escopo (um item por linha)</span>
        <textarea value={scope} onChange={(e) => setScope(e.target.value)} rows={3} className={area} />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label>
          <span className={smallLabel}>Tecnologias</span>
          <input value={stack} onChange={(e) => setStack(e.target.value)} className={field} />
        </label>
        <label>
          <span className={smallLabel}>Equipe</span>
          <input value={team} onChange={(e) => setTeam(e.target.value)} className={field} />
        </label>
        <label>
          <span className={smallLabel}>Período</span>
          <input value={period} onChange={(e) => setPeriod(e.target.value)} className={field} placeholder="jan/2025 a dez/2026" />
        </label>
        <label>
          <span className={smallLabel}>Valor do contrato</span>
          <input value={value} onChange={(e) => setValue(e.target.value)} className={field} inputMode="decimal" />
        </label>
      </div>
      {theirContacts.length > 0 && (
        <div>
          <span className={smallLabel}>Quem do cliente participa deste projeto</span>
          <div className="flex flex-wrap gap-1.5">
            {theirContacts.map((c) => {
              const on = people.includes(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setPeople((l) => (on ? l.filter((x) => x !== c.id) : [...l, c.id]))}
                  className={cn("rounded-full px-3 py-1 text-xs", on ? "bg-ink text-white" : "bg-[#f2f2ee] text-neutral-600")}
                >
                  {c.name}
                </button>
              );
            })}
          </div>
        </div>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
      <EditorButtons onCancel={onCancel} onDelete={onDelete} />
    </form>
  );
}
