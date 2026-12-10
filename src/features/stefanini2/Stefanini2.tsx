/**
 * Menu "Stefanini 2": mini CRM montado sobre o fluxo comercial V1 (9 blocos, 3 fases).
 * Independente do menu Stefanini.
 */
import { useMemo, useState, type ReactNode } from "react";
import { ArrowRight, Building2, Check, ChevronLeft, ChevronRight, CircleHelp, FileText, KanbanSquare, Link2, Plus, RotateCcw, Route, Trash2, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { BLOCKS, FINALS, PHASES, ROLES, SECTOR, blockOf, visibleFields, type Block, type BlockNo, type FieldDef, type Final, type Sector } from "./fluxo";
import {
  blockFill, clientBlock, fmtDay, fmtMoney, missing, parseMoney, projectBlock, today,
  type Client2, type Contact2, type Opp2, type PastContract, type Project2, type Stefanini2Store, type Values,
} from "./data";

type Filter = Sector | "todos";
const inp = "w-full rounded-2xl border border-black/10 bg-neutral-50 px-3 py-2 text-sm text-ink outline-none transition-colors placeholder:text-neutral-400 focus:border-ink focus:bg-white";

/* ======================= casca do menu ======================= */
export function Stefanini2({ store }: { store: Stefanini2Store }) {
  const { view, setView, filter, setFilter } = store;
  const top = view.k === "cliente" || view.k === "projeto" || view.k === "opp" ? "clientes" : view.k;
  const tabs: { id: "fluxo" | "clientes" | "pipeline"; label: string; icon: ReactNode; n?: number }[] = [
    { id: "fluxo", label: "Fluxo comercial V1", icon: <Route /> },
    { id: "clientes", label: "Clientes", icon: <Building2 />, n: store.clients.length },
    { id: "pipeline", label: "Pipeline", icon: <KanbanSquare />, n: store.opps.filter((o) => !o.final).length },
  ];
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <div role="tablist" aria-label="Submenu Stefanini 2" className="inline-flex min-w-0 max-w-full overflow-x-auto rounded-full bg-white p-1 [scrollbar-width:none]">
          {tabs.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={top === t.id}
              onClick={() => setView({ k: t.id })}
              className={cn("flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm transition-colors [&_svg]:h-4 [&_svg]:w-4", top === t.id ? "bg-ink text-white" : "text-neutral-600 hover:text-ink")}
            >
              <span className={top === t.id ? "text-acid" : ""}>{t.icon}</span>
              {t.label}
              {t.n !== undefined && <span className={cn("text-xs", top === t.id ? "text-acid" : "text-neutral-400")}>{t.n}</span>}
            </button>
          ))}
        </div>
        <SectorFilter value={filter} onChange={setFilter} />
      </div>

      {view.k === "fluxo" && <FluxoMapa filter={filter} />}
      {view.k === "clientes" && <ClientesLista store={store} />}
      {view.k === "pipeline" && <Pipeline store={store} />}
      {view.k === "cliente" && <ClientePagina store={store} id={view.id} />}
      {view.k === "projeto" && <ProjetoPagina store={store} id={view.id} />}
      {view.k === "opp" && <OppPagina store={store} id={view.id} />}
    </div>
  );
}

function SectorFilter({ value, onChange }: { value: Filter; onChange: (f: Filter) => void }) {
  const opts: { id: Filter; label: string; dot?: string }[] = [
    { id: "todos", label: "Todos" },
    { id: "publico", label: "Público", dot: SECTOR.publico.dot },
    { id: "privado", label: "Privado", dot: SECTOR.privado.dot },
  ];
  return (
    <div role="radiogroup" aria-label="Tipo de cliente" className="ml-auto inline-flex rounded-full bg-white p-1">
      {opts.map((o) => (
        <button
          key={o.id}
          role="radio"
          aria-checked={value === o.id}
          onClick={() => onChange(o.id)}
          className={cn("flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm transition-colors", value === o.id ? "bg-ink text-white" : "text-neutral-600 hover:text-ink")}
        >
          {o.dot && <span className={cn("h-2 w-2 rounded-full", o.dot)} />}
          {o.label}
        </button>
      ))}
    </div>
  );
}

const SectorChip = ({ s, className }: { s: Sector; className?: string }) => (
  <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium", SECTOR[s].chip, className)}>
    <span className={cn("h-1.5 w-1.5 rounded-full", SECTOR[s].dot)} />
    {SECTOR[s].label}
  </span>
);

/* ======================= mapa do fluxo (os 9 blocos) ======================= */
function FluxoMapa({ filter }: { filter: Filter }) {
  return (
    <div className="space-y-5">
      <div className="rounded-[26px] bg-ink p-5 text-white sm:p-6">
        <p className="text-xs uppercase tracking-[0.2em] text-acid">Fluxo comercial · V1</p>
        <h2 className="mt-1 text-2xl font-semibold sm:text-3xl">Do cliente ao contrato em 9 blocos</h2>
        <p className="mt-2 max-w-3xl text-sm text-white/70">
          Cada bloco mostra as informações que precisam estar ali, os documentos e vínculos, e a pergunta que libera o próximo passo. Nem todo projeto vira oportunidade, e
          uma oportunidade também pode nascer direto do cliente.
        </p>
        <div className="mt-4 flex flex-wrap gap-2 text-xs">
          {(Object.keys(FINALS) as Final[]).map((f) => (
            <span key={f} className={cn("rounded-full px-2.5 py-1", FINALS[f].cls)}>
              {FINALS[f].label}
            </span>
          ))}
          <span className="rounded-full bg-white/10 px-2.5 py-1 text-white/70">Todo final pede motivo</span>
        </div>
        {filter !== "todos" && (
          <p className="mt-3 text-sm text-white/80">
            Destacando o que é específico de cliente <b className={filter === "publico" ? "text-sky-300" : "text-amber-300"}>{SECTOR[filter].label.toLowerCase()}</b>; o que é só do outro tipo aparece apagado.
          </p>
        )}
      </div>

      {PHASES.map((ph) => (
        <section key={ph.n} className="space-y-3">
          <div className="flex items-baseline gap-3 px-1">
            <span className="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-500">Fase {ph.n}</span>
            <h3 className="text-lg font-semibold text-ink">{ph.title}</h3>
            <span className="hidden text-sm text-neutral-500 sm:inline">{ph.sub}</span>
          </div>
          <div className="grid gap-3 lg:grid-cols-3">
            {ph.blocks.map((n) => (
              <BlocoCard key={n} b={blockOf(n)} filter={filter} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

const OWNER_LABEL = { cliente: "no cliente", projeto: "no projeto", oportunidade: "na oportunidade" };

function BlocoCard({ b, filter }: { b: Block; filter: Filter }) {
  const tone = (only?: Sector) => (!only ? "" : filter === "todos" ? "" : only === filter ? cn("ring-2", SECTOR[only].ring) : "opacity-35 line-through");
  return (
    <article className="flex flex-col rounded-[26px] bg-white p-5">
      <header className="flex items-start gap-3">
        <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-2xl text-lg font-semibold", b.n === 5 ? "bg-acid text-ink" : "bg-ink text-white")}>{b.n}</span>
        <div className="min-w-0">
          <h4 className="font-semibold text-ink">
            {b.title}
            {b.n === 5 && <span className="ml-2 rounded-full bg-acid/30 px-2 py-0.5 text-[11px] font-medium">gateway</span>}
          </h4>
          <p className="text-[11px] uppercase tracking-wider text-neutral-400">fica {OWNER_LABEL[b.owner]}</p>
        </div>
      </header>
      <p className="mt-3 text-sm text-neutral-600">{b.what}</p>

      <h5 className="mt-4 text-xs font-semibold uppercase tracking-wider text-neutral-500">Informações e campos</h5>
      <ul className="mt-2 flex flex-wrap gap-1.5">
        {b.fields.map((f) => (
          <li key={f.key} className={cn("inline-flex items-center gap-1 rounded-full bg-neutral-100 px-2.5 py-1 text-xs text-neutral-700 transition", tone(f.only))}>
            {f.only && <span className={cn("h-1.5 w-1.5 rounded-full", SECTOR[f.only].dot)} title={SECTOR[f.only].label} />}
            {f.label}
            {f.required && <span className="text-rose-500" title="Obrigatório para avançar">*</span>}
          </li>
        ))}
      </ul>

      {b.links.length > 0 && (
        <>
          <h5 className="mt-4 flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-neutral-500">
            <Link2 className="h-3.5 w-3.5" /> Vínculos
          </h5>
          <ul className="mt-1.5 space-y-1 text-sm text-neutral-600">
            {b.links.map((l) => (
              <li key={l}>• {l}</li>
            ))}
          </ul>
        </>
      )}
      {b.docs.length > 0 && (
        <>
          <h5 className="mt-4 flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-neutral-500">
            <FileText className="h-3.5 w-3.5" /> Documentos
          </h5>
          <ul className="mt-1.5 flex flex-wrap gap-1.5">
            {b.docs.map((d) => (
              <li key={d.label} className={cn("inline-flex items-center gap-1 rounded-lg border border-black/10 px-2 py-1 text-xs text-neutral-700", tone(d.only))}>
                {d.only && <span className={cn("h-1.5 w-1.5 rounded-full", SECTOR[d.only].dot)} />}
                {d.label}
              </li>
            ))}
          </ul>
        </>
      )}

      <div className="mt-auto pt-4">
        <div className="flex gap-2 rounded-2xl bg-neutral-100 p-3 text-sm text-ink">
          <CircleHelp className="mt-0.5 h-4 w-4 shrink-0 text-neutral-500" />
          <p>
            <span className="text-neutral-500">Para avançar{b.n < 9 ? ` ao bloco ${b.n + 1}` : ""}: </span>
            <b className="font-medium">{b.question}</b>
          </p>
        </div>
      </div>
    </article>
  );
}

/* ======================= campos e blocos (formulários) ======================= */
function FieldInput({ f, value, onChange, contacts }: { f: FieldDef; value: string; onChange: (v: string) => void; contacts?: Contact2[] }) {
  if (f.kind === "check")
    return (
      <label className="flex cursor-pointer items-center gap-2.5 rounded-2xl bg-neutral-50 px-3 py-2.5 text-sm">
        <input type="checkbox" checked={value === "true"} onChange={(e) => onChange(e.target.checked ? "true" : "false")} className="h-4 w-4 accent-[#111]" />
        {f.label}
      </label>
    );
  if (f.kind === "area") return <textarea rows={3} value={value} placeholder={f.hint} onChange={(e) => onChange(e.target.value)} className={cn(inp, "resize-y")} />;
  if (f.kind === "select")
    return (
      <select value={value} onChange={(e) => onChange(e.target.value)} className={inp}>
        <option value="">Escolha…</option>
        {f.options!.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    );
  if (f.kind === "contact")
    return (
      <select value={value} onChange={(e) => onChange(e.target.value)} className={inp}>
        <option value="">{contacts?.length ? "Escolha um contato…" : "Cadastre contatos no bloco 3"}</option>
        {contacts?.map((c) => (
          <option key={c.id} value={String(c.id)}>
            {c.name || "Sem nome"}
            {c.cargo ? ` · ${c.cargo}` : ""}
          </option>
        ))}
      </select>
    );
  return (
    <input
      type={f.kind === "date" ? "date" : "text"}
      inputMode={f.kind === "money" || f.kind === "percent" ? "decimal" : undefined}
      value={value}
      placeholder={f.hint ?? (f.kind === "money" ? "R$ 0,00" : f.kind === "percent" ? "%" : "")}
      onChange={(e) => onChange(e.target.value)}
      onBlur={() => {
        if (f.kind === "money" && parseMoney(value) != null) onChange(fmtMoney(value));
      }}
      className={inp}
    />
  );
}

function Fields({ fields, values, set, sector, contacts }: { fields: FieldDef[]; values: Values; set: (k: string, v: string) => void; sector: Sector; contacts?: Contact2[] }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {fields.map((f) => (
        <div key={f.key} className={cn(f.kind === "area" && "sm:col-span-2", f.kind === "check" && "sm:col-span-1")}>
          {f.kind !== "check" && (
            <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-neutral-600">
              {f.label}
              {f.required && <span className="text-rose-500">*</span>}
              {f.only && <SectorChip s={sector} className="ml-auto" />}
            </label>
          )}
          <FieldInput f={f} value={values[f.key] ?? ""} onChange={(v) => set(f.key, v)} contacts={contacts} />
        </div>
      ))}
    </div>
  );
}

/** bloco com formulário, progresso e a pergunta para avançar */
function BlocoSecao({
  n, sector, values, set, passed, onPass, onReopen, extraMissing = [], contacts, children, footer, hideFields,
}: {
  n: BlockNo;
  sector: Sector;
  values: Values;
  set: (k: string, v: string) => void;
  passed: boolean;
  onPass?: () => void;
  onReopen?: () => void;
  extraMissing?: string[];
  contacts?: Contact2[];
  children?: ReactNode;
  footer?: ReactNode;
  hideFields?: boolean;
}) {
  const b = blockOf(n);
  const fields = visibleFields(b, sector);
  const falta = [...missing(n, sector, values).map((f) => f.label), ...extraMissing];
  const pct = Math.round(blockFill(n, sector, values) * 100);
  const [open, setOpen] = useState(!passed);
  return (
    <section id={`bloco-${n}`} className={cn("rounded-[26px] bg-white", passed && !open && "opacity-90")}>
      <button onClick={() => setOpen((o) => !o)} className="flex w-full items-center gap-3 p-5 text-left" aria-expanded={open}>
        <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-2xl text-lg font-semibold", passed ? "bg-emerald-500 text-white" : "bg-ink text-white")}>
          {passed ? <Check className="h-5 w-5" /> : n}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold text-ink">
            {n}. {b.title}
          </h3>
          <p className="truncate text-sm text-neutral-500">{passed ? "Respondido: sim, avançou." : b.what}</p>
        </div>
        {!hideFields && fields.length > 0 && (
          <span className="hidden items-center gap-2 text-xs text-neutral-500 sm:flex">
            <span className="h-1.5 w-20 overflow-hidden rounded-full bg-neutral-200">
              <span className="block h-full rounded-full bg-ink" style={{ width: `${pct}%` }} />
            </span>
            {pct}%
          </span>
        )}
        <ChevronRight className={cn("h-4 w-4 shrink-0 text-neutral-400 transition-transform", open && "rotate-90")} />
      </button>
      {open && (
        <div className="space-y-4 px-5 pb-5">
          {!hideFields && <Fields fields={fields} values={values} set={set} sector={sector} contacts={contacts} />}
          {children}
          {footer ?? (
            <Pergunta q={b.question} falta={falta} passed={passed} onPass={onPass} onReopen={onReopen} />
          )}
          {b.docs.some((d) => !d.only || d.only === sector) && (
            <p className="flex flex-wrap items-center gap-1.5 text-xs text-neutral-500">
              <FileText className="h-3.5 w-3.5" /> Documentos deste bloco:
              {b.docs
                .filter((d) => !d.only || d.only === sector)
                .map((d) => (
                  <span key={d.label} className="rounded-lg border border-black/10 px-2 py-0.5">
                    {d.label}
                  </span>
                ))}
            </p>
          )}
        </div>
      )}
    </section>
  );
}

function Pergunta({ q, falta, passed, onPass, onReopen }: { q: string; falta: string[]; passed: boolean; onPass?: () => void; onReopen?: () => void }) {
  return (
    <div className={cn("flex flex-wrap items-center gap-3 rounded-2xl p-3.5", passed ? "bg-emerald-50" : "bg-neutral-100")}>
      <CircleHelp className="h-5 w-5 shrink-0 text-neutral-500" />
      <div className="min-w-0 flex-1 text-sm">
        <p className="font-medium text-ink">{q}</p>
        {!passed && falta.length > 0 && <p className="mt-0.5 text-xs text-rose-600">Falta: {falta.join(" · ")}</p>}
      </div>
      {passed ? (
        onReopen && (
          <Button variant="light" size="sm" className="h-8 px-3" onClick={onReopen}>
            <RotateCcw /> Reabrir
          </Button>
        )
      ) : (
        onPass && (
          <Button variant="dark" size="sm" className="h-8 px-4" disabled={falta.length > 0} onClick={onPass}>
            Sim, avançar <ArrowRight />
          </Button>
        )
      )}
    </div>
  );
}

/* trilha 1→9 com o estado de cada bloco */
function Trilha({ states, onPick }: { states: Partial<Record<BlockNo, "ok" | "now" | "n/a" | number>>; onPick?: (n: BlockNo) => void }) {
  return (
    <ol className="flex gap-1 overflow-x-auto [scrollbar-width:none]">
      {BLOCKS.map((b) => {
        const s = states[b.n];
        return (
          <li key={b.n} className="min-w-[78px] flex-1">
            <button
              onClick={() => onPick?.(b.n)}
              className={cn(
                "w-full rounded-xl px-2 py-1.5 text-left text-[11px] leading-tight transition-colors",
                s === "ok" ? "bg-emerald-500/90 text-white" : s === "now" ? "bg-acid text-ink" : typeof s === "number" && s > 0 ? "bg-white/20 text-white" : "bg-white/5 text-white/45"
              )}
            >
              <span className="block text-sm font-semibold">{b.n}</span>
              <span className="block truncate">{b.title}</span>
              {typeof s === "number" && s > 0 && <span className="block font-semibold">{s}</span>}
            </button>
          </li>
        );
      })}
    </ol>
  );
}
const scrollTo = (n: BlockNo) => document.getElementById(`bloco-${n}`)?.scrollIntoView({ behavior: "smooth", block: "start" });

/* ======================= clientes ======================= */
function ClientesLista({ store }: { store: Stefanini2Store }) {
  const [name, setName] = useState("");
  const [sector, setSector] = useState<Sector>(store.filter === "privado" ? "privado" : "publico");
  const list = store.clients.filter((c) => store.filter === "todos" || c.sector === store.filter);
  const add = () => {
    if (!name.trim()) return;
    const id = store.addClient(name, sector);
    setName("");
    store.setView({ k: "cliente", id });
  };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 rounded-[26px] bg-white p-3 sm:p-4">
        <input value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} placeholder="Novo cliente (bloco 1: start zero)" className={cn(inp, "min-w-[200px] flex-1")} />
        <div className="inline-flex rounded-full bg-neutral-100 p-1">
          {(["publico", "privado"] as Sector[]).map((s) => (
            <button key={s} onClick={() => setSector(s)} className={cn("flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm", sector === s ? "bg-ink text-white" : "text-neutral-600")}>
              <span className={cn("h-2 w-2 rounded-full", SECTOR[s].dot)} />
              {SECTOR[s].label}
            </button>
          ))}
        </div>
        <Button variant="lime" className="h-10 px-5" onClick={add} disabled={!name.trim()}>
          <Plus /> Criar cliente
        </Button>
      </div>

      {list.length === 0 ? (
        <Vazio icon={<Building2 />} title={store.clients.length ? "Nenhum cliente deste tipo" : "Comece pelo bloco 1"} text="Crie um cliente: o CRM guia você pelos 9 blocos do fluxo, do start zero ao contrato." />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {list.map((c) => (
            <ClienteCard key={c.id} store={store} c={c} />
          ))}
        </div>
      )}
    </div>
  );
}

function ClienteCard({ store, c }: { store: Stefanini2Store; c: Client2 }) {
  const at = clientBlock(c);
  const projs = store.projects.filter((p) => p.clientId === c.id);
  const opps = store.opps.filter((o) => o.clientId === c.id);
  const open = opps.filter((o) => !o.final);
  const won = opps.filter((o) => o.final?.kind === "ganha");
  const pipe = open.reduce((s, o) => s + (parseMoney(o.info.valor) ?? 0), 0);
  return (
    <button onClick={() => store.setView({ k: "cliente", id: c.id })} className="rounded-[26px] bg-white p-5 text-left transition-shadow hover:shadow-md">
      <div className="flex items-start gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-ink text-sm font-semibold text-white">{c.name.slice(0, 2).toUpperCase()}</span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold text-ink">{c.name}</p>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            <SectorChip s={c.sector} />
            <span className="text-xs text-neutral-500">{at <= 3 ? `Bloco ${at}: ${blockOf(at as BlockNo).title}` : "Conta conhecida"}</span>
          </div>
        </div>
      </div>
      <div className="mt-4 flex gap-1">
        {([1, 2, 3] as BlockNo[]).map((n) => (
          <span key={n} className={cn("h-1.5 flex-1 rounded-full", c.passed.includes(n) ? "bg-emerald-500" : n === at ? "bg-acid" : "bg-neutral-200")} />
        ))}
      </div>
      <dl className="mt-4 grid grid-cols-4 gap-2 text-center">
        <Kpi label="Contatos" v={store.contacts.filter((x) => x.clientId === c.id).length} />
        <Kpi label="Projetos" v={projs.length} />
        <Kpi label="Oport." v={open.length} />
        <Kpi label="Ganhas" v={won.length} />
      </dl>
      {pipe > 0 && <p className="mt-3 text-xs text-neutral-500">Em aberto: {pipe.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 })}</p>}
    </button>
  );
}
const Kpi = ({ label, v, dark }: { label: string; v: ReactNode; dark?: boolean }) => (
  <div className={cn("rounded-2xl px-2 py-2", dark ? "bg-white/10" : "bg-neutral-100")}>
    <dd className={cn("text-lg font-semibold", dark ? "text-white" : "text-ink")}>{v}</dd>
    <dt className={cn("text-[11px]", dark ? "text-white/60" : "text-neutral-500")}>{label}</dt>
  </div>
);

function Vazio({ icon, title, text }: { icon: ReactNode; title: string; text: string }) {
  return (
    <div className="grid place-items-center rounded-[26px] bg-white px-6 py-12 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-neutral-100 text-neutral-500 [&_svg]:h-6 [&_svg]:w-6">{icon}</span>
      <p className="mt-3 font-semibold text-ink">{title}</p>
      <p className="mt-1 max-w-md text-sm text-neutral-500">{text}</p>
    </div>
  );
}

function Migalhas({ items }: { items: { label: string; go?: () => void }[] }) {
  return (
    <nav className="flex flex-wrap items-center gap-1 text-sm text-neutral-500">
      <button onClick={items[0].go} className="mr-1 grid h-8 w-8 place-items-center rounded-full bg-white text-ink hover:bg-neutral-100" aria-label="Voltar">
        <ChevronLeft className="h-4 w-4" />
      </button>
      {items.map((it, i) => (
        <span key={i} className="flex items-center gap-1">
          {i > 0 && <ChevronRight className="h-3.5 w-3.5" />}
          {it.go ? (
            <button onClick={it.go} className="hover:text-ink hover:underline">
              {it.label}
            </button>
          ) : (
            <span className="font-medium text-ink">{it.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}

/* ----------------------- página do cliente (blocos 1–3 + projetos e oportunidades) ----------------------- */
function ClientePagina({ store, id }: { store: Stefanini2Store; id: number }) {
  const c = store.clients.find((x) => x.id === id);
  const [newProj, setNewProj] = useState("");
  const [newOpp, setNewOpp] = useState("");
  if (!c) return <Vazio icon={<Building2 />} title="Cliente não encontrado" text="Ele pode ter sido apagado." />;
  const contacts = store.contacts.filter((x) => x.clientId === c.id);
  const projs = store.projects.filter((p) => p.clientId === c.id);
  const opps = store.opps.filter((o) => o.clientId === c.id);
  const set = (k: string, v: string) => store.saveClient({ ...c, info: { ...c.info, [k]: v } });
  const pass = (n: BlockNo) => store.saveClient({ ...c, passed: [...new Set([...c.passed, n])] });
  const reopen = (n: BlockNo) => store.saveClient({ ...c, passed: c.passed.filter((x) => x !== n) });
  const at = clientBlock(c);
  const states: Partial<Record<BlockNo, "ok" | "now" | number>> = {
    1: c.passed.includes(1) ? "ok" : at === 1 ? "now" : 0,
    2: c.passed.includes(2) ? "ok" : at === 2 ? "now" : 0,
    3: c.passed.includes(3) ? "ok" : at === 3 ? "now" : 0,
    4: projs.filter((p) => projectBlock(p) === 4).length,
    5: projs.filter((p) => projectBlock(p) === 5).length,
    6: opps.filter((o) => !o.final && o.stage === 6).length,
    7: opps.filter((o) => !o.final && o.stage === 7).length,
    8: opps.filter((o) => !o.final && o.stage === 8).length,
    9: opps.filter((o) => o.final?.kind === "ganha" && !o.handoverDone).length,
  };
  const temDecisor = contacts.some((x) => x.role === "Decisor");

  return (
    <div className="space-y-4">
      <Migalhas items={[{ label: "Clientes", go: () => store.setView({ k: "clientes" }) }, { label: c.name }]} />

      <header className="rounded-[26px] bg-ink p-5 text-white sm:p-6">
        <div className="flex flex-wrap items-start gap-3">
          <div className="min-w-0 flex-1 basis-full sm:basis-0">
            <input
              value={c.name}
              onChange={(e) => store.saveClient({ ...c, name: e.target.value })}
              aria-label="Nome do cliente"
              className="w-full bg-transparent text-2xl font-semibold outline-none sm:text-3xl"
            />
            <p className="mt-1 line-clamp-2 text-sm text-white/65">{c.info.faz || "Comece pelo bloco 1: o que o cliente faz?"}</p>
          </div>
          <div className="inline-flex rounded-full bg-white/10 p-1">
            {(["publico", "privado"] as Sector[]).map((s) => (
              <button key={s} onClick={() => store.saveClient({ ...c, sector: s })} className={cn("flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm", c.sector === s ? "bg-white text-ink" : "text-white/70")}>
                <span className={cn("h-2 w-2 rounded-full", SECTOR[s].dot)} />
                {SECTOR[s].label}
              </button>
            ))}
          </div>
          <Button
            variant="light"
            size="sm"
            className="h-9 bg-white/10 px-3 text-white hover:bg-white/20"
            onClick={() => window.confirm(`Apagar ${c.name} com contatos, projetos e oportunidades?`) && (store.removeClient(c.id), store.setView({ k: "clientes" }))}
            aria-label="Apagar cliente"
          >
            <Trash2 />
          </Button>
        </div>
        <div className="mt-5">
          <Trilha states={states} onPick={(n) => (n <= 3 ? scrollTo(n) : document.getElementById(n <= 5 ? "projetos" : "oportunidades")?.scrollIntoView({ behavior: "smooth" }))} />
        </div>
      </header>

      <p className="px-1 text-xs font-semibold uppercase tracking-[0.18em] text-neutral-500">Fase 1 · Conhecer a conta</p>
      <BlocoSecao n={1} sector={c.sector} values={c.info} set={set} passed={c.passed.includes(1)} onPass={() => pass(1)} onReopen={() => reopen(1)} />
      <BlocoSecao n={2} sector={c.sector} values={c.info} set={set} passed={c.passed.includes(2)} onPass={() => pass(2)} onReopen={() => reopen(2)}>
        <Contratacoes c={c} save={store.saveClient} />
      </BlocoSecao>
      <BlocoSecao
        n={3}
        sector={c.sector}
        values={c.info}
        set={set}
        passed={c.passed.includes(3)}
        onPass={() => pass(3)}
        onReopen={() => reopen(3)}
        extraMissing={temDecisor ? [] : ["um contato com papel Decisor"]}
      >
        <Contatos store={store} clientId={c.id} contacts={contacts} />
      </BlocoSecao>

      <p className="px-1 pt-2 text-xs font-semibold uppercase tracking-[0.18em] text-neutral-500">Fase 2 e 3 · Projetos e oportunidades</p>
      <div className="grid gap-4 lg:grid-cols-2">
        <section id="projetos" className="rounded-[26px] bg-white p-5">
          <h3 className="font-semibold text-ink">Projetos · blocos 4 e 5</h3>
          <p className="text-sm text-neutral-500">O que o cliente quer fazer. Na qualificação decide-se se vira oportunidade.</p>
          <div className="mt-3 flex gap-2">
            <input value={newProj} onChange={(e) => setNewProj(e.target.value)} placeholder="Nome do projeto" className={inp} onKeyDown={(e) => e.key === "Enter" && newProj.trim() && (store.setView({ k: "projeto", id: store.addProject(c.id, newProj) }), setNewProj(""))} />
            <Button variant="dark" className="h-10 shrink-0 px-4" disabled={!newProj.trim()} onClick={() => (store.setView({ k: "projeto", id: store.addProject(c.id, newProj) }), setNewProj(""))}>
              <Plus /> Projeto
            </Button>
          </div>
          <ul className="mt-3 space-y-2">
            {projs.map((p) => (
              <ProjetoLinha key={p.id} p={p} opps={store.opps} onOpen={() => store.setView({ k: "projeto", id: p.id })} />
            ))}
            {!projs.length && <li className="text-sm text-neutral-400">Nenhum projeto ainda.</li>}
          </ul>
        </section>
        <section id="oportunidades" className="rounded-[26px] bg-white p-5">
          <h3 className="font-semibold text-ink">Oportunidades · blocos 6 a 9</h3>
          <p className="text-sm text-neutral-500">Nascem de um projeto qualificado ou direto do cliente.</p>
          <div className="mt-3 flex gap-2">
            <input value={newOpp} onChange={(e) => setNewOpp(e.target.value)} placeholder="Oportunidade direta do cliente" className={inp} onKeyDown={(e) => e.key === "Enter" && newOpp.trim() && (store.setView({ k: "opp", id: store.addOpp(c.id, newOpp) }), setNewOpp(""))} />
            <Button variant="dark" className="h-10 shrink-0 px-4" disabled={!newOpp.trim()} onClick={() => (store.setView({ k: "opp", id: store.addOpp(c.id, newOpp) }), setNewOpp(""))}>
              <Plus /> Oportunidade
            </Button>
          </div>
          <ul className="mt-3 space-y-2">
            {opps.map((o) => (
              <OppLinha key={o.id} o={o} project={store.projects.find((p) => p.id === o.projectId)} onOpen={() => store.setView({ k: "opp", id: o.id })} />
            ))}
            {!opps.length && <li className="text-sm text-neutral-400">Nenhuma oportunidade ainda.</li>}
          </ul>
        </section>
      </div>
    </div>
  );
}

function ProjetoLinha({ p, opps, onOpen }: { p: Project2; opps: Opp2[]; onOpen: () => void }) {
  const st = projectBlock(p);
  const n = opps.filter((o) => o.projectId === p.id).length;
  return (
    <li>
      <button onClick={onOpen} className="flex w-full items-center gap-3 rounded-2xl bg-neutral-50 px-3 py-2.5 text-left hover:bg-neutral-100">
        <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink">{p.name || "Sem nome"}</span>
        <span
          className={cn(
            "shrink-0 rounded-full px-2 py-0.5 text-[11px]",
            st === "vira" ? "bg-emerald-100 text-emerald-800" : st === "nao" ? "bg-rose-100 text-rose-800" : "bg-neutral-200 text-neutral-700"
          )}
        >
          {st === 4 ? "4 · Definindo" : st === 5 ? "5 · Qualificando" : st === "vira" ? `Virou oportunidade${n > 1 ? ` (${n})` : ""}` : "Não virou"}
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-neutral-400" />
      </button>
    </li>
  );
}

function OppLinha({ o, project, onOpen, client }: { o: Opp2; project?: Project2; onOpen: () => void; client?: Client2 }) {
  return (
    <li>
      <button onClick={onOpen} className="flex w-full items-center gap-3 rounded-2xl bg-neutral-50 px-3 py-2.5 text-left hover:bg-neutral-100">
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium text-ink">{o.title || "Sem título"}</span>
          <span className="block truncate text-xs text-neutral-500">
            {client ? `${client.name} · ` : ""}
            {project ? `do projeto ${project.name}` : "direta do cliente"}
            {o.info.valor ? ` · ${fmtMoney(o.info.valor)}` : ""}
          </span>
        </span>
        <OppStatus o={o} />
        <ChevronRight className="h-4 w-4 shrink-0 text-neutral-400" />
      </button>
    </li>
  );
}
const OppStatus = ({ o }: { o: Opp2 }) =>
  o.final && !(o.final.kind === "ganha" && !o.handoverDone) ? (
    <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[11px]", FINALS[o.final.kind].cls)}>{FINALS[o.final.kind].label}</span>
  ) : (
    <span className="shrink-0 rounded-full bg-acid px-2 py-0.5 text-[11px] text-ink">
      {o.stage} · {blockOf(o.stage).title}
    </span>
  );

/* bloco 2: contratações antigas */
function Contratacoes({ c, save }: { c: Client2; save: (c: Client2) => void }) {
  const upd = (id: number, k: keyof PastContract, v: string) => save({ ...c, contracts: c.contracts.map((x) => (x.id === id ? { ...x, [k]: v } : x)) });
  const add = () =>
    save({ ...c, contracts: [...c.contracts, { id: c.contracts.reduce((m, x) => Math.max(m, x.id), 0) + 1, objeto: "", fornecedor: "", valor: "", ano: "", vigencia: "", fonte: "" }] });
  const total = c.contracts.reduce((s, x) => s + (parseMoney(x.valor) ?? 0), 0);
  return (
    <div className="rounded-2xl border border-black/10 p-3">
      <div className="flex items-center gap-2">
        <h4 className="text-sm font-semibold text-ink">Contratações antigas</h4>
        <span className="text-xs text-neutral-500">
          {c.contracts.length} registro(s){total ? ` · ${total.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 })}` : ""}
        </span>
        <Button variant="light" size="sm" className="ml-auto h-8 px-3" onClick={add}>
          <Plus /> Contratação
        </Button>
      </div>
      {c.contracts.length > 0 && (
        <div className="mt-3 space-y-2">
          {c.contracts.map((x) => (
            <div key={x.id} className="grid gap-2 rounded-xl bg-neutral-50 p-2 sm:grid-cols-[2fr_1.3fr_1fr_.6fr_1fr_auto]">
              <input className={inp} placeholder="Objeto" value={x.objeto} onChange={(e) => upd(x.id, "objeto", e.target.value)} />
              <input className={inp} placeholder="Fornecedor" value={x.fornecedor} onChange={(e) => upd(x.id, "fornecedor", e.target.value)} />
              <input className={inp} placeholder="Valor" value={x.valor} onChange={(e) => upd(x.id, "valor", e.target.value)} onBlur={() => parseMoney(x.valor) != null && upd(x.id, "valor", fmtMoney(x.valor))} />
              <input className={inp} placeholder="Ano" value={x.ano} onChange={(e) => upd(x.id, "ano", e.target.value)} />
              <input className={inp} placeholder={c.sector === "publico" ? "Fonte (PNCP, contrato nº)" : "Fonte"} value={x.fonte} onChange={(e) => upd(x.id, "fonte", e.target.value)} />
              <button onClick={() => save({ ...c, contracts: c.contracts.filter((y) => y.id !== x.id) })} className="grid h-10 w-10 place-items-center rounded-xl text-neutral-400 hover:bg-rose-50 hover:text-rose-600" aria-label="Remover contratação">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* bloco 3: contatos e organograma */
function Contatos({ store, clientId, contacts }: { store: Stefanini2Store; clientId: number; contacts: Contact2[] }) {
  const [edit, setEdit] = useState<number | null>(null);
  const roots = contacts.filter((c) => !c.reportsTo || !contacts.some((x) => x.id === c.reportsTo));
  const Node = ({ c, depth }: { c: Contact2; depth: number }): ReactNode => {
    const kids = contacts.filter((x) => x.reportsTo === c.id);
    return (
      <li>
        <button onClick={() => setEdit(edit === c.id ? null : c.id)} className={cn("flex w-full items-center gap-2 rounded-xl px-2 py-1.5 text-left text-sm hover:bg-neutral-100", edit === c.id && "bg-neutral-100")} style={{ paddingLeft: 8 + depth * 18 }}>
          {depth > 0 && <span className="text-neutral-300">└</span>}
          <span className="font-medium text-ink">{c.name || "Sem nome"}</span>
          <span className="truncate text-neutral-500">{c.cargo}</span>
          {c.role && <span className={cn("ml-auto shrink-0 rounded-full px-2 py-0.5 text-[11px]", c.role === "Decisor" ? "bg-acid text-ink" : c.role === "Bloqueador" ? "bg-rose-100 text-rose-700" : "bg-neutral-200 text-neutral-700")}>{c.role}</span>}
        </button>
        {edit === c.id && <ContatoForm store={store} c={c} contacts={contacts} onDone={() => setEdit(null)} />}
        {kids.length > 0 && (
          <ul>
            {kids.map((k) => (
              <Node key={k.id} c={k} depth={depth + 1} />
            ))}
          </ul>
        )}
      </li>
    );
  };
  return (
    <div className="rounded-2xl border border-black/10 p-3">
      <div className="flex items-center gap-2">
        <Users className="h-4 w-4 text-neutral-500" />
        <h4 className="text-sm font-semibold text-ink">Contatos e organograma</h4>
        <span className="text-xs text-neutral-500">{contacts.length}</span>
        <Button variant="light" size="sm" className="ml-auto h-8 px-3" onClick={() => setEdit(store.addContact(clientId))}>
          <Plus /> Contato
        </Button>
      </div>
      {contacts.length ? (
        <ul className="mt-2 space-y-0.5">
          {roots.map((c) => (
            <Node key={c.id} c={c} depth={0} />
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-neutral-400">Cadastre as pessoas que trabalham no cliente. Use "Responde a" para montar o organograma.</p>
      )}
    </div>
  );
}

function ContatoForm({ store, c, contacts, onDone }: { store: Stefanini2Store; c: Contact2; contacts: Contact2[]; onDone: () => void }) {
  const set = (k: keyof Contact2, v: string | number | undefined) => store.saveContact({ ...c, [k]: v });
  /* não deixa responder a si mesmo nem a alguém que está abaixo dele */
  const below = useMemo(() => {
    const s = new Set<number>([c.id]);
    let grew = true;
    while (grew) {
      grew = false;
      for (const x of contacts) if (x.reportsTo && s.has(x.reportsTo) && !s.has(x.id)) (s.add(x.id), (grew = true));
    }
    return s;
  }, [c.id, contacts]);
  return (
    <div className="my-2 grid gap-2 rounded-2xl bg-neutral-50 p-3 sm:grid-cols-2">
      <input className={inp} placeholder="Nome" value={c.name} onChange={(e) => set("name", e.target.value)} autoFocus={!c.name} />
      <input className={inp} placeholder="Cargo" value={c.cargo} onChange={(e) => set("cargo", e.target.value)} />
      <input className={inp} placeholder="Área / diretoria" value={c.area} onChange={(e) => set("area", e.target.value)} />
      <select className={inp} value={c.role} onChange={(e) => set("role", e.target.value)}>
        <option value="">Papel na decisão…</option>
        {ROLES.map((r) => (
          <option key={r}>{r}</option>
        ))}
      </select>
      <select className={inp} value={c.reportsTo ?? ""} onChange={(e) => set("reportsTo", e.target.value ? Number(e.target.value) : undefined)}>
        <option value="">Responde a… (topo do organograma)</option>
        {contacts
          .filter((x) => !below.has(x.id))
          .map((x) => (
            <option key={x.id} value={x.id}>
              {x.name || "Sem nome"}
              {x.cargo ? ` · ${x.cargo}` : ""}
            </option>
          ))}
      </select>
      <input className={inp} placeholder="E-mail" value={c.email} onChange={(e) => set("email", e.target.value)} />
      <input className={inp} placeholder="Telefone" value={c.phone} onChange={(e) => set("phone", e.target.value)} />
      <input className={inp} placeholder="Observações" value={c.notes} onChange={(e) => set("notes", e.target.value)} />
      <div className="flex gap-2 sm:col-span-2">
        <Button variant="dark" size="sm" className="h-8 px-4" onClick={onDone}>
          Pronto
        </Button>
        <Button variant="light" size="sm" className="ml-auto h-8 px-3 text-rose-600" onClick={() => window.confirm("Apagar este contato?") && store.removeContact(c.id)}>
          <Trash2 /> Apagar
        </Button>
      </div>
    </div>
  );
}

/* ----------------------- página do projeto (blocos 4 e 5) ----------------------- */
function ProjetoPagina({ store, id }: { store: Stefanini2Store; id: number }) {
  const p = store.projects.find((x) => x.id === id);
  const c = p && store.clients.find((x) => x.id === p.clientId);
  const [motivo, setMotivo] = useState("");
  if (!p || !c) return <Vazio icon={<Building2 />} title="Projeto não encontrado" text="Ele pode ter sido apagado." />;
  const contacts = store.contacts.filter((x) => x.clientId === c.id);
  const set = (k: string, v: string) => store.saveProject({ ...p, info: { ...p.info, [k]: v } });
  const opps = store.opps.filter((o) => o.projectId === p.id);
  const st = projectBlock(p);
  const checks = visibleFields(blockOf(5), c.sector).filter((f) => f.kind === "check");
  const ok = checks.filter((f) => p.info[f.key] === "true").length;

  const decide = (vira: boolean) => {
    if (!vira && !motivo.trim()) return;
    store.saveProject({ ...p, qualified: { vira, motivo: motivo.trim() || `${ok}/${checks.length} critérios atendidos`, at: today() } });
    if (vira) store.setView({ k: "opp", id: store.addOpp(c.id, p.name, p.id) });
  };

  return (
    <div className="space-y-4">
      <Migalhas items={[{ label: "Clientes", go: () => store.setView({ k: "clientes" }) }, { label: c.name, go: () => store.setView({ k: "cliente", id: c.id }) }, { label: p.name || "Projeto" }]} />
      <header className="rounded-[26px] bg-ink p-5 text-white sm:p-6">
        <div className="flex flex-wrap items-start gap-3">
          <div className="min-w-0 flex-1 basis-full sm:basis-0">
            <p className="flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-white/60">
              Projeto de {c.name} <SectorChip s={c.sector} />
            </p>
            <input value={p.name} onChange={(e) => store.saveProject({ ...p, name: e.target.value })} aria-label="Nome do projeto" className="mt-1 w-full bg-transparent text-2xl font-semibold outline-none sm:text-3xl" />
            <p className="mt-1 line-clamp-2 text-sm text-white/65">{p.info.oQue || "Bloco 4: o que é o projeto?"}</p>
          </div>
          <Button
            variant="light"
            size="sm"
            className="h-9 bg-white/10 px-3 text-white hover:bg-white/20"
            aria-label="Apagar projeto"
            onClick={() => window.confirm("Apagar este projeto? As oportunidades dele continuam, ligadas só ao cliente.") && (store.removeProject(p.id), store.setView({ k: "cliente", id: c.id }))}
          >
            <Trash2 />
          </Button>
        </div>
        <dl className="mt-5 grid grid-cols-3 gap-2 text-center">
          <Kpi dark label="Orçamento" v={p.info.orcamento ? fmtMoney(p.info.orcamento) : "—"} />
          <Kpi dark label="Prazo" v={p.info.prazo || "—"} />
          <Kpi dark label="Critérios" v={`${ok}/${checks.length}`} />
        </dl>
      </header>

      <BlocoSecao
        n={4}
        sector={c.sector}
        values={p.info}
        set={set}
        contacts={contacts}
        passed={p.passed.includes(4)}
        onPass={() => store.saveProject({ ...p, passed: [...new Set([...p.passed, 4 as BlockNo])] })}
        onReopen={p.qualified ? undefined : () => store.saveProject({ ...p, passed: p.passed.filter((x) => x !== 4) })}
      >
        <div>
          <p className="mb-1 text-xs font-medium text-neutral-600">Pessoas do cliente envolvidas</p>
          <div className="flex flex-wrap gap-1.5">
            {contacts.map((x) => {
              const on = p.contactIds.includes(x.id);
              return (
                <button
                  key={x.id}
                  onClick={() => store.saveProject({ ...p, contactIds: on ? p.contactIds.filter((y) => y !== x.id) : [...p.contactIds, x.id] })}
                  className={cn("rounded-full px-3 py-1 text-xs", on ? "bg-ink text-white" : "bg-neutral-100 text-neutral-600")}
                >
                  {x.name || "Sem nome"}
                  {x.role ? ` · ${x.role}` : ""}
                </button>
              );
            })}
            {!contacts.length && <span className="text-xs text-neutral-400">Cadastre contatos no bloco 3 do cliente.</span>}
          </div>
        </div>
      </BlocoSecao>

      {(st !== 4 || p.qualified) && (
        <BlocoSecao
          n={5}
          sector={c.sector}
          values={p.info}
          set={set}
          passed={!!p.qualified}
          footer={
            p.qualified ? (
              <div className={cn("flex flex-wrap items-center gap-3 rounded-2xl p-3.5 text-sm", p.qualified.vira ? "bg-emerald-50" : "bg-rose-50")}>
                <p className="min-w-0 flex-1">
                  <b>{p.qualified.vira ? "Virou oportunidade" : "Não virou oportunidade"}</b> em {fmtDay(p.qualified.at)}
                  <span className="block text-neutral-600">Motivo: {p.qualified.motivo}</span>
                </p>
                <Button variant="light" size="sm" className="h-8 px-3" onClick={() => store.saveProject({ ...p, qualified: undefined })}>
                  <RotateCcw /> Rever decisão
                </Button>
              </div>
            ) : (
              <div className="space-y-3 rounded-2xl bg-neutral-100 p-3.5">
                <p className="flex items-center gap-2 text-sm font-medium text-ink">
                  <CircleHelp className="h-5 w-5 text-neutral-500" /> {blockOf(5).question}
                </p>
                <p className="text-xs text-neutral-500">
                  {ok} de {checks.length} critérios atendidos.
                </p>
                <input value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Motivo da decisão (obrigatório se não virar)" className={inp} />
                <div className="flex flex-wrap gap-2">
                  <Button variant="dark" size="sm" className="h-9 px-4" onClick={() => decide(true)}>
                    <Check /> Sim, vira oportunidade
                  </Button>
                  <Button variant="light" size="sm" className="h-9 px-4" disabled={!motivo.trim()} onClick={() => decide(false)}>
                    Não vira
                  </Button>
                </div>
              </div>
            )
          }
        />
      )}

      {opps.length > 0 && (
        <section className="rounded-[26px] bg-white p-5">
          <h3 className="font-semibold text-ink">Oportunidades deste projeto</h3>
          <ul className="mt-3 space-y-2">
            {opps.map((o) => (
              <OppLinha key={o.id} o={o} project={p} onOpen={() => store.setView({ k: "opp", id: o.id })} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/* ----------------------- página da oportunidade (blocos 6 a 9 + finais) ----------------------- */
function OppPagina({ store, id }: { store: Stefanini2Store; id: number }) {
  const o = store.opps.find((x) => x.id === id);
  const c = o && store.clients.find((x) => x.id === o.clientId);
  if (!o || !c) return <Vazio icon={<Building2 />} title="Oportunidade não encontrada" text="Ela pode ter sido apagada." />;
  const p = store.projects.find((x) => x.id === o.projectId);
  const projs = store.projects.filter((x) => x.clientId === c.id);
  const set = (k: string, v: string) => store.saveOpp({ ...o, info: { ...o.info, [k]: v } });
  const log = (text: string, patch: Partial<Opp2>) => store.saveOpp({ ...o, ...patch, log: [...o.log, { at: today(), text }] });
  const advance = (to: 7 | 8 | 9) => log(`Avançou para o bloco ${to}: ${blockOf(to).title}`, { stage: to });
  const closed = !!o.final && !(o.final.kind === "ganha");

  return (
    <div className="space-y-4">
      <Migalhas
        items={[
          { label: "Clientes", go: () => store.setView({ k: "clientes" }) },
          { label: c.name, go: () => store.setView({ k: "cliente", id: c.id }) },
          ...(p ? [{ label: p.name, go: () => store.setView({ k: "projeto", id: p.id }) }] : []),
          { label: o.title || "Oportunidade" },
        ]}
      />
      <header className="rounded-[26px] bg-ink p-5 text-white sm:p-6">
        <div className="flex flex-wrap items-start gap-3">
          <div className="min-w-0 flex-1 basis-full sm:basis-0">
            <p className="flex flex-wrap items-center gap-2 text-xs uppercase tracking-[0.18em] text-white/60">
              Oportunidade · {c.name} <SectorChip s={c.sector} />
            </p>
            <input value={o.title} onChange={(e) => store.saveOpp({ ...o, title: e.target.value })} aria-label="Título da oportunidade" className="mt-1 w-full bg-transparent text-2xl font-semibold outline-none sm:text-3xl" />
            <label className="mt-2 flex flex-wrap items-center gap-2 text-sm text-white/70">
              Origem:
              <select
                value={o.projectId ?? ""}
                onChange={(e) => store.saveOpp({ ...o, projectId: e.target.value ? Number(e.target.value) : undefined })}
                className="rounded-full bg-white/10 px-3 py-1 text-sm text-white outline-none [&>option]:text-ink"
              >
                <option value="">Direto do cliente (sem projeto)</option>
                {projs.map((x) => (
                  <option key={x.id} value={x.id}>
                    Projeto: {x.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <OppStatus o={o} />
          <Button
            variant="light"
            size="sm"
            className="h-9 bg-white/10 px-3 text-white hover:bg-white/20"
            aria-label="Apagar oportunidade"
            onClick={() => window.confirm("Apagar esta oportunidade?") && (store.removeOpp(o.id), store.setView({ k: "cliente", id: c.id }))}
          >
            <Trash2 />
          </Button>
        </div>
        <dl className="mt-5 grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
          <Kpi dark label="Valor estimado" v={o.info.valor ? fmtMoney(o.info.valor) : "—"} />
          <Kpi dark label="Preço proposto" v={o.info.preco ? fmtMoney(o.info.preco) : "—"} />
          <Kpi dark label={c.sector === "publico" ? "Sessão" : "Entrega"} v={fmtDay(c.sector === "publico" ? o.info.sessao : o.info.entrega) || "—"} />
          <Kpi dark label="Fechamento prev." v={fmtDay(o.info.fechamentoPrevisto) || "—"} />
        </dl>
      </header>

      <BlocoSecao n={6} sector={c.sector} values={o.info} set={set} passed={o.stage > 6 || !!o.final} onPass={() => advance(7)} onReopen={o.final ? undefined : () => log("Voltou para o bloco 6", { stage: 6 })} />
      {(o.stage >= 7 || o.final) && (
        <BlocoSecao n={7} sector={c.sector} values={o.info} set={set} passed={o.stage > 7 || !!o.final} onPass={() => advance(8)} onReopen={o.final ? undefined : () => log("Voltou para o bloco 7", { stage: 7 })} />
      )}
      {(o.stage >= 8 || o.final) && (
        <BlocoSecao n={8} sector={c.sector} values={o.info} set={set} passed={!!o.final} footer={<Desfecho o={o} log={log} />} />
      )}
      {o.final?.kind === "ganha" && (
        <BlocoSecao
          n={9}
          sector={c.sector}
          values={o.info}
          set={set}
          passed={!!o.handoverDone}
          onPass={() => log("Handover concluído: passou para a execução", { handoverDone: true })}
          onReopen={() => log("Handover reaberto", { handoverDone: false })}
        />
      )}
      {!o.final && o.stage < 8 && (
        <div className="rounded-[26px] bg-white p-5">
          <h3 className="font-semibold text-ink">Encerrar antes do fechamento</h3>
          <p className="text-sm text-neutral-500">Uma oportunidade pode terminar em qualquer bloco. O motivo é obrigatório.</p>
          <div className="mt-3">
            <Desfecho o={o} log={log} early />
          </div>
        </div>
      )}

      <section className="rounded-[26px] bg-white p-5">
        <h3 className="font-semibold text-ink">Histórico</h3>
        <ol className="mt-3 space-y-2 border-l border-neutral-200 pl-4">
          {[...o.log].reverse().map((l, i) => (
            <li key={i} className="relative text-sm">
              <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-ink" />
              <span className="text-neutral-500">{fmtDay(l.at)} · </span>
              {l.text}
            </li>
          ))}
        </ol>
      </section>
      {closed && <p className="px-1 text-xs text-neutral-500">Oportunidade encerrada. Use “Rever decisão” no bloco 8 para reabrir.</p>}
    </div>
  );
}

/** decisão final: ganha, perdida, adiada/sem verba ou cancelada, sempre com motivo */
function Desfecho({ o, log, early }: { o: Opp2; log: (t: string, p: Partial<Opp2>) => void; early?: boolean }) {
  const [kind, setKind] = useState<Final | "">("");
  const [motivo, setMotivo] = useState("");
  const [detalhe, setDetalhe] = useState("");
  if (o.final)
    return (
      <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-neutral-100 p-3.5 text-sm">
        <div className="min-w-0 flex-1">
          <p>
            <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", FINALS[o.final.kind].cls)}>{FINALS[o.final.kind].label}</span> em {fmtDay(o.final.at)}
          </p>
          <p className="text-neutral-700">
            Motivo: {o.final.motivo}
            {o.final.detalhe ? ` · ${o.final.detalhe}` : ""}
          </p>
        </div>
        <Button variant="light" size="sm" className="h-8 px-3" onClick={() => log("Decisão final reaberta", { final: undefined, handoverDone: false, stage: o.stage })}>
          <RotateCcw /> Rever decisão
        </Button>
      </div>
    );
  const kinds = (Object.keys(FINALS) as Final[]).filter((k) => !early || k !== "ganha");
  const ok = kind && motivo.trim();
  return (
    <div className="space-y-3 rounded-2xl bg-neutral-100 p-3.5">
      {!early && (
        <p className="flex items-center gap-2 text-sm font-medium text-ink">
          <CircleHelp className="h-5 w-5 text-neutral-500" /> {blockOf(8).question}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {kinds.map((k) => (
          <button
            key={k}
            onClick={() => (setKind(k), setMotivo(""))}
            className={cn("rounded-full px-3 py-1.5 text-sm transition", kind === k ? cn(FINALS[k].cls, "ring-2 ring-ink") : "bg-white text-neutral-600")}
          >
            {FINALS[k].label}
          </button>
        ))}
      </div>
      {kind && (
        <>
          <div className="flex flex-wrap gap-1.5">
            {FINALS[kind].reasons.map((r) => (
              <button key={r} onClick={() => setMotivo(r)} className={cn("rounded-full px-2.5 py-1 text-xs", motivo === r ? "bg-ink text-white" : "bg-white text-neutral-600")}>
                {r}
              </button>
            ))}
          </div>
          <input value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Motivo (obrigatório)" className={inp} />
          <input value={detalhe} onChange={(e) => setDetalhe(e.target.value)} placeholder="Detalhes / aprendizado (opcional)" className={inp} />
          <Button
            variant="dark"
            size="sm"
            className="h-9 px-4"
            disabled={!ok}
            onClick={() =>
              kind &&
              log(`${FINALS[kind].label}: ${motivo.trim()}`, {
                final: { kind, motivo: motivo.trim(), detalhe: detalhe.trim(), at: today() },
                stage: kind === "ganha" ? 9 : o.stage,
              })
            }
          >
            {kind === "ganha" ? (
              <>
                Registrar e seguir para o contrato <ArrowRight />
              </>
            ) : (
              "Registrar desfecho"
            )}
          </Button>
        </>
      )}
    </div>
  );
}

/* ======================= pipeline (o fluxo inteiro, por bloco) ======================= */
function Pipeline({ store }: { store: Stefanini2Store }) {
  const f = store.filter;
  const clientOk = (id: number) => {
    const c = store.clients.find((x) => x.id === id);
    return !!c && (f === "todos" || c.sector === f);
  };
  const name = (id: number) => store.clients.find((x) => x.id === id)?.name ?? "";
  type Card = { key: string; title: string; sub: string; val?: string; go: () => void; tag?: ReactNode };
  const cols: { n: BlockNo | "fim"; title: string; cards: Card[] }[] = BLOCKS.map((b) => ({ n: b.n, title: b.title, cards: [] as Card[] }));
  const fim: Card[] = [];

  for (const c of store.clients) {
    if (!clientOk(c.id)) continue;
    const at = clientBlock(c);
    if (at <= 3) cols[at - 1].cards.push({ key: `c${c.id}`, title: c.name, sub: SECTOR[c.sector].label, go: () => store.setView({ k: "cliente", id: c.id }) });
  }
  for (const p of store.projects) {
    if (!clientOk(p.clientId)) continue;
    const st = projectBlock(p);
    const card: Card = { key: `p${p.id}`, title: p.name, sub: name(p.clientId), val: p.info.orcamento, go: () => store.setView({ k: "projeto", id: p.id }) };
    if (st === 4 || st === 5) cols[st - 1].cards.push(card);
    else if (st === "nao") fim.push({ ...card, tag: <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] text-rose-800">Projeto não virou</span> });
  }
  for (const o of store.opps) {
    if (!clientOk(o.clientId)) continue;
    const card: Card = { key: `o${o.id}`, title: o.title, sub: name(o.clientId), val: o.info.preco || o.info.valor, go: () => store.setView({ k: "opp", id: o.id }) };
    if (!o.final) cols[o.stage - 1].cards.push(card);
    else if (o.final.kind === "ganha" && !o.handoverDone) cols[8].cards.push(card);
    else fim.push({ ...card, tag: <span className={cn("rounded-full px-2 py-0.5 text-[10px]", FINALS[o.final.kind].cls)}>{FINALS[o.final.kind].label}</span> });
  }
  const all = [...cols, { n: "fim" as const, title: "Finais", cards: fim }];
  const sum = (cs: Card[]) => cs.reduce((s, x) => s + (parseMoney(x.val) ?? 0), 0);

  if (!store.clients.length) return <Vazio icon={<KanbanSquare />} title="Pipeline vazio" text="Crie um cliente na aba Clientes: ele aparece aqui no bloco em que está." />;
  return (
    <div className="space-y-3">
      <div className="flex gap-3 overflow-x-auto pb-2 [scrollbar-width:thin]">
        {all.map((col) => {
          const ph = col.n === "fim" ? null : PHASES.find((p) => p.blocks.includes(col.n as BlockNo))!;
          const total = sum(col.cards);
          return (
            <section key={String(col.n)} className={cn("flex w-[220px] shrink-0 flex-col rounded-[22px] p-2.5", col.n === "fim" ? "bg-ink text-white" : col.n === 5 ? "bg-acid/40" : "bg-white")}>
              <header className="px-1.5 pb-2">
                <p className={cn("text-[10px] uppercase tracking-[0.16em]", col.n === "fim" ? "text-white/50" : "text-neutral-400")}>{ph ? `Fase ${ph.n}` : "Desfechos"}</p>
                <h3 className="flex items-center gap-2 font-semibold">
                  {col.n !== "fim" && <span className="text-neutral-400">{col.n}</span>}
                  {col.title}
                  <span className={cn("ml-auto text-xs font-normal", col.n === "fim" ? "text-white/60" : "text-neutral-500")}>{col.cards.length}</span>
                </h3>
                {total > 0 && <p className={cn("text-xs", col.n === "fim" ? "text-white/60" : "text-neutral-500")}>{total.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 })}</p>}
              </header>
              <div className="flex-1 space-y-2">
                {col.cards.map((k) => (
                  <button key={k.key} onClick={k.go} className={cn("w-full rounded-2xl p-3 text-left text-sm transition hover:shadow-md", col.n === "fim" ? "bg-white/10 hover:bg-white/15" : "bg-neutral-50")}>
                    <span className="block truncate font-medium">{k.title || "Sem título"}</span>
                    <span className={cn("block truncate text-xs", col.n === "fim" ? "text-white/60" : "text-neutral-500")}>{k.sub}</span>
                    {k.val && <span className="mt-1 block text-xs font-medium">{fmtMoney(k.val)}</span>}
                    {k.tag && <span className="mt-1.5 block">{k.tag}</span>}
                  </button>
                ))}
                {!col.cards.length && <p className={cn("px-1.5 text-xs", col.n === "fim" ? "text-white/40" : "text-neutral-300")}>—</p>}
              </div>
            </section>
          );
        })}
      </div>
      <p className="px-1 text-xs text-neutral-500">Clientes aparecem nos blocos 1–3 até a conta ficar conhecida; projetos nos blocos 4–5; oportunidades do 6 ao 9.</p>
    </div>
  );
}
