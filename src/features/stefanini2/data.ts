/**
 * Stefanini 2 · dados do mini CRM (V1)
 * Cliente → (contratações antigas, contatos) → Projeto → Qualificação → Oportunidade → Proposta → Fechamento → Contrato.
 * Separado do menu Stefanini: chaves próprias "stefanini2:".
 */
import { usePersisted } from "@/lib/storage";
import { BLOCKS, visibleFields, type BlockNo, type Final, type Role, type Sector } from "./fluxo";

export type Values = Record<string, string>;

export interface PastContract {
  id: number;
  objeto: string;
  fornecedor: string;
  valor: string;
  ano: string;
  vigencia: string;
  fonte: string;
}

export interface Client2 {
  id: number;
  name: string;
  sector: Sector;
  info: Values;
  contracts: PastContract[];
  /** blocos 1–3 já respondidos com "sim" (pergunta para avançar) */
  passed: BlockNo[];
  createdAt: string;
}

export interface Contact2 {
  id: number;
  clientId: number;
  name: string;
  cargo: string;
  area: string;
  role: Role | "";
  reportsTo?: number;
  email: string;
  phone: string;
  notes: string;
}

export interface Project2 {
  id: number;
  clientId: number;
  name: string;
  info: Values;
  passed: BlockNo[]; // 4 quando o projeto está claro
  /** decisão do gateway (bloco 5) */
  qualified?: { vira: boolean; motivo: string; at: string };
  contactIds: number[];
  createdAt: string;
}

export interface Opp2 {
  id: number;
  clientId: number;
  projectId?: number;
  title: string;
  info: Values;
  /** bloco atual (6 a 9); 9 = contrato & handover */
  stage: 6 | 7 | 8 | 9;
  final?: { kind: Final; motivo: string; detalhe: string; at: string };
  /** handover concluído (fim do fluxo de uma oportunidade ganha) */
  handoverDone?: boolean;
  log: { at: string; text: string }[];
  createdAt: string;
}

export const today = () => new Date().toISOString().slice(0, 10);
const nextId = (l: { id: number }[]) => l.reduce((m, x) => Math.max(m, x.id), 0) + 1;

export const filled = (v?: string) => !!v && v.trim() !== "" && v !== "false";

/** campos obrigatórios que ainda faltam num bloco */
export function missing(n: BlockNo, sector: Sector, values: Values) {
  return visibleFields(BLOCKS[n - 1], sector).filter((f) => f.required && !filled(values[f.key]));
}

/** quanto do bloco está preenchido (0–1) */
export function blockFill(n: BlockNo, sector: Sector, values: Values) {
  const fs = visibleFields(BLOCKS[n - 1], sector);
  if (!fs.length) return 1;
  return fs.filter((f) => filled(values[f.key])).length / fs.length;
}

/** onde o cliente está nos blocos 1–3 (4 = conta conhecida) */
export function clientBlock(c: Client2): BlockNo | 4 {
  for (const n of [1, 2, 3] as BlockNo[]) if (!c.passed.includes(n)) return n;
  return 4;
}

/** onde o projeto está: 4 (definindo), 5 (qualificando) ou decidido */
export function projectBlock(p: Project2): 4 | 5 | "vira" | "nao" {
  if (p.qualified) return p.qualified.vira ? "vira" : "nao";
  return p.passed.includes(4) ? 5 : 4;
}

export const fmtMoney = (raw?: string) => {
  const n = parseMoney(raw);
  return n == null ? "" : n.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
};
export function parseMoney(raw?: string): number | null {
  if (!raw) return null;
  const s = raw.replace(/[^\d,.-]/g, "");
  if (!s) return null;
  const n = Number(s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s.replace(/\.(?=\d{3}(\D|$))/g, ""));
  return Number.isFinite(n) ? n : null;
}
export const fmtDay = (iso?: string) => (iso ? new Date(iso + "T12:00:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" }).replace(/\./g, "") : "");

export type View =
  | { k: "fluxo" }
  | { k: "clientes" }
  | { k: "pipeline" }
  | { k: "cliente"; id: number }
  | { k: "projeto"; id: number }
  | { k: "opp"; id: number };

export function useStefanini2Store() {
  const [clients, setClients] = usePersisted<Client2[]>("stefanini2:clientes", []);
  const [contacts, setContacts] = usePersisted<Contact2[]>("stefanini2:contatos", []);
  const [projects, setProjects] = usePersisted<Project2[]>("stefanini2:projetos", []);
  const [opps, setOpps] = usePersisted<Opp2[]>("stefanini2:oportunidades", []);
  const [filter, setFilter] = usePersisted<Sector | "todos">("stefanini2:filtro", "todos");
  const [view, setViewRaw] = usePersisted<View>("stefanini2:tela", { k: "fluxo" });

  const setView = (v: View) => {
    setViewRaw(v);
    window.scrollTo({ top: 0 });
  };
  const upsert = <T extends { id: number }>(set: (f: (l: T[]) => T[]) => void) => (x: T) =>
    set((l) => (l.some((y) => y.id === x.id) ? l.map((y) => (y.id === x.id ? x : y)) : [...l, x]));

  const addClient = (name: string, sector: Sector) => {
    const c: Client2 = { id: nextId(clients), name: name.trim(), sector, info: {}, contracts: [], passed: [], createdAt: today() };
    setClients((l) => [...l, c]);
    return c.id;
  };
  const saveClient = upsert<Client2>(setClients);
  const removeClient = (id: number) => {
    setClients((l) => l.filter((c) => c.id !== id));
    setContacts((l) => l.filter((c) => c.clientId !== id));
    setProjects((l) => l.filter((c) => c.clientId !== id));
    setOpps((l) => l.filter((c) => c.clientId !== id));
  };

  const addContact = (clientId: number) => {
    const c: Contact2 = { id: nextId(contacts), clientId, name: "", cargo: "", area: "", role: "", email: "", phone: "", notes: "" };
    setContacts((l) => [...l, c]);
    return c.id;
  };
  const saveContact = upsert<Contact2>(setContacts);
  const removeContact = (id: number) => {
    setContacts((l) => l.filter((c) => c.id !== id).map((c) => (c.reportsTo === id ? { ...c, reportsTo: undefined } : c)));
    setProjects((l) => l.map((p) => ({ ...p, contactIds: p.contactIds.filter((x) => x !== id) })));
  };

  const addProject = (clientId: number, name: string) => {
    const p: Project2 = { id: nextId(projects), clientId, name: name.trim(), info: {}, passed: [], contactIds: [], createdAt: today() };
    setProjects((l) => [...l, p]);
    return p.id;
  };
  const saveProject = upsert<Project2>(setProjects);
  const removeProject = (id: number) => {
    setProjects((l) => l.filter((p) => p.id !== id));
    setOpps((l) => l.map((o) => (o.projectId === id ? { ...o, projectId: undefined } : o)));
  };

  /** oportunidade nasce do projeto qualificado ou direto do cliente */
  const addOpp = (clientId: number, title: string, projectId?: number) => {
    const p = projects.find((x) => x.id === projectId);
    const o: Opp2 = {
      id: nextId(opps),
      clientId,
      projectId,
      title: title.trim(),
      info: p?.info.orcamento ? { valor: p.info.orcamento } : {},
      stage: 6,
      log: [{ at: today(), text: projectId ? `Nasceu do projeto "${p?.name ?? ""}" (qualificado)` : "Nasceu direto do cliente" }],
      createdAt: today(),
    };
    setOpps((l) => [...l, o]);
    return o.id;
  };
  const saveOpp = upsert<Opp2>(setOpps);
  const removeOpp = (id: number) => setOpps((l) => l.filter((o) => o.id !== id));

  const clearAll = () => {
    setClients([]);
    setContacts([]);
    setProjects([]);
    setOpps([]);
    setView({ k: "fluxo" });
  };

  return {
    clients, contacts, projects, opps, filter, setFilter, view, setView,
    addClient, saveClient, removeClient,
    addContact, saveContact, removeContact,
    addProject, saveProject, removeProject,
    addOpp, saveOpp, removeOpp, clearAll,
  };
}
export type Stefanini2Store = ReturnType<typeof useStefanini2Store>;
