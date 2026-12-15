/**
 * Menu "Stefanini 2": módulo de CRM (gestão comercial e inteligência institucional).
 * Independente do menu Stefanini. Navegação interna por abas horizontais.
 */
import { useState, type ReactNode } from "react";
import { Ban, Building2, CalendarCheck, FileStack, FolderSearch, KanbanSquare, LayoutDashboard, Plus, Route, Settings2, Trash2, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import { usePersisted } from "@/lib/storage";
import { FluxoMapa } from "./FluxoV1";
import { SECTOR } from "./fluxo";
import type { CrmStore } from "./crm/store";
import { isOpenOpp, isOpportunity, isProject, type CrmConfig, type Id, type Sector } from "./crm/model";
import { CrmCtx, Btn, Field, Modal, Tabs, inp, type CrmTab, type Nav, type Open } from "./crm/ui";
import { CrmDashboard } from "./crm/CrmDashboard";
import { ClienteFicha, ClientesTab, ContatosTab } from "./crm/Clientes";
import { ProjetosTab } from "./crm/Projetos";
import { OportunidadesTab } from "./crm/Oportunidades";
import { CentralAtividades } from "./crm/Atividades";
import { Repositorio } from "./crm/Documentos";
import { NoGoTab } from "./crm/NoGo";
import { NegocioFicha } from "./crm/NegocioFicha";
import { PersonSheet } from "./crm/Organograma";

type Filter = Sector | "todos";
const START: Nav = { tab: "dashboard", open: null, stack: [] };

export function Stefanini2({ store }: { store: CrmStore }) {
  const [nav, setNav] = usePersisted<Nav>("stefanini2:crm:tela", START);
  const [sector, setSector] = usePersisted<Filter>("stefanini2:crm:filtro", "todos");
  const [personId, setPersonId] = useState<Id | null>(null);
  const [config, setConfig] = useState(false);
  const safe: Nav = nav && nav.tab ? { ...START, ...nav } : START;

  const ctx = {
    store,
    nav: safe,
    sector,
    setTab: (tab: CrmTab) => {
      setNav({ tab, open: null, stack: [] });
      window.scrollTo({ top: 0 });
    },
    go: (o: Open) => {
      setNav((n) => ({ ...START, ...n, open: o, stack: n?.open ? [...(n.stack ?? []), n.open].slice(-20) : (n?.stack ?? []) }));
      setPersonId(null);
      window.scrollTo({ top: 0 });
    },
    back: () =>
      setNav((n) => {
        const stack = [...(n?.stack ?? [])];
        const prev = stack.pop() ?? null;
        return { ...START, ...n, open: prev, stack };
      }),
    setSub: (sub: string) => setNav((n) => (n?.open ? { ...n, open: { ...n.open, sub } } : n)),
    person: setPersonId,
  };

  const inSector = (s: Sector) => sector === "todos" || s === sector;
  const tabs: { id: CrmTab; label: string; icon: ReactNode; n?: number; danger?: boolean }[] = [
    { id: "dashboard", label: "Dashboard", icon: <LayoutDashboard /> },
    { id: "clientes", label: "Clientes", icon: <Building2 />, n: store.clients.filter((c) => inSector(c.sector)).length },
    { id: "projetos", label: "Projetos", icon: <FolderSearch />, n: store.deals.filter((d) => inSector(d.tipo) && isProject(d) && d.status !== "nogo").length },
    { id: "oportunidades", label: "Oportunidades", icon: <KanbanSquare />, n: store.deals.filter((d) => inSector(d.tipo) && isOpenOpp(d)).length },
    { id: "atividades", label: "Atividades", icon: <CalendarCheck /> },
    { id: "contatos", label: "Contatos", icon: <Users /> },
    { id: "documentos", label: "Documentos", icon: <FileStack /> },
    { id: "nogo", label: "NO GO", icon: <Ban />, danger: true, n: store.deals.filter((d) => inSector(d.tipo) && (d.status === "nogo" || d.opp?.encerramento?.resultado === "nogo")).length },
    { id: "fluxo", label: "Fluxo V1", icon: <Route /> },
  ];

  const o = safe.open;
  const openDeal = o?.k === "negocio" ? store.deals.find((d) => d.id === o.id) : undefined;
  const active: CrmTab = o?.k === "cliente" ? "clientes" : openDeal ? (isOpportunity(openDeal) && openDeal.opp?.encerramento?.resultado !== "nogo" ? "oportunidades" : openDeal.status === "nogo" || openDeal.opp?.encerramento?.resultado === "nogo" ? "nogo" : "projetos") : safe.tab;
  return (
    <CrmCtx.Provider value={ctx}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <Tabs label="Abas do CRM" value={active} onChange={ctx.setTab} tabs={tabs.map(({ icon: _i, ...t }) => t)} />
          <div className="ml-auto flex items-center gap-2">
            <SectorFilter value={sector} onChange={setSector} />
            <button aria-label="Configurações do CRM" title="Configurações do CRM" onClick={() => setConfig(true)} className="grid h-10 w-10 place-items-center rounded-full bg-white text-neutral-600 hover:text-ink">
              <Settings2 className="h-4 w-4" />
            </button>
          </div>
        </div>

        {o?.k === "cliente" ? (
          <ClienteFicha key={o.id} id={o.id} sub={o.sub} />
        ) : o?.k === "negocio" ? (
          <NegocioFicha key={o.id} id={o.id} sub={o.sub} />
        ) : (
          <>
            {safe.tab === "dashboard" && <CrmDashboard />}
            {safe.tab === "clientes" && <ClientesTab />}
            {safe.tab === "projetos" && <ProjetosTab />}
            {safe.tab === "oportunidades" && <OportunidadesTab />}
            {safe.tab === "atividades" && <CentralAtividades />}
            {safe.tab === "contatos" && <ContatosTab />}
            {safe.tab === "documentos" && <Repositorio />}
            {safe.tab === "nogo" && <NoGoTab />}
            {safe.tab === "fluxo" && <FluxoMapa filter={sector} />}
          </>
        )}
      </div>
      {personId && store.contacts.some((c) => c.id === personId) && <PersonSheet id={personId} onClose={() => setPersonId(null)} />}
      {config && <ConfigModal store={store} onClose={() => setConfig(false)} />}
    </CrmCtx.Provider>
  );
}

function SectorFilter({ value, onChange }: { value: Filter; onChange: (f: Filter) => void }) {
  const opts: { id: Filter; label: string; dot?: string }[] = [
    { id: "todos", label: "Todos" },
    { id: "publico", label: "Público", dot: SECTOR.publico.dot },
    { id: "privado", label: "Privado", dot: SECTOR.privado.dot },
  ];
  return (
    <div role="radiogroup" aria-label="Tipo de cliente" className="inline-flex rounded-full bg-white p-1">
      {opts.map((o) => (
        <button
          key={o.id}
          role="radio"
          aria-checked={value === o.id}
          onClick={() => onChange(o.id)}
          className={cn("flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm transition-colors", value === o.id ? "bg-ink text-white" : "text-neutral-600 hover:text-ink")}
        >
          {o.dot && <span className={cn("h-2 w-2 rounded-full", o.dot)} />}
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* ---------------- configurações (listas e estágios) ---------------- */
const slug = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "estagio";

type ListKey = "origens" | "classificacoes" | "responsaveis" | "temas";

function ConfigModal({ store, onClose }: { store: CrmStore; onClose: () => void }) {
  const [c, setC] = useState<CrmConfig>(store.config);
  const setLines = (k: ListKey, v: string) => setC({ ...c, [k]: v.split("\n") });
  const used = (id: string) => store.deals.some((d) => d.opp?.estagio === id);
  const save = () => {
    const clean = (l: string[]) => [...new Set(l.map((x) => x.trim()).filter(Boolean))];
    store.setConfig({
      ...c,
      origens: clean(c.origens),
      classificacoes: clean(c.classificacoes),
      responsaveis: clean(c.responsaveis),
      temas: clean(c.temas),
      estagios: c.estagios.filter((s) => s.label.trim()).map((s) => ({ ...s, label: s.label.trim() })),
    });
    onClose();
  };
  const area = (k: ListKey, label: string, hint: string) => (
    <Field label={label} hint={hint}>
      <textarea rows={5} value={c[k].join("\n")} onChange={(e) => setLines(k, e.target.value)} className={cn(inp, "resize-y")} />
    </Field>
  );
  return (
    <Modal
      wide
      title="Configurações do CRM"
      onClose={onClose}
      footer={
        <>
          <span className="flex-1" />
          <Btn onClick={onClose}>Cancelar</Btn>
          <Btn kind="dark" onClick={save}>
            Salvar
          </Btn>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        {area("origens", "Origens do cliente", "uma por linha")}
        {area("classificacoes", "Classificações de contato", "uma por linha")}
        {area("responsaveis", "Responsáveis", "uma pessoa por linha")}
        {area("temas", "Temas", "um por linha")}
      </div>
      <h4 className="mt-5 text-sm font-semibold text-ink">Estágios comerciais</h4>
      <p className="text-xs text-neutral-500">A ordem aqui é a ordem do Kanban. Ganha e Perdida ficam separados e não entram nesta lista.</p>
      <ol className="mt-2 space-y-2">
        {c.estagios.map((s, i) => (
          <li key={s.id} className="flex items-center gap-2">
            <span className="w-5 text-right text-xs text-neutral-400">{i + 1}</span>
            <input value={s.label} onChange={(e) => setC({ ...c, estagios: c.estagios.map((x) => (x.id === s.id ? { ...x, label: e.target.value } : x)) })} className={inp} aria-label={`Nome do estágio ${i + 1}`} />
            <button
              aria-label="Remover estágio"
              disabled={used(s.id) || c.estagios.length <= 1}
              title={used(s.id) ? "Há oportunidades neste estágio" : "Remover"}
              onClick={() => setC({ ...c, estagios: c.estagios.filter((x) => x.id !== s.id) })}
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-neutral-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </li>
        ))}
      </ol>
      <Btn
        className="mt-2"
        onClick={() => {
          const label = `Estágio ${c.estagios.length + 1}`;
          let id = slug(label);
          while (c.estagios.some((x) => x.id === id)) id += "-2";
          setC({ ...c, estagios: [...c.estagios, { id, label, prob: 50 }] });
        }}
      >
        <Plus /> Novo estágio
      </Btn>
    </Modal>
  );
}
