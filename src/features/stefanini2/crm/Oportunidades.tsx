/**
 * Oportunidades: só negócios com GO. Organizadas por ano (ano de conversão), com Kanban
 * dos estágios comerciais + colunas de Ganhas e Perdidas.
 */
import { useMemo, useState } from "react";
import { Cloud, GripVertical, KanbanSquare, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { CLOSE, clientName, dealName, emptyDeal, fmtDayShort, isOpportunity, money, norm, oppYear, today, yearOf, yearsOf, type CloseResult, type Deal, type Id } from "./model";
import { Btn, Chip, Empty, ErrorLine, Field, Modal, PeopleList, SearchBox, Select, YearBlock, card, inp, useCrm } from "./ui";

/* ---------------- encerrar (ganha / perdida / NO GO) ---------------- */
export function CloseModal({ d, initial, onClose }: { d: Deal; initial?: CloseResult; onClose: () => void }) {
  const { store } = useCrm();
  const [r, setR] = useState<CloseResult>(initial ?? "ganha");
  const [motivo, setMotivo] = useState("");
  const [data, setData] = useState(today());
  const [err, setErr] = useState<string | null>(null);
  return (
    <Modal
      title={`Encerrar · ${dealName(d)}`}
      onClose={onClose}
      footer={
        <>
          <span className="flex-1" />
          <Btn onClick={onClose}>Cancelar</Btn>
          <Btn
            kind={r === "nogo" ? "danger" : "dark"}
            onClick={() => {
              const e = store.closeOpp(d.id, r, motivo, data);
              if (e) return setErr(e);
              onClose();
            }}
          >
            Encerrar
          </Btn>
        </>
      }
    >
      <div className="space-y-3">
        <div className="grid grid-cols-3 gap-2">
          {(Object.keys(CLOSE) as CloseResult[]).map((k) => (
            <button key={k} onClick={() => setR(k)} className={cn("rounded-2xl px-2 py-3 text-sm font-medium transition", r === k ? CLOSE[k].cls : "bg-white text-neutral-600 ring-1 ring-black/10")}>
              {k === "nogo" ? "NO GO" : CLOSE[k].label}
            </button>
          ))}
        </div>
        {r === "nogo" && <p className="rounded-2xl bg-rose-50 p-3 text-sm text-rose-900">Desistimos depois do GO. A oportunidade sai do pipeline e vai para a central de NO GO, com a origem identificada.</p>}
        <div className="grid gap-3 sm:grid-cols-[1fr_180px]">
          <Field label="Motivo" req>
            <input autoFocus value={motivo} onChange={(e) => setMotivo(e.target.value)} className={inp} placeholder={r === "ganha" ? "Melhor preço, solução técnica…" : r === "perdida" ? "Preço, inabilitação, concorrente…" : "Sem verba, prioridade mudou…"} />
          </Field>
          <Field label="Data" hint={`ano ${yearOf(data) ?? "—"}`}>
            <input type="date" value={data} onChange={(e) => setData(e.target.value)} className={inp} />
          </Field>
        </div>
        <ErrorLine msg={err} />
      </div>
    </Modal>
  );
}

/* ---------------- nova oportunidade direta (registra o projeto de origem com GO) ---------------- */
function NovaOportunidade({ onClose }: { onClose: () => void }) {
  const { store, go } = useCrm();
  const [d, setD] = useState<Deal>(() => emptyDeal(store.clients.length === 1 ? store.clients[0].id : "", store.me));
  const [just, setJust] = useState("");
  const [err, setErr] = useState<string | null>(null);
  return (
    <Modal
      title="Nova oportunidade"
      onClose={onClose}
      footer={
        <>
          <span className="flex-1" />
          <Btn onClick={onClose}>Cancelar</Btn>
          <Btn
            kind="dark"
            onClick={() => {
              const e = store.createGoDeal(d, just);
              if (e) return setErr(e);
              onClose();
              go({ k: "negocio", id: d.id });
            }}
          >
            Criar com GO
          </Btn>
        </>
      }
    >
      <p className="mb-3 rounded-2xl bg-white p-3 text-sm text-neutral-600">
        Toda oportunidade tem um projeto de origem. Aqui ele é registrado junto, já com GO (para analisar antes, crie um <b>Projeto</b>).
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Cliente" req>
          <select
            value={d.clientId}
            onChange={(e) => {
              const c = store.clients.find((x) => x.id === e.target.value);
              setD((x) => ({ ...x, clientId: e.target.value, tipo: c?.sector ?? x.tipo, orgao: c ? clientName(c) : "" }));
            }}
            className={inp}
          >
            <option value="">Escolha…</option>
            {store.clients.map((c) => (
              <option key={c.id} value={c.id}>
                {clientName(c)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Nome da oportunidade" req>
          <input value={d.nome} onChange={(e) => setD({ ...d, nome: e.target.value })} className={inp} />
        </Field>
        <Field label="Tema principal">
          <input value={d.tema} onChange={(e) => setD({ ...d, tema: e.target.value })} className={inp} list="crm-temas-o" />
          <datalist id="crm-temas-o">
            {store.config.temas.map((t) => (
              <option key={t} value={t} />
            ))}
          </datalist>
        </Field>
        <Field label="Responsável">
          <input value={d.responsavel} onChange={(e) => setD({ ...d, responsavel: e.target.value })} className={inp} list="crm-people-o" />
          <PeopleList id="crm-people-o" people={store.people} />
        </Field>
        <Field label="Justificativa do GO" req className="sm:col-span-2">
          <input value={just} onChange={(e) => setJust(e.target.value)} className={inp} placeholder="Demanda confirmada pelo cliente, renovação…" />
        </Field>
      </div>
      <div className="mt-3">
        <ErrorLine msg={err} />
      </div>
    </Modal>
  );
}

/* ---------------- cartão ---------------- */
function OppCard({ d, onDrag }: { d: Deal; onDrag?: (id: Id | null) => void }) {
  const { store, go } = useCrm();
  const c = store.clients.find((x) => x.id === d.clientId);
  const contact = store.contacts.find((x) => x.id === d.opp!.contatoId);
  const closed = !!d.opp!.encerramento;
  return (
    <div
      draggable={!closed}
      onDragStart={(e) => (e.dataTransfer.setData("text/plain", d.id), onDrag?.(d.id))}
      onDragEnd={() => onDrag?.(null)}
      className={cn("group rounded-2xl bg-white p-3 shadow-sm ring-1 ring-black/5", !closed && "cursor-grab active:cursor-grabbing")}
    >
      <button onClick={() => go({ k: "negocio", id: d.id })} className="block w-full text-left">
        <span className="flex items-start gap-1">
          {!closed && <GripVertical className="mt-0.5 hidden h-3.5 w-3.5 shrink-0 text-neutral-300 sm:block" />}
          <span className="line-clamp-2 text-sm font-medium text-ink">{dealName(d)}</span>
        </span>
        <span className="mt-0.5 block truncate text-xs text-neutral-500">{clientName(c)}</span>
        <span className="mt-2 flex flex-wrap items-center gap-1">
          <Chip cls={d.opp!.valor == null ? "bg-neutral-100 text-neutral-400" : "bg-neutral-100 text-ink"}>{money(d.opp!.valor, true)}</Chip>
          {d.opp!.valorSda != null && <Chip cls="bg-acid text-ink">SDA {money(d.opp!.valorSda, true)}</Chip>}
          {d.opp!.fechamentoPrevisto && !closed && <Chip>fecha {fmtDayShort(d.opp!.fechamentoPrevisto)}</Chip>}
          {d.edital && <Chip className="max-w-full truncate">{d.edital}</Chip>}
          {d.opp!.salesforce?.link && (
            <Chip cls="bg-emerald-100 text-emerald-800">
              <Cloud className="mr-0.5 inline h-3 w-3" /> Salesforce
            </Chip>
          )}
        </span>
        <span className="mt-1.5 block truncate text-[11px] text-neutral-400">
          {d.opp!.responsavel}
          {contact && ` · ${contact.nome}`}
          {closed && ` · ${d.opp!.encerramento!.motivo}`}
        </span>
      </button>
      {!closed && (
        <select
          aria-label="Mudar estágio"
          value={d.opp!.estagio}
          onChange={(e) => store.moveStage(d.id, e.target.value)}
          onClick={(e) => e.stopPropagation()}
          className="mt-2 w-full rounded-xl bg-neutral-50 px-2 py-1 text-xs text-neutral-600 sm:hidden"
        >
          {store.config.estagios.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}

/* ---------------- Kanban de um ano ---------------- */
function Kanban({ list }: { list: Deal[] }) {
  const { store } = useCrm();
  const [drag, setDrag] = useState<Id | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [closing, setClosing] = useState<{ d: Deal; r: CloseResult } | null>(null);
  const open = list.filter((d) => !d.opp!.encerramento);
  const cols = [
    ...store.config.estagios.map((s) => ({ id: s.id, label: s.label, list: open.filter((d) => d.opp!.estagio === s.id), kind: "stage" as const })),
    // oportunidades num estágio que saiu da configuração continuam visíveis
    ...(open.some((d) => !store.config.estagios.some((s) => s.id === d.opp!.estagio))
      ? [{ id: "__outros", label: "Outros estágios", list: open.filter((d) => !store.config.estagios.some((s) => s.id === d.opp!.estagio)), kind: "stage" as const }]
      : []),
    { id: "ganha", label: "Ganhas", list: list.filter((d) => d.opp!.encerramento?.resultado === "ganha"), kind: "ganha" as const },
    { id: "perdida", label: "Perdidas", list: list.filter((d) => d.opp!.encerramento?.resultado === "perdida"), kind: "perdida" as const },
  ];
  const drop = (col: (typeof cols)[number]) => {
    const d = list.find((x) => x.id === drag);
    setDrag(null);
    setOver(null);
    if (!d) return;
    if (col.kind === "stage" && col.id !== "__outros") store.moveStage(d.id, col.id);
    else if (col.kind !== "stage") setClosing({ d, r: col.kind });
  };
  return (
    <>
      <div className="-mx-1 flex gap-3 overflow-x-auto px-1 pb-2 [scrollbar-width:thin]">
        {cols.map((col) => {
          const total = col.list.reduce((s, d) => s + (d.opp!.valor ?? 0), 0);
          const semValor = col.list.filter((d) => d.opp!.valor == null).length;
          return (
            <section
              key={col.id}
              onDragOver={(e) => drag && (e.preventDefault(), setOver(col.id))}
              onDragLeave={() => over === col.id && setOver(null)}
              onDrop={(e) => (e.preventDefault(), drop(col))}
              className={cn(
                "flex w-[248px] shrink-0 flex-col rounded-[22px] p-2.5 transition",
                col.kind === "ganha" ? "bg-emerald-50" : col.kind === "perdida" ? "bg-neutral-200/70" : "bg-neutral-100",
                over === col.id && "ring-2 ring-ink"
              )}
            >
              <header className="px-1.5 pb-2">
                <h4 className="flex items-center gap-2 text-sm font-semibold text-ink">
                  {col.label}
                  <span className="ml-auto text-xs font-normal text-neutral-500">{col.list.length}</span>
                </h4>
                <p className="text-xs text-neutral-500">
                  {money(total, true)}
                  {semValor > 0 && ` · ${semValor} sem valor`}
                </p>
              </header>
              <div className="flex min-h-[60px] flex-1 flex-col gap-2">
                {col.list.map((d) => (
                  <OppCard key={d.id} d={d} onDrag={setDrag} />
                ))}
                {!col.list.length && <p className="px-1.5 text-xs text-neutral-400">{col.kind === "stage" ? "Arraste para cá" : "—"}</p>}
              </div>
            </section>
          );
        })}
      </div>
      {closing && <CloseModal d={closing.d} initial={closing.r} onClose={() => setClosing(null)} />}
    </>
  );
}

/* ---------------- aba ---------------- */
export function OportunidadesTab() {
  const { store, sector } = useCrm();
  const [q, setQ] = useState("");
  const [f, setF] = useState({ cliente: "", responsavel: "", tema: "" });
  const [add, setAdd] = useState(false);
  const all = useMemo(
    () =>
      store.deals
        .filter(isOpportunity)
        .filter((d) => d.opp!.encerramento?.resultado !== "nogo") // NO GO fica na central de NO GO
        .filter((d) => (sector === "todos" || d.tipo === sector) && (!f.cliente || d.clientId === f.cliente) && (!f.responsavel || d.opp!.responsavel === f.responsavel) && (!f.tema || d.tema === f.tema))
        .filter((d) => !q || norm(`${dealName(d)} ${d.nome} ${d.edital} ${d.orgao} ${d.tema} ${clientName(store.clients.find((c) => c.id === d.clientId))}`).includes(norm(q))),
    [store.deals, store.clients, sector, f, q]
  );
  const years = yearsOf(all.map(oppYear));
  const temas = [...new Set(store.deals.map((d) => d.tema).filter(Boolean))].sort();
  return (
    <div className="space-y-4">
      <div className={cn(card, "space-y-3 p-3 sm:p-4")}>
        <div className="flex flex-wrap gap-2">
          <SearchBox value={q} onChange={setQ} placeholder="Buscar oportunidade, cliente, edital" />
          <Btn kind="dark" onClick={() => setAdd(true)} disabled={!store.clients.length}>
            <Plus /> Oportunidade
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
          <Select label="Responsável" value={f.responsavel} onChange={(v) => setF((x) => ({ ...x, responsavel: v }))}>
            <option value="">Todo responsável</option>
            {store.people.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </Select>
          {temas.length > 0 && (
            <Select label="Tema" value={f.tema} onChange={(v) => setF((x) => ({ ...x, tema: v }))}>
              <option value="">Todo tema</option>
              {temas.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </Select>
          )}
          <span className="hidden self-center text-xs text-neutral-500 md:inline">Arraste os cartões entre os estágios. Soltar em Ganhas/Perdidas pede o motivo.</span>
        </div>
      </div>
      {!store.deals.some(isOpportunity) ? (
        <Empty icon={<KanbanSquare />} title="Nenhuma oportunidade ainda" text="Quando um projeto recebe GO, ele aparece aqui automaticamente, com tudo o que já foi cadastrado." />
      ) : (
        years.map((y) => {
          const list = all.filter((d) => oppYear(d) === y);
          const open = list.filter((d) => !d.opp!.encerramento);
          const won = list.filter((d) => d.opp!.encerramento?.resultado === "ganha");
          return (
            <YearBlock
              key={y}
              year={y}
              count={list.length}
              extra={
                <span className="flex flex-wrap gap-1.5 text-xs">
                  <Chip>{open.length} abertas · {money(open.reduce((s, d) => s + (d.opp!.valor ?? 0), 0), true)}</Chip>
                  {won.length > 0 && <Chip cls="bg-emerald-100 text-emerald-800">{won.length} ganhas · {money(won.reduce((s, d) => s + (d.opp!.valor ?? 0), 0), true)}</Chip>}
                </span>
              }
            >
              <Kanban list={list} />
            </YearBlock>
          );
        })
      )}
      {add && <NovaOportunidade onClose={() => setAdd(false)} />}
    </div>
  );
}
