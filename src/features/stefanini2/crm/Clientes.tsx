/** Clientes: cadastro (com checagem de CNPJ duplicado), lista e o dossiê completo da instituição. */
import { takeIntent } from "@/lib/intent";
import { useMemo, useState, type ReactNode } from "react";
import { Building2, CalendarClock, Globe, Mail, MapPin, Pencil, Phone, Plus, Star, StickyNote, Trash2, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  CLIENT_STATUS, ESFERAS, INSTITUTION_TYPES, actOrder, clientName, cnpjDigits, cnpjValid, emptyClient, fmtCnpj, fmtDay, isActLate, isActOpen, isInAnalysis, isOpenOpp, isOpportunity,
  isStrategic, money, norm, parseMoney, uid, yearOf, type Client, type ClientStatus, type Id, type Sector,
} from "./model";
import { ActivityPanel, ActivityRow } from "./Atividades";
import { DocsPanel } from "./Documentos";
import { ContactCard, ContactForm, Organograma } from "./Organograma";
import { DealForm, DealRow } from "./Projetos";
import { BackBar, Btn, Chip, Empty, ErrorLine, Field, Modal, PeopleList, SearchBox, SectorChip, Select, Tabs, card, inp, useCrm } from "./ui";
import { BrandClientCard, ClientFace, PersonFace, brandSrc } from "./marca";
import { brandBackground } from "@/features/stefanini/ClienteCard";
import { brandOf } from "@/features/stefanini/marca";
import { LogoField } from "@/features/stefanini/ClienteDetalhe";
import type { Client as OldClient } from "@/features/stefanini/data";

/* ---------------- cadastro ---------------- */
export function ClientForm({ initial, onClose, onSaved }: { initial?: Client; onClose: () => void; onSaved?: (id: Id) => void }) {
  const { store, go, look } = useCrm();
  const [c, setC] = useState<Client>(() => initial ?? emptyClient(store.me));
  const [err, setErr] = useState<string | null>(null);
  const set = <K extends keyof Client>(k: K, v: Client[K]) => setC((x) => ({ ...x, [k]: v }));
  const dup = store.duplicateOf(c);
  const cnpjBad = cnpjDigits(c.cnpj).length > 0 && !cnpjValid(c.cnpj);
  const sameName = !initial && c.nome.trim().length > 2 ? store.clients.find((x) => norm(x.nome) === norm(c.nome) || (x.fantasia && norm(x.fantasia) === norm(c.nome))) : undefined;
  const save = () => {
    const e = store.saveClient({ ...c, cnpj: cnpjDigits(c.cnpj).length === 14 ? fmtCnpj(c.cnpj) : c.cnpj });
    if (e) return setErr(e);
    onSaved?.(c.id);
    onClose();
  };
  return (
    <Modal
      wide
      title={initial ? `Editar · ${clientName(initial)}` : "Novo cliente"}
      onClose={onClose}
      footer={
        <>
          <span className="flex-1" />
          <Btn onClick={onClose}>Cancelar</Btn>
          <Btn kind="dark" onClick={save} disabled={!!dup}>
            Salvar
          </Btn>
        </>
      }
    >
      <div className="mb-4 inline-flex rounded-full bg-white p-1">
        {(["publico", "privado"] as Sector[]).map((s) => (
          <button key={s} onClick={() => setC((x) => ({ ...x, sector: s, tipoInstituicao: "", esfera: s === "privado" ? "Não se aplica" : x.esfera }))} className={cn("rounded-full px-4 py-1.5 text-sm", c.sector === s ? "bg-ink text-white" : "text-neutral-600")}>
            {s === "publico" ? "Instituição pública" : "Empresa privada"}
          </button>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Field label="Nome da instituição" req className="sm:col-span-2">
          <input autoFocus value={c.nome} onChange={(e) => set("nome", e.target.value)} className={inp} placeholder={c.sector === "publico" ? "Ministério da Justiça e Segurança Pública" : ""} />
        </Field>
        <Field label="Nome fantasia / sigla">
          <input value={c.fantasia} onChange={(e) => set("fantasia", e.target.value)} className={inp} placeholder={c.sector === "publico" ? "MJSP" : ""} />
        </Field>
        <Field label="Razão social" className="sm:col-span-2">
          <input value={c.razao} onChange={(e) => set("razao", e.target.value)} className={inp} />
        </Field>
        <Field label="CNPJ" hint={cnpjBad ? "dígitos não conferem" : undefined}>
          <input value={c.cnpj} onChange={(e) => set("cnpj", e.target.value)} onBlur={() => cnpjDigits(c.cnpj).length === 14 && set("cnpj", fmtCnpj(c.cnpj))} className={cn(inp, (dup || cnpjBad) && "border-rose-400")} inputMode="numeric" placeholder="00.000.000/0000-00" />
        </Field>
        <Field label="Tipo de instituição">
          <select value={c.tipoInstituicao} onChange={(e) => set("tipoInstituicao", e.target.value)} className={inp}>
            <option value="">Escolha…</option>
            {INSTITUTION_TYPES[c.sector].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </Field>
        <Field label="Esfera administrativa">
          <select value={c.esfera} onChange={(e) => set("esfera", e.target.value)} className={inp}>
            <option value="">Escolha…</option>
            {ESFERAS.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </Field>
        <Field label="Status do relacionamento">
          <select value={c.status} onChange={(e) => set("status", e.target.value as ClientStatus)} className={inp}>
            {(Object.keys(CLIENT_STATUS) as ClientStatus[]).map((s) => (
              <option key={s} value={s}>
                {CLIENT_STATUS[s].label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Endereço" className="sm:col-span-2 lg:col-span-3">
          <input value={c.endereco} onChange={(e) => set("endereco", e.target.value)} className={inp} />
        </Field>
        <Field label="Site institucional">
          <input value={c.site} onChange={(e) => set("site", e.target.value)} className={inp} placeholder="https://" />
        </Field>
        <Field label="Telefone">
          <input value={c.telefone} onChange={(e) => set("telefone", e.target.value)} className={inp} />
        </Field>
        <Field label="E-mail">
          <input type="email" value={c.email} onChange={(e) => set("email", e.target.value)} className={inp} />
        </Field>
        <Field label="Responsável interno pelo relacionamento">
          <input value={c.responsavel} onChange={(e) => set("responsavel", e.target.value)} className={inp} list="crm-people-c" />
          <PeopleList id="crm-people-c" people={store.people} />
        </Field>
        <Field label="Origem do cliente" hint="configurável em ⚙">
          <select value={c.origem} onChange={(e) => set("origem", e.target.value)} className={inp}>
            <option value="">Escolha…</option>
            {store.config.origens.map((o) => (
              <option key={o}>{o}</option>
            ))}
            {c.origem && !store.config.origens.includes(c.origem) && <option>{c.origem}</option>}
          </select>
        </Field>
        <Field label="Data de entrada" hint={`ano ${yearOf(c.dataEntrada) ?? "—"}`}>
          <input type="date" value={c.dataEntrada} onChange={(e) => set("dataEntrada", e.target.value)} className={inp} />
        </Field>
        <Field label="Informações estratégicas" className="sm:col-span-2 lg:col-span-3">
          <textarea rows={3} value={c.estrategia} onChange={(e) => set("estrategia", e.target.value)} className={cn(inp, "resize-y")} placeholder="Prioridades, momento, orçamento, contratos vencendo, concorrentes, relação política…" />
        </Field>
        <Field label="Observações gerais" className="sm:col-span-2 lg:col-span-3">
          <textarea rows={2} value={c.obs} onChange={(e) => set("obs", e.target.value)} className={cn(inp, "resize-y")} />
        </Field>
        {look && (
          <>
            <Field label="Segmento">
              <input value={c.segmento ?? ""} onChange={(e) => set("segmento", e.target.value)} className={inp} placeholder="Financeiro / Bancário, Governo Federal…" />
            </Field>
            <Field label="Cidade / UF">
              <input value={c.cidade ?? ""} onChange={(e) => set("cidade", e.target.value)} className={inp} />
            </Field>
            <div className="sm:col-span-2 lg:col-span-3">
              <LogoField
                client={{ ...brandSrc({ ...c, nome: c.nome || "Cliente" }), id: 0 } as unknown as OldClient}
                onChange={(p) => setC((x) => ({ ...x, ...("logo" in p ? { logo: p.logo } : {}), ...("brand" in p ? { brand: p.brand } : {}), ...(p.color ? { cor: p.color } : {}) }))}
              />
            </div>
          </>
        )}
      </div>
      <div className="mt-3 space-y-2">
        {dup && (
          <p className="rounded-2xl bg-rose-50 px-3 py-2 text-sm text-rose-700">
            Já existe um cliente com este CNPJ:{" "}
            <button
              className="font-semibold underline"
              onClick={() => {
                onClose();
                go({ k: "cliente", id: dup.id });
              }}
            >
              {clientName(dup)}
            </button>
            . Não é possível duplicar.
          </p>
        )}
        {sameName && !dup && <p className="rounded-2xl bg-amber-50 px-3 py-2 text-sm text-amber-800">Atenção: já existe um cliente chamado “{clientName(sameName)}”. Confira se não é o mesmo (o CNPJ ajuda a confirmar).</p>}
        <ErrorLine msg={err} />
      </div>
    </Modal>
  );
}

/* ---------------- lista ---------------- */
export function ClientesTab() {
  const { store, sector, go, look } = useCrm();
  const [q, setQ] = useState("");
  const [f, setF] = useState({ status: "", origem: "", responsavel: "", ano: "" });
  const [add, setAdd] = useState(() => takeIntent("novo-cliente-stefanini"));
  const years = [...new Set(store.clients.map((c) => c.anoEntrada))].sort((a, b) => b - a);
  const list = useMemo(
    () =>
      store.clients
        .filter((c) => (sector === "todos" || c.sector === sector) && (!f.status || c.status === f.status) && (!f.origem || c.origem === f.origem) && (!f.responsavel || c.responsavel === f.responsavel) && (!f.ano || String(c.anoEntrada) === f.ano))
        .filter((c) => !q || norm(`${c.nome} ${c.fantasia} ${c.razao} ${c.cnpj} ${cnpjDigits(c.cnpj)}`).includes(norm(q)))
        .sort((a, b) => clientName(a).localeCompare(clientName(b))),
    [store.clients, sector, f, q]
  );
  return (
    <div className="space-y-4">
      <div className={cn(card, "space-y-3 p-3 sm:p-4")}>
        <div className="flex flex-wrap gap-2">
          <SearchBox value={q} onChange={setQ} placeholder="Buscar por nome, sigla ou CNPJ" />
          <Btn kind="dark" onClick={() => setAdd(true)}>
            <Plus /> Cliente
          </Btn>
        </div>
        <div className="flex flex-wrap gap-2">
          <Select label="Status" value={f.status} onChange={(v) => setF((x) => ({ ...x, status: v }))}>
            <option value="">Todo status</option>
            {(Object.keys(CLIENT_STATUS) as ClientStatus[]).map((s) => (
              <option key={s} value={s}>
                {CLIENT_STATUS[s].label}
              </option>
            ))}
          </Select>
          <Select label="Origem" value={f.origem} onChange={(v) => setF((x) => ({ ...x, origem: v }))}>
            <option value="">Toda origem</option>
            {store.config.origens.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </Select>
          <Select label="Responsável" value={f.responsavel} onChange={(v) => setF((x) => ({ ...x, responsavel: v }))}>
            <option value="">Todo responsável</option>
            {store.people.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </Select>
          <Select label="Ano de entrada" value={f.ano} onChange={(v) => setF((x) => ({ ...x, ano: v }))}>
            <option value="">Todo ano de entrada</option>
            {years.map((y) => (
              <option key={y}>{y}</option>
            ))}
          </Select>
        </div>
      </div>
      {!store.clients.length ? (
        <Empty
          icon={<Building2 />}
          title="Nenhum cliente ainda"
          text="O cliente é o dossiê da instituição: dados, organograma, PDTI, projetos, oportunidades e atividades."
          action={
            <Btn kind="dark" onClick={() => setAdd(true)}>
              <Plus /> Cadastrar cliente
            </Btn>
          }
        />
      ) : look ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((c) => (
            <BrandClientCard key={c.id} c={c} onOpen={() => go({ k: "cliente", id: c.id })} />
          ))}
          {!list.length && <p className="text-sm text-neutral-400">Nenhum cliente com esses filtros.</p>}
        </div>
      ) : (
        <>
          {/* tabela (telas largas) */}
          <div className={cn(card, "hidden overflow-hidden lg:block")}>
            <table className="w-full text-sm">
              <thead className="bg-neutral-50 text-left text-xs text-neutral-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Instituição</th>
                  <th className="px-3 py-3 font-medium">Tipo</th>
                  <th className="px-3 py-3 font-medium">Status</th>
                  <th className="px-3 py-3 font-medium">Responsável · origem</th>
                  <th className="px-3 py-3 text-right font-medium">Contatos</th>
                  <th className="px-3 py-3 text-right font-medium">Projetos</th>
                  <th className="px-3 py-3 text-right font-medium">Oport.</th>
                  <th className="px-4 py-3 text-right font-medium">Ativ.</th>
                </tr>
              </thead>
              <tbody>
                {list.map((c) => {
                  const deals = store.deals.filter((d) => d.clientId === c.id);
                  const acts = store.activities.filter((a) => a.clientId === c.id && isActOpen(a));
                  return (
                    <tr key={c.id} onClick={() => go({ k: "cliente", id: c.id })} className="cursor-pointer border-t border-black/5 hover:bg-neutral-50">
                      <td className="px-4 py-3">
                        <span className="flex items-center gap-3">
                          <ClientFace c={c} size={34} />
                          <span className="min-w-0">
                            <span className="block truncate font-medium text-ink">{clientName(c)}</span>
                            <span className="block truncate text-xs text-neutral-500">{c.fantasia ? c.nome : c.cnpj || "—"}</span>
                          </span>
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <SectorChip s={c.sector} />
                        <span className="mt-0.5 block text-xs text-neutral-500">{[c.esfera, c.tipoInstituicao].filter(Boolean).join(" · ")}</span>
                      </td>
                      <td className="px-3 py-3">
                        <Chip cls={CLIENT_STATUS[c.status].cls}>{CLIENT_STATUS[c.status].label}</Chip>
                      </td>
                      <td className="px-3 py-3 text-xs text-neutral-600">
                        {c.responsavel || "—"}
                        <span className="block text-neutral-400">{c.origem || "sem origem"}</span>
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums">{store.contacts.filter((x) => x.clientId === c.id).length}</td>
                      <td className="px-3 py-3 text-right tabular-nums">{deals.filter((d) => !isOpportunity(d) && isInAnalysis(d)).length}</td>
                      <td className="px-3 py-3 text-right tabular-nums">{deals.filter(isOpenOpp).length}</td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {acts.length}
                        {acts.some(isActLate) && <span className="ml-1 text-rose-600">●</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {!list.length && <p className="px-4 py-6 text-center text-sm text-neutral-400">Nenhum cliente com esses filtros.</p>}
          </div>
          {/* cartões (celular e tablet) */}
          <div className="grid gap-3 sm:grid-cols-2 lg:hidden">
            {list.map((c) => (
              <button key={c.id} onClick={() => go({ k: "cliente", id: c.id })} className={cn(card, "flex items-start gap-3 p-4 text-left")}>
                <ClientFace c={c} size={40} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold text-ink">{clientName(c)}</span>
                  <span className="mt-1 flex flex-wrap gap-1">
                    <SectorChip s={c.sector} />
                    <Chip cls={CLIENT_STATUS[c.status].cls}>{CLIENT_STATUS[c.status].label}</Chip>
                  </span>
                  <span className="mt-1.5 block text-xs text-neutral-500">
                    {store.deals.filter((d) => d.clientId === c.id && isOpenOpp(d)).length} oport. · {store.contacts.filter((x) => x.clientId === c.id).length} contatos
                  </span>
                </span>
              </button>
            ))}
          </div>
        </>
      )}
      {add && <ClientForm onClose={() => setAdd(false)} onSaved={(id) => go({ k: "cliente", id })} />}
    </div>
  );
}

/* ---------------- dossiê ---------------- */
type Sub = "geral" | "organograma" | "contatos" | "docs" | "projetos" | "oportunidades" | "atividades" | "notas";
export function ClienteFicha({ id, sub }: { id: Id; sub?: string }) {
  const { store, setSub, back, look } = useCrm();
  const [edit, setEdit] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const c = store.clients.find((x) => x.id === id);
  if (!c) return <Empty icon={<Building2 />} title="Cliente não encontrado" />;
  const tab = (sub as Sub) || "geral";
  const contacts = store.contacts.filter((x) => x.clientId === id);
  const deals = store.deals.filter((d) => d.clientId === id);
  const projects = deals.filter((d) => !isOpportunity(d));
  const opps = deals.filter(isOpportunity);
  const acts = store.activities.filter((a) => a.clientId === id);
  const docs = store.docs.filter((d) => d.clientId === id);
  const tabs: { id: Sub; label: string; n?: number }[] = [
    { id: "geral", label: "Visão geral" },
    { id: "organograma", label: "Organograma" },
    { id: "contatos", label: "Contatos", n: contacts.length },
    { id: "docs", label: "PDTI e documentos", n: docs.length },
    { id: "projetos", label: "Projetos", n: projects.length },
    { id: "oportunidades", label: "Oportunidades", n: opps.length },
    { id: "atividades", label: "Atividades", n: acts.filter(isActOpen).length },
    { id: "notas", label: "Anotações", n: c.notas.length },
  ];
  const pipeline = opps.filter(isOpenOpp).reduce((s, d) => s + (d.opp!.valor ?? 0), 0);
  return (
    <div className="space-y-4">
      <BackBar crumbs={["Clientes", clientName(c)]} />
      <header className={cn("rounded-[26px] p-5 sm:p-6", look ? "grain shadow-[0_10px_30px_-12px_rgba(0,0,0,.35)]" : "bg-ink text-white")} style={look ? brandBackground(brandSrc(c)) : undefined}>
        <div className="flex flex-wrap items-start gap-4">
          <ClientFace c={c} size={look ? 64 : 56} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-2xl font-semibold sm:text-3xl">{clientName(c)}</h2>
              <SectorChip s={c.sector} />
              <Chip cls={CLIENT_STATUS[c.status].cls}>{CLIENT_STATUS[c.status].label}</Chip>
            </div>
            <p className={cn("mt-1 text-sm", look ? "opacity-75" : "text-white/65")}>{[c.fantasia && c.nome, c.cnpj && `CNPJ ${c.cnpj}`, c.esfera, c.tipoInstituicao, c.segmento, c.cidade].filter(Boolean).join(" · ") || "Complete o cadastro da instituição"}</p>
            <p className={cn("mt-1 text-xs", look ? "opacity-60" : "text-white/50")}>
              Responsável: {c.responsavel || "—"} · Origem: {c.origem || "—"} · Cliente desde {fmtDay(c.dataEntrada)}
            </p>
          </div>
          <div className="flex gap-2">
            <Btn className={look ? (brandOf(brandSrc(c)).ink === "#ffffff" ? "border-white/15 bg-white/15 text-white hover:bg-white/25" : "border-black/10 bg-white/60 text-ink hover:bg-white/80") : "border-white/15 bg-white/10 text-white hover:bg-white/20"} onClick={() => setEdit(true)}>
              <Pencil /> Editar
            </Btn>
            <button
              aria-label="Apagar cliente"
              onClick={() => {
                if (!window.confirm(`Apagar ${clientName(c)}?`)) return;
                const e = store.removeClient(c.id);
                if (e) setErr(e);
                else back();
              }}
              className="grid h-9 w-9 place-items-center rounded-full bg-white/10 hover:bg-white/20"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>
        <dl className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-5">
          <HeroKpi k="Contatos" v={contacts.length} onClick={() => setSub("contatos")} />
          <HeroKpi k="Projetos em análise" v={projects.filter(isInAnalysis).length} onClick={() => setSub("projetos")} />
          <HeroKpi k="Oportunidades abertas" v={opps.filter(isOpenOpp).length} onClick={() => setSub("oportunidades")} />
          <HeroKpi k="Em aberto (R$)" v={money(pipeline, true)} onClick={() => setSub("oportunidades")} />
          <HeroKpi k="Atividades abertas" v={acts.filter(isActOpen).length} onClick={() => setSub("atividades")} />
        </dl>
      </header>
      <ErrorLine msg={err} />
      <Tabs label="Ficha do cliente" value={tab} onChange={(t) => setSub(t)} tabs={tabs} />

      {tab === "geral" && <VisaoGeral id={id} />}
      {tab === "organograma" && <Organograma clientId={id} />}
      {tab === "contatos" && <ContatosCliente clientId={id} />}
      {tab === "docs" && (
        <div className="space-y-4">
          <DocsPanel ctx={{ clientId: id }} title="PDTI e documentos estratégicos" pdti />
          <Contratacoes c={c} />
        </div>
      )}
      {tab === "projetos" && <ListaNegocios clientId={id} kind="projetos" />}
      {tab === "oportunidades" && <ListaNegocios clientId={id} kind="oportunidades" />}
      {tab === "atividades" && <ActivityPanel ctx={{ clientId: id }} title="Atividades do cliente (inclui as dos projetos e oportunidades)" />}
      {tab === "notas" && <Anotacoes c={c} />}
      {edit && <ClientForm initial={c} onClose={() => setEdit(false)} />}
    </div>
  );
}
const HeroKpi = ({ k, v, onClick }: { k: string; v: ReactNode; onClick: () => void }) => (
  <button onClick={onClick} className="rounded-2xl bg-white/15 px-3 py-2.5 text-left hover:bg-white/15">
    <dd className="text-lg font-semibold tabular-nums">{v}</dd>
    <dt className="text-[11px] opacity-60">{k}</dt>
  </button>
);

function VisaoGeral({ id }: { id: Id }) {
  const { store, setSub, person } = useCrm();
  const c = store.clients.find((x) => x.id === id)!;
  const deals = store.deals.filter((d) => d.clientId === id);
  const acts = store.activities.filter((a) => a.clientId === id);
  const next = acts.filter(isActOpen).sort(actOrder).slice(0, 5);
  const last = acts
    .filter((a) => a.status === "concluida")
    .sort((a, b) => (b.concluidaEm || b.vencimento || "").localeCompare(a.concluidaEm || a.vencimento || ""))
    .slice(0, 4);
  const hist = store.log.filter((l) => l.clientId === id).slice(-6).reverse();
  const strategic = store.contacts.filter((x) => x.clientId === id && isStrategic(x)).slice(0, 6);
  const [edit, setEdit] = useState<string | null>(null);
  const Info = ({ icon, v, href }: { icon: ReactNode; v?: string; href?: string }) =>
    v ? (
      <li className="flex items-start gap-2 text-sm text-neutral-700 [&_svg]:mt-0.5 [&_svg]:h-4 [&_svg]:w-4 [&_svg]:shrink-0 [&_svg]:text-neutral-400">
        {icon}
        {href ? (
          <a href={href} target="_blank" rel="noopener noreferrer" className="break-all hover:underline">
            {v}
          </a>
        ) : (
          <span className="break-words">{v}</span>
        )}
      </li>
    ) : null;
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <div className="space-y-4 lg:col-span-2">
        <section className={cn(card, "p-5")}>
          <div className="flex items-center gap-2">
            <h3 className="font-semibold text-ink">Informações estratégicas</h3>
            <button onClick={() => setEdit(c.estrategia)} className="ml-auto text-xs text-neutral-500 hover:text-ink">
              Editar
            </button>
          </div>
          {edit !== null ? (
            <div className="mt-2 space-y-2">
              <textarea autoFocus rows={5} value={edit} onChange={(e) => setEdit(e.target.value)} className={cn(inp, "resize-y")} />
              <div className="flex gap-2">
                <Btn kind="dark" className="h-8" onClick={() => (store.patchClient(id, { estrategia: edit }), setEdit(null))}>
                  Salvar
                </Btn>
                <Btn className="h-8" onClick={() => setEdit(null)}>
                  Cancelar
                </Btn>
              </div>
            </div>
          ) : (
            <p className={cn("mt-2 whitespace-pre-line text-sm", c.estrategia ? "text-neutral-700" : "text-neutral-400")}>{c.estrategia || "Prioridades, orçamento, contratos vencendo, concorrentes… (clique em Editar)"}</p>
          )}
          {c.obs && <p className="mt-3 whitespace-pre-line rounded-2xl bg-neutral-50 p-3 text-sm text-neutral-600">{c.obs}</p>}
        </section>
        <div className="grid gap-4 md:grid-cols-2">
          <section className={cn(card, "p-5")}>
            <div className="flex items-center">
              <h3 className="font-semibold text-ink">Projetos em andamento</h3>
              <button onClick={() => setSub("projetos")} className="ml-auto text-xs text-neutral-500 hover:text-ink">
                Ver todos
              </button>
            </div>
            <ul className="mt-2 space-y-2">
              {deals
                .filter((d) => !isOpportunity(d) && isInAnalysis(d))
                .slice(0, 5)
                .map((d) => (
                  <DealRow key={d.id} d={d} compact />
                ))}
              {!deals.some((d) => !isOpportunity(d) && isInAnalysis(d)) && <li className="text-sm text-neutral-400">Nenhum em análise.</li>}
            </ul>
          </section>
          <section className={cn(card, "p-5")}>
            <div className="flex items-center">
              <h3 className="font-semibold text-ink">Oportunidades</h3>
              <button onClick={() => setSub("oportunidades")} className="ml-auto text-xs text-neutral-500 hover:text-ink">
                Ver todas
              </button>
            </div>
            <ul className="mt-2 space-y-2">
              {deals
                .filter(isOpenOpp)
                .slice(0, 5)
                .map((d) => (
                  <DealRow key={d.id} d={d} compact />
                ))}
              {!deals.some(isOpenOpp) && <li className="text-sm text-neutral-400">Nenhuma aberta.</li>}
            </ul>
          </section>
        </div>
        <section className={cn(card, "p-5")}>
          <div className="flex items-center">
            <h3 className="flex items-center gap-2 font-semibold text-ink">
              <CalendarClock className="h-4 w-4" /> Próximas atividades
            </h3>
            <button onClick={() => setSub("atividades")} className="ml-auto text-xs text-neutral-500 hover:text-ink">
              Ver todas
            </button>
          </div>
          <ul className="mt-2 space-y-2">
            {next.map((a) => (
              <ActivityRow key={a.id} a={a} showContext={false} onEdit={() => setSub("atividades")} />
            ))}
            {!next.length && <li className="text-sm text-neutral-400">Nada agendado.</li>}
          </ul>
          {last.length > 0 && (
            <>
              <h4 className="mt-4 text-xs font-semibold uppercase tracking-wider text-neutral-500">Últimas interações</h4>
              <ul className="mt-2 space-y-1 text-sm text-neutral-600">
                {last.map((a) => (
                  <li key={a.id}>
                    <span className="text-neutral-400">{fmtDay(a.concluidaEm || a.vencimento)} · </span>
                    {a.tipo}: {a.titulo}
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>
      <div className="space-y-4">
        <section className={cn(card, "p-5")}>
          <h3 className="font-semibold text-ink">Dados institucionais</h3>
          <ul className="mt-3 space-y-2">
            <Info icon={<Building2 />} v={c.razao || c.nome} />
            <Info icon={<StickyNote />} v={[c.tipoInstituicao, c.esfera].filter(Boolean).join(" · ")} />
            <Info icon={<MapPin />} v={c.endereco} />
            <Info icon={<Globe />} v={c.site} href={c.site ? (/^https?:/.test(c.site) ? c.site : `https://${c.site}`) : undefined} />
            <Info icon={<Phone />} v={c.telefone} />
            <Info icon={<Mail />} v={c.email} href={c.email ? `mailto:${c.email}` : undefined} />
          </ul>
          <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
            <div>
              <dt className="text-xs text-neutral-500">Responsável</dt>
              <dd className="text-ink">{c.responsavel || "—"}</dd>
            </div>
            <div>
              <dt className="text-xs text-neutral-500">Origem</dt>
              <dd className="text-ink">{c.origem || "—"}</dd>
            </div>
          </dl>
        </section>
        <section className={cn(card, "p-5")}>
          <div className="flex items-center">
            <h3 className="font-semibold text-ink">Pessoas estratégicas</h3>
            <button onClick={() => setSub("organograma")} className="ml-auto text-xs text-neutral-500 hover:text-ink">
              Organograma
            </button>
          </div>
          <ul className="mt-2 space-y-1.5">
            {strategic.map((p) => (
              <li key={p.id}>
                <button onClick={() => person(p.id)} className="flex w-full items-center gap-2 rounded-xl px-1 py-1 text-left hover:bg-neutral-50">
                  <PersonFace c={p} size={30} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1 truncate text-sm font-medium text-ink">
                      {p.nome} <Star className="h-3 w-3 fill-acid text-ink" />
                    </span>
                    <span className="block truncate text-xs text-neutral-500">{p.cargo}</span>
                  </span>
                </button>
              </li>
            ))}
            {!strategic.length && <li className="text-sm text-neutral-400">Marque decisores e pessoas de alta importância.</li>}
          </ul>
        </section>
        {hist.length > 0 && (
          <section className={cn(card, "p-5")}>
            <h3 className="font-semibold text-ink">Alterações recentes</h3>
            <ul className="mt-2 space-y-1.5 text-sm text-neutral-600">
              {hist.map((h) => (
                <li key={h.id}>
                  <span className="text-neutral-400">{fmtDay(h.at)} · </span>
                  {h.texto}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}

function ContatosCliente({ clientId }: { clientId: Id }) {
  const { store } = useCrm();
  const [add, setAdd] = useState(false);
  const [q, setQ] = useState("");
  const list = store.contacts.filter((c) => c.clientId === clientId).filter((c) => !q || norm(`${c.nome} ${c.cargo} ${c.departamento}`).includes(norm(q)));
  return (
    <section className={cn(card, "p-4 sm:p-5")}>
      <div className="flex flex-wrap items-center gap-2">
        <SearchBox value={q} onChange={setQ} placeholder="Buscar por nome, cargo ou departamento" />
        <Btn kind="dark" onClick={() => setAdd(true)}>
          <Plus /> Contato
        </Btn>
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {list.map((c) => (
          <ContactCard key={c.id} c={c} />
        ))}
      </div>
      {!list.length && <p className="mt-3 text-sm text-neutral-400">Nenhum contato.</p>}
      {add && <ContactForm clientId={clientId} onClose={() => setAdd(false)} />}
    </section>
  );
}

function ListaNegocios({ clientId, kind }: { clientId: Id; kind: "projetos" | "oportunidades" }) {
  const { store } = useCrm();
  const [add, setAdd] = useState(false);
  const list = store.deals
    .filter((d) => d.clientId === clientId && (kind === "projetos" ? !isOpportunity(d) : isOpportunity(d)))
    .sort((a, b) => b.dataEntrada.localeCompare(a.dataEntrada));
  return (
    <section className={cn(card, "p-4 sm:p-5")}>
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-semibold text-ink">{kind === "projetos" ? "Projetos, editais e demandas" : "Oportunidades (projetos com GO)"}</h3>
        {kind === "projetos" && (
          <Btn kind="dark" className="ml-auto h-8 px-3" onClick={() => setAdd(true)}>
            <Plus /> Projeto
          </Btn>
        )}
      </div>
      {kind === "oportunidades" && <p className="mt-1 text-xs text-neutral-500">Toda oportunidade nasce de um projeto que recebeu GO, no mesmo registro.</p>}
      <ul className="mt-3 space-y-2">
        {list.map((d) => (
          <DealRow key={d.id} d={d} />
        ))}
        {!list.length && <li className="text-sm text-neutral-400">{kind === "projetos" ? "Nenhum projeto." : "Nenhuma oportunidade ainda."}</li>}
      </ul>
      {add && <DealForm clientId={clientId} onClose={() => setAdd(false)} />}
    </section>
  );
}

function Contratacoes({ c }: { c: Client }) {
  const { store } = useCrm();
  const upd = (list: Client["contratacoes"]) => store.patchClient(c.id, { contratacoes: list });
  const total = c.contratacoes.reduce((s, x) => s + (x.valor ?? 0), 0);
  return (
    <section className={cn(card, "p-4 sm:p-5")}>
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-semibold text-ink">Contratações anteriores</h3>
        <Chip>{c.contratacoes.length}</Chip>
        {total > 0 && <span className="text-xs text-neutral-500">{money(total)}</span>}
        <Btn className="ml-auto h-8 px-3" onClick={() => upd([...c.contratacoes, { id: uid(), objeto: "", fornecedor: "", valor: null, ano: "", fonte: "" }])}>
          <Plus /> Contratação
        </Btn>
      </div>
      <div className="mt-3 space-y-2">
        {c.contratacoes.map((x) => {
          const set = (k: keyof typeof x, v: string | number | null) => upd(c.contratacoes.map((y) => (y.id === x.id ? { ...y, [k]: v } : y)));
          return (
            <div key={x.id} className="grid gap-2 rounded-2xl bg-neutral-50 p-2 sm:grid-cols-[2fr_1.3fr_1fr_.6fr_1fr_auto]">
              <input className={inp} placeholder="Objeto" value={x.objeto} onChange={(e) => set("objeto", e.target.value)} />
              <input className={inp} placeholder="Fornecedor" value={x.fornecedor} onChange={(e) => set("fornecedor", e.target.value)} />
              <input className={inp} placeholder="Valor" defaultValue={x.valor == null ? "" : String(x.valor).replace(".", ",")} onBlur={(e) => set("valor", parseMoney(e.target.value))} />
              <input className={inp} placeholder="Ano" value={x.ano} onChange={(e) => set("ano", e.target.value)} />
              <input className={inp} placeholder={c.sector === "publico" ? "Fonte (PNCP, contrato nº)" : "Fonte"} value={x.fonte} onChange={(e) => set("fonte", e.target.value)} />
              <button aria-label="Remover contratação" onClick={() => upd(c.contratacoes.filter((y) => y.id !== x.id))} className="grid h-10 w-10 place-items-center rounded-xl text-neutral-400 hover:bg-rose-50 hover:text-rose-600">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          );
        })}
        {!c.contratacoes.length && <p className="text-sm text-neutral-400">Histórico de contratos do cliente (objeto, fornecedor, valor, ano, fonte).</p>}
      </div>
    </section>
  );
}

function Anotacoes({ c }: { c: Client }) {
  const { store } = useCrm();
  const [t, setT] = useState("");
  return (
    <section className={cn(card, "p-4 sm:p-5")}>
      <textarea rows={3} value={t} onChange={(e) => setT(e.target.value)} placeholder="Escreva uma anotação sobre o cliente…" className={cn(inp, "resize-y")} />
      <div className="mt-2 flex justify-end">
        <Btn kind="dark" disabled={!t.trim()} onClick={() => (store.addNote(c.id, t), setT(""))}>
          <Plus /> Anotar
        </Btn>
      </div>
      <ul className="mt-4 space-y-2">
        {c.notas.map((n) => (
          <li key={n.id} className="group rounded-2xl bg-neutral-50 p-3">
            <p className="whitespace-pre-line text-sm text-ink">{n.texto}</p>
            <p className="mt-1 flex items-center text-xs text-neutral-400">
              {fmtDay(n.at)} · {n.autor}
              <button onClick={() => window.confirm("Apagar anotação?") && store.removeNote(c.id, n.id)} className="ml-auto hidden text-rose-500 group-hover:inline">
                Apagar
              </button>
            </p>
          </li>
        ))}
        {!c.notas.length && <li className="text-sm text-neutral-400">Sem anotações.</li>}
      </ul>
    </section>
  );
}

/* ---------------- aba geral de contatos ---------------- */
export function ContatosTab() {
  const { store, sector } = useCrm();
  const [q, setQ] = useState("");
  const [f, setF] = useState({ cliente: "", cargo: "", dep: "", classe: "" });
  const [add, setAdd] = useState(false);
  const list = store.contacts
    .filter((c) => {
      const cl = store.clients.find((x) => x.id === c.clientId);
      if (sector !== "todos" && cl?.sector !== sector) return false;
      if (f.cliente && c.clientId !== f.cliente) return false;
      if (f.cargo && !norm(c.cargo).includes(norm(f.cargo))) return false;
      if (f.dep && !norm(c.departamento).includes(norm(f.dep))) return false;
      if (f.classe && !c.classificacoes.includes(f.classe)) return false;
      if (q && !norm(`${c.nome} ${c.cargo} ${c.departamento} ${clientName(cl)}`).includes(norm(q))) return false;
      return true;
    })
    .sort((a, b) => a.nome.localeCompare(b.nome));
  return (
    <div className="space-y-4">
      <div className={cn(card, "space-y-3 p-3 sm:p-4")}>
        <div className="flex flex-wrap gap-2">
          <SearchBox value={q} onChange={setQ} placeholder="Buscar por nome" />
          <Btn kind="dark" onClick={() => setAdd(true)} disabled={!store.clients.length}>
            <Plus /> Contato
          </Btn>
        </div>
        <div className="flex flex-wrap gap-2">
          <Select label="Cliente" value={f.cliente} onChange={(v) => setF((x) => ({ ...x, cliente: v }))}>
            <option value="">Todos os clientes</option>
            {store.clients.map((c) => (
              <option key={c.id} value={c.id}>
                {clientName(c)}
              </option>
            ))}
          </Select>
          <input value={f.cargo} onChange={(e) => setF((x) => ({ ...x, cargo: e.target.value }))} placeholder="Cargo" className={cn(inp, "w-40 rounded-full bg-white")} />
          <input value={f.dep} onChange={(e) => setF((x) => ({ ...x, dep: e.target.value }))} placeholder="Departamento" className={cn(inp, "w-44 rounded-full bg-white")} />
          <Select label="Classificação" value={f.classe} onChange={(v) => setF((x) => ({ ...x, classe: v }))}>
            <option value="">Toda classificação</option>
            {store.config.classificacoes.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </Select>
        </div>
      </div>
      {!store.contacts.length ? (
        <Empty icon={<Users />} title="Nenhum contato ainda" text="Todo contato pertence a um cliente. Cadastre pelo organograma do cliente ou aqui." />
      ) : (
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((c) => (
            <ContactCard key={c.id} c={c} showClient />
          ))}
          {!list.length && <p className="text-sm text-neutral-400">Nenhum contato com esses filtros.</p>}
        </div>
      )}
      {add && <ContactForm clientId={f.cliente || undefined} onClose={() => setAdd(false)} />}
    </div>
  );
}

