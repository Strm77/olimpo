/**
 * Menu "Stefanini 3": o Stefanini e o Stefanini 2 num menu só.
 * Lógica e construção do CRM do Stefanini 2 (clientes, projetos → GO/NO GO → oportunidades,
 * atividades, documentos, ano a ano) com a identidade visual do Stefanini (marca do cliente,
 * mascotes, termômetro, abas com ícones) e mais Início, Planejamento e Fechamento do ano.
 * Dados próprios (chaves "stefanini3:"); os menus Stefanini e Stefanini 2 continuam como estão.
 */
import { useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import { Ban, Building2, CalendarCheck, CalendarRange, Cpu, FileStack, Home, LayoutDashboard, Lightbulb, ListChecks, Settings2, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import { usePersisted } from "@/lib/storage";
import { useSubRoute } from "@/lib/route";
import type { Task } from "@/features/tarefas/TaskBlocks";
import { Fechamento } from "@/features/stefanini/Fechamento";
import { useFechamentoStore } from "@/features/stefanini/fechamentoStore";
import { ConfigModal, SectorFilter, type Filter } from "@/features/stefanini2/Stefanini2";
import type { CrmStore } from "@/features/stefanini2/crm/store";
import { clientName, isActOpen, isOpenOpp, isOpportunity, isProject } from "@/features/stefanini2/crm/model";
import { CrmCtx, type CrmTab, type Nav, type Open } from "@/features/stefanini2/crm/ui";
import { CrmDashboard } from "@/features/stefanini2/crm/CrmDashboard";
import { ClienteFicha, ClientesTab, ContatosTab } from "@/features/stefanini2/crm/Clientes";
import { ProjetosTab } from "@/features/stefanini2/crm/Projetos";
import { OportunidadesTab } from "@/features/stefanini2/crm/Oportunidades";
import { CentralAtividades } from "@/features/stefanini2/crm/Atividades";
import { Repositorio } from "@/features/stefanini2/crm/Documentos";
import { NoGoTab } from "@/features/stefanini2/crm/NoGo";
import { NegocioFicha } from "@/features/stefanini2/crm/NegocioFicha";
import { PersonSheet } from "@/features/stefanini2/crm/Organograma";
import { Inicio3 } from "./Inicio3";
import { Planejamento3 } from "./Planejamento3";

const START: Nav = { tab: "inicio", open: null, stack: [] };
const TABS: CrmTab[] = ["inicio", "dashboard", "clientes", "projetos", "oportunidades", "atividades", "contatos", "documentos", "nogo", "planejamento", "fechamento"];

export function Stefanini3({ store, tasks, setTasks }: { store: CrmStore; tasks: Task[]; setTasks: Dispatch<SetStateAction<Task[]>> }) {
  const [nav, setNav] = usePersisted<Nav>("stefanini3:crm:tela", START);
  const [sector, setSector] = usePersisted<Filter>("stefanini3:crm:filtro", "todos");
  const [personId, setPersonId] = useState<string | null>(null);
  const [config, setConfig] = useState(false);
  const fechamento = useFechamentoStore("stefanini3:fechamento");
  const safe: Nav = nav && TABS.includes(nav.tab) ? { ...START, ...nav } : START;
  /* URL: #/stefanini/<aba>[/cliente|negocio/<id>[/<aba da ficha>]] */
  useSubRoute("stefanini3", [safe.tab, safe.open?.k, safe.open?.id, safe.open?.sub], (parts) => {
    const tab = parts[0] as CrmTab;
    if (!TABS.includes(tab)) return;
    const k = parts[1];
    const open: Open | null = (k === "cliente" || k === "negocio") && parts[2] ? { k, id: parts[2], ...(parts[3] ? { sub: parts[3] } : {}) } : null;
    setNav((n) => {
      const cur = { ...START, ...n };
      const same = cur.tab === tab && cur.open?.k === open?.k && cur.open?.id === open?.id && cur.open?.sub === open?.sub;
      return same ? cur : { tab, open, stack: [] };
    });
    setPersonId(null);
  });

  const ctx = {
    store,
    nav: safe,
    sector,
    look: "stefanini" as const,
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

  const inSector = (s: string) => sector === "todos" || s === sector;
  const tabs: { id: CrmTab; label: string; icon: ReactNode; n?: number; danger?: boolean }[] = [
    { id: "inicio", label: "Início", icon: <Home /> },
    { id: "dashboard", label: "Dashboard", icon: <LayoutDashboard /> },
    { id: "clientes", label: "Clientes", icon: <Building2 />, n: store.clients.filter((c) => inSector(c.sector)).length },
    { id: "projetos", label: "Projetos", icon: <Cpu />, n: store.deals.filter((d) => inSector(d.tipo) && isProject(d) && d.status !== "nogo").length },
    { id: "oportunidades", label: "Oportunidades", icon: <Lightbulb />, n: store.deals.filter((d) => inSector(d.tipo) && isOpenOpp(d)).length },
    { id: "atividades", label: "Atividades", icon: <ListChecks />, n: store.activities.filter(isActOpen).length },
    { id: "contatos", label: "Contatos", icon: <Users />, n: store.contacts.length },
    { id: "documentos", label: "Documentos", icon: <FileStack /> },
    { id: "nogo", label: "NO GO", icon: <Ban />, danger: true, n: store.deals.filter((d) => inSector(d.tipo) && (d.status === "nogo" || d.opp?.encerramento?.resultado === "nogo")).length },
    { id: "planejamento", label: "Planejamento do ano", icon: <CalendarRange /> },
    { id: "fechamento", label: "Fechamento do ano", icon: <CalendarCheck /> },
  ];

  const o = safe.open;
  const openDeal = o?.k === "negocio" ? store.deals.find((d) => d.id === o.id) : undefined;
  const active: CrmTab =
    o?.k === "cliente"
      ? "clientes"
      : openDeal
        ? isOpportunity(openDeal) && openDeal.opp?.encerramento?.resultado !== "nogo"
          ? "oportunidades"
          : openDeal.status === "nogo" || openDeal.opp?.encerramento?.resultado === "nogo"
            ? "nogo"
            : "projetos"
        : safe.tab;
  const showFilter = !o && !["inicio", "planejamento", "fechamento"].includes(safe.tab);
  return (
    <CrmCtx.Provider value={ctx}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-3">
          <div role="tablist" aria-label="Submenu da Stefanini" className="inline-flex min-w-0 max-w-full overflow-x-auto rounded-full bg-white p-1 [scrollbar-width:none]">
            {tabs.map((t) => {
              const on = active === t.id;
              return (
                <button
                  key={t.id}
                  role="tab"
                  aria-selected={on}
                  onClick={() => ctx.setTab(t.id)}
                  className={cn(
                    "flex min-h-[40px] shrink-0 items-center gap-2 rounded-full px-4 text-[12px] font-extrabold uppercase tracking-[0.08em] transition-colors [&_svg]:h-4 [&_svg]:w-4",
                    on ? (t.danger ? "bg-rose-600 text-white" : "!bg-[#f4f4f0] !text-[#000000]") : t.danger ? "text-rose-600 hover:text-rose-700" : "text-neutral-600 hover:text-ink"
                  )}
                >
                  <span>{t.icon}</span>
                  {t.label}
                  {t.n !== undefined && <span className={cn("rounded-full px-2 text-[10px]", on ? (t.danger ? "text-white/80" : "!bg-[#000000] !text-[#ffffff]") : t.danger ? "text-rose-400" : "text-neutral-400")}>{t.n}</span>}
                </button>
              );
            })}
          </div>
          <div className="ml-auto flex items-center gap-2">
            {showFilter && <SectorFilter value={sector} onChange={setSector} />}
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
            {safe.tab === "inicio" && <Inicio3 tasks={tasks} setTasks={setTasks} />}
            {safe.tab === "dashboard" && <CrmDashboard />}
            {safe.tab === "clientes" && <ClientesTab />}
            {safe.tab === "projetos" && <ProjetosTab />}
            {safe.tab === "oportunidades" && <OportunidadesTab />}
            {safe.tab === "atividades" && <CentralAtividades />}
            {safe.tab === "contatos" && <ContatosTab />}
            {safe.tab === "documentos" && <Repositorio />}
            {safe.tab === "nogo" && <NoGoTab />}
            {safe.tab === "planejamento" && <Planejamento3 />}
            {safe.tab === "fechamento" && <Fechamento store={{ fechamento, clients: store.clients.map((c) => ({ name: clientName(c) })) }} />}
          </>
        )}
      </div>
      {personId && store.contacts.some((c) => c.id === personId) && <PersonSheet id={personId} onClose={() => setPersonId(null)} />}
      {config && <ConfigModal store={store} onClose={() => setConfig(false)} />}
    </CrmCtx.Provider>
  );
}
