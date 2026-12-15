/**
 * Contatos e organograma visual: pessoas ligadas ao superior, arrastar para mudar a hierarquia,
 * ficha individual com histórico de relacionamento e oportunidades.
 */
import { useMemo, useRef, useState, type ReactNode } from "react";
import { Mail, Minus, Pencil, Phone, Plus, Star, Trash2, Users, ZoomIn } from "lucide-react";
import { cn } from "@/lib/utils";
import { IMPORTANCIA, clientName, dealName, emptyContact, fmtDay, isOpportunity, isStrategic, type Contact, type Id, type Importancia } from "./model";
import { ActivityPanel } from "./Atividades";
import { Btn, Chip, Empty, ErrorLine, Field, Modal, card, colorOf, inp, useCrm } from "./ui";
import { PersonFace, PersonTemp } from "./marca";
import { LEVELS } from "@/features/stefanini/perfil";

/* ---------------- formulário ---------------- */
export function ContactForm({ initial, clientId, superiorId, onClose }: { initial?: Contact; clientId?: Id; superiorId?: Id; onClose: () => void }) {
  const { store, look } = useCrm();
  const [c, setC] = useState<Contact>(() => initial ?? { ...emptyContact(clientId ?? store.clients[0]?.id ?? ""), superiorId });
  const [err, setErr] = useState<string | null>(null);
  const set = <K extends keyof Contact>(k: K, v: Contact[K]) => setC((x) => ({ ...x, [k]: v }));
  const peers = store.contacts.filter((x) => x.clientId === c.clientId && x.id !== c.id);
  const depts = [...new Set(store.contacts.filter((x) => x.clientId === c.clientId).map((x) => x.departamento).filter(Boolean))];
  const save = () => {
    const e = store.saveContact({ ...c, nome: c.nome.trim() });
    if (e) return setErr(e);
    onClose();
  };
  return (
    <Modal
      title={initial ? `Editar · ${initial.nome}` : "Nova pessoa"}
      onClose={onClose}
      footer={
        <>
          {initial && (
            <Btn kind="ghost" className="text-rose-600" onClick={() => window.confirm(`Remover ${c.nome}? Quem responde a ela passa a responder ao superior dela.`) && (store.removeContact(c.id), onClose())}>
              <Trash2 /> Remover
            </Btn>
          )}
          <span className="flex-1" />
          <Btn onClick={onClose}>Cancelar</Btn>
          <Btn kind="dark" onClick={save}>
            Salvar
          </Btn>
        </>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        {!initial && !clientId && (
          <Field label="Cliente" req className="sm:col-span-2">
            <select value={c.clientId} onChange={(e) => setC((x) => ({ ...x, clientId: e.target.value, superiorId: undefined }))} className={inp}>
              <option value="">Escolha…</option>
              {store.clients.map((x) => (
                <option key={x.id} value={x.id}>
                  {clientName(x)}
                </option>
              ))}
            </select>
          </Field>
        )}
        <Field label="Nome" req>
          <input autoFocus value={c.nome} onChange={(e) => set("nome", e.target.value)} className={inp} />
        </Field>
        <Field label="Cargo">
          <input value={c.cargo} onChange={(e) => set("cargo", e.target.value)} className={inp} />
        </Field>
        <Field label="Departamento / secretaria">
          <input value={c.departamento} onChange={(e) => set("departamento", e.target.value)} className={inp} list="crm-depts" />
          <datalist id="crm-depts">
            {depts.map((d) => (
              <option key={d} value={d} />
            ))}
          </datalist>
        </Field>
        <Field label="Área de atuação">
          <input value={c.area} onChange={(e) => set("area", e.target.value)} className={inp} />
        </Field>
        <Field label="E-mail">
          <input type="email" value={c.email} onChange={(e) => set("email", e.target.value)} className={inp} />
        </Field>
        <Field label="Telefone">
          <input value={c.telefone} onChange={(e) => set("telefone", e.target.value)} className={inp} />
        </Field>
        <Field label="Superior hierárquico" className="sm:col-span-2">
          <select value={c.superiorId ?? ""} onChange={(e) => set("superiorId", e.target.value || undefined)} className={inp}>
            <option value="">Ninguém (topo do organograma)</option>
            {peers.map((x) => (
              <option key={x.id} value={x.id}>
                {x.nome}
                {x.cargo ? ` · ${x.cargo}` : ""}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Nível de influência">
          <div className="flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                type="button"
                key={n}
                aria-label={`Influência ${n}`}
                onClick={() => set("influencia", c.influencia === n ? 0 : n)}
                className={cn("h-8 flex-1 rounded-xl text-sm", n <= c.influencia ? "bg-ink text-acid" : "bg-neutral-100 text-neutral-400")}
              >
                {n}
              </button>
            ))}
          </div>
        </Field>
        <Field label="Importância estratégica">
          <select value={c.importancia} onChange={(e) => set("importancia", e.target.value as Importancia)} className={inp}>
            {(Object.keys(IMPORTANCIA) as Importancia[]).map((k) => (
              <option key={k} value={k}>
                {IMPORTANCIA[k].label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Classificação (opcional)" className="sm:col-span-2" hint="configurável em ⚙">
          <div className="flex flex-wrap gap-1.5">
            {store.config.classificacoes.map((k) => {
              const on = c.classificacoes.includes(k);
              return (
                <button
                  type="button"
                  key={k}
                  onClick={() => set("classificacoes", on ? c.classificacoes.filter((x) => x !== k) : [...c.classificacoes, k])}
                  className={cn("rounded-full px-3 py-1 text-xs", on ? "bg-ink text-white" : "bg-neutral-100 text-neutral-600")}
                >
                  {k}
                </button>
              );
            })}
          </div>
        </Field>
        <Field label="Observações" className="sm:col-span-2">
          <textarea rows={3} value={c.obs} onChange={(e) => set("obs", e.target.value)} className={cn(inp, "resize-y")} />
        </Field>
        {look && (
          <>
            <Field label="Temperatura do relacionamento" hint={c.temp === undefined ? "automática (pelas conversas)" : `${c.temp}°`}>
              <span className="flex items-center gap-2">
                <input type="range" min={0} max={100} step={5} value={c.temp ?? 50} onChange={(e) => set("temp", Number(e.target.value))} className="flex-1 accent-[#ff8a1e]" aria-label="Temperatura" />
                {c.temp !== undefined && (
                  <button type="button" className="text-xs text-neutral-500 hover:text-ink" onClick={() => set("temp", undefined)}>
                    automática
                  </button>
                )}
              </span>
            </Field>
            <Field label="Nível de relacionamento">
              <select value={c.nivel ?? ""} onChange={(e) => set("nivel", e.target.value ? Number(e.target.value) : undefined)} className={inp}>
                <option value="">Não avaliado</option>
                {LEVELS.map((l) => (
                  <option key={l.n} value={l.n}>
                    {l.n} · {l.label} ({l.hint})
                  </option>
                ))}
              </select>
            </Field>
            <label className="flex items-center gap-2 text-sm sm:col-span-2">
              <input type="checkbox" checked={!!c.principal} onChange={(e) => set("principal", e.target.checked || undefined)} /> Contato principal do cliente
            </label>
          </>
        )}
      </div>
      <div className="mt-3">
        <ErrorLine msg={err} />
      </div>
    </Modal>
  );
}

export const Influence = ({ n }: { n: number }) =>
  n ? (
    <span className="inline-flex gap-0.5" title={`Influência ${n}/5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className={cn("h-1.5 w-1.5 rounded-full", i <= n ? "bg-ink" : "bg-neutral-300")} />
      ))}
    </span>
  ) : null;

/* ---------------- ficha individual ---------------- */
export function PersonSheet({ id, onClose }: { id: Id; onClose: () => void }) {
  const { store, go } = useCrm();
  const [edit, setEdit] = useState(false);
  const c = store.contacts.find((x) => x.id === id);
  if (!c) return null;
  const client = store.clients.find((x) => x.id === c.clientId);
  const sup = store.contacts.find((x) => x.id === c.superiorId);
  const subs = store.contacts.filter((x) => x.superiorId === c.id);
  const deals = store.deals.filter((d) => d.contatoIds.includes(c.id) || d.opp?.contatoId === c.id);
  const hist = store.log.filter((l) => l.contatoId === c.id).slice(-8).reverse();
  const Row = ({ k, v }: { k: string; v?: ReactNode }) =>
    v ? (
      <div>
        <dt className="text-xs text-neutral-500">{k}</dt>
        <dd className="text-sm text-ink">{v}</dd>
      </div>
    ) : null;
  return (
    <Modal
      wide
      title={
        <span className="flex items-center gap-3">
          <PersonFace c={c} size={34} ring={isStrategic(c)} />
          {c.nome}
        </span>
      }
      onClose={onClose}
      footer={
        <>
          <Btn
            onClick={() => {
              onClose();
              go({ k: "cliente", id: c.clientId, sub: "organograma" });
            }}
          >
            <Users /> Ver no organograma
          </Btn>
          <span className="flex-1" />
          <Btn kind="dark" onClick={() => setEdit(true)}>
            <Pencil /> Editar
          </Btn>
        </>
      }
    >
      <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr]">
        <div className="space-y-4">
          <section className={cn(card, "p-4")}>
            <p className="text-sm text-neutral-500">
              {c.cargo || "Cargo não informado"}
              {c.departamento && ` · ${c.departamento}`}
            </p>
            <p className="text-sm font-medium text-ink">{clientName(client)}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              <Chip cls={IMPORTANCIA[c.importancia].cls}>Importância {IMPORTANCIA[c.importancia].label.toLowerCase()}</Chip>
              {isStrategic(c) && (
                <Chip cls="bg-acid text-ink">
                  <Star className="h-3 w-3" /> Estratégica
                </Chip>
              )}
              {c.classificacoes.map((k) => (
                <Chip key={k}>{k}</Chip>
              ))}
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-3">
              <Row k="Influência" v={c.influencia ? <Influence n={c.influencia} /> : undefined} />
              <Row k="Área de atuação" v={c.area} />
              <Row
                k="E-mail"
                v={
                  c.email && (
                    <a className="inline-flex items-center gap-1 hover:underline" href={`mailto:${c.email}`}>
                      <Mail className="h-3.5 w-3.5" /> {c.email}
                    </a>
                  )
                }
              />
              <Row
                k="Telefone"
                v={
                  c.telefone && (
                    <a className="inline-flex items-center gap-1 hover:underline" href={`tel:${c.telefone.replace(/[^\d+]/g, "")}`}>
                      <Phone className="h-3.5 w-3.5" /> {c.telefone}
                    </a>
                  )
                }
              />
              <Row k="Responde a" v={sup ? `${sup.nome}${sup.cargo ? ` · ${sup.cargo}` : ""}` : "Topo do organograma"} />
              <Row k="Equipe direta" v={subs.length ? subs.map((s) => s.nome).join(", ") : undefined} />
            </dl>
            {c.obs && <p className="mt-3 whitespace-pre-line rounded-2xl bg-neutral-50 p-3 text-sm text-neutral-700">{c.obs}</p>}
          </section>
          <section className={cn(card, "p-4")}>
            <h3 className="font-semibold text-ink">Oportunidades e projetos</h3>
            <ul className="mt-2 space-y-1.5">
              {deals.map((d) => (
                <li key={d.id}>
                  <button
                    onClick={() => {
                      onClose();
                      go({ k: "negocio", id: d.id });
                    }}
                    className="flex w-full items-center gap-2 rounded-xl bg-neutral-50 px-3 py-2 text-left text-sm hover:bg-neutral-100"
                  >
                    <span className="min-w-0 flex-1 truncate">{dealName(d)}</span>
                    <Chip cls={isOpportunity(d) ? "bg-emerald-100 text-emerald-800" : "bg-violet-100 text-violet-800"}>{isOpportunity(d) ? "Oportunidade" : "Projeto"}</Chip>
                  </button>
                </li>
              ))}
              {!deals.length && <li className="text-sm text-neutral-400">Nenhuma ainda.</li>}
            </ul>
          </section>
          {hist.length > 0 && (
            <section className={cn(card, "p-4")}>
              <h3 className="font-semibold text-ink">Histórico</h3>
              <ul className="mt-2 space-y-1 text-sm text-neutral-600">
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
        <ActivityPanel ctx={{ clientId: c.clientId, contatoId: c.id }} title="Histórico de relacionamento" />
      </div>
      {edit && <ContactForm initial={c} onClose={() => setEdit(false)} />}
    </Modal>
  );
}

/* ---------------- organograma visual ---------------- */
const W = 208;
const H = 92;
const GX = 20;
const GY = 54;
interface Pos {
  c: Contact;
  x: number;
  y: number;
}
function layout(list: Contact[]) {
  const ids = new Set(list.map((c) => c.id));
  const kids = new Map<string, Contact[]>();
  const roots: Contact[] = [];
  for (const c of list) {
    if (c.superiorId && ids.has(c.superiorId)) kids.set(c.superiorId, [...(kids.get(c.superiorId) ?? []), c]);
    else roots.push(c);
  }
  const width = new Map<string, number>();
  const measure = (c: Contact): number => {
    const k = kids.get(c.id) ?? [];
    const w = k.length ? Math.max(W, k.reduce((s, x) => s + measure(x), 0) + GX * (k.length - 1)) : W;
    width.set(c.id, w);
    return w;
  };
  roots.forEach(measure);
  const out: Pos[] = [];
  let depth = 0;
  const place = (c: Contact, left: number, level: number) => {
    const w = width.get(c.id)!;
    out.push({ c, x: left + (w - W) / 2, y: level * (H + GY) });
    depth = Math.max(depth, level);
    let l = left + (w - ((kids.get(c.id) ?? []).reduce((s, x) => s + width.get(x.id)!, 0) + GX * Math.max(0, (kids.get(c.id) ?? []).length - 1))) / 2;
    for (const k of kids.get(c.id) ?? []) {
      place(k, l, level + 1);
      l += width.get(k.id)! + GX;
    }
  };
  let left = 0;
  for (const r of roots) {
    place(r, left, 0);
    left += width.get(r.id)! + GX * 2;
  }
  return { pos: out, w: Math.max(left - GX * 2, W), h: (depth + 1) * (H + GY) - GY };
}

export function Organograma({ clientId }: { clientId: Id }) {
  const { store, person } = useCrm();
  const [zoom, setZoom] = useState(1);
  const [dept, setDept] = useState("");
  const [form, setForm] = useState<{ c?: Contact; sup?: Id } | null>(null);
  const [drag, setDrag] = useState<Id | null>(null);
  const [over, setOver] = useState<Id | "topo" | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const all = store.contacts.filter((c) => c.clientId === clientId);
  const depts = [...new Set(all.map((c) => c.departamento).filter(Boolean))].sort();
  const { pos, w, h } = useMemo(() => layout(all), [all]);
  const at = new Map(pos.map((p) => [p.c.id, p]));

  const move = (id: Id, sup: Id | undefined) => {
    const c = store.contacts.find((x) => x.id === id);
    if (!c || c.superiorId === sup || id === sup) return;
    setErr(store.saveContact({ ...c, superiorId: sup }));
  };

  if (!all.length)
    return (
      <>
        <Empty
          icon={<Users />}
          title="Organograma vazio"
          text="Cadastre as pessoas do cliente e ligue cada uma ao seu superior. Depois é só arrastar um cartão sobre outro para mudar a hierarquia."
          action={
            <Btn kind="dark" onClick={() => setForm({})}>
              <Plus /> Primeira pessoa
            </Btn>
          }
        />
        {form && <ContactForm clientId={clientId} onClose={() => setForm(null)} />}
      </>
    );

  return (
    <section className={cn(card, "p-3 sm:p-4")}>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Btn kind="dark" className="h-8 px-3" onClick={() => setForm({})}>
          <Plus /> Pessoa
        </Btn>
        <select aria-label="Destacar departamento" value={dept} onChange={(e) => setDept(e.target.value)} className={cn(inp, "h-8 w-auto rounded-full bg-white py-0")}>
          <option value="">Todos os departamentos</option>
          {depts.map((d) => (
            <option key={d}>{d}</option>
          ))}
        </select>
        <span className="hidden text-xs text-neutral-500 md:inline">Arraste um cartão sobre outro para mudar o superior. Solte no topo para deixar sem superior.</span>
        <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-neutral-100 p-1">
          <button aria-label="Diminuir" onClick={() => setZoom((z) => Math.max(0.5, +(z - 0.1).toFixed(1)))} className="grid h-7 w-7 place-items-center rounded-full hover:bg-white">
            <Minus className="h-3.5 w-3.5" />
          </button>
          <button onClick={() => setZoom(1)} className="min-w-[44px] text-xs tabular-nums" title="Tamanho normal">
            {Math.round(zoom * 100)}%
          </button>
          <button aria-label="Aumentar" onClick={() => setZoom((z) => Math.min(1.4, +(z + 0.1).toFixed(1)))} className="grid h-7 w-7 place-items-center rounded-full hover:bg-white">
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
        </span>
      </div>
      <ErrorLine msg={err} />
      {drag && (
        <div
          onDragOver={(e) => (e.preventDefault(), setOver("topo"))}
          onDragLeave={() => setOver(null)}
          onDrop={(e) => {
            e.preventDefault();
            move(drag, undefined);
            setDrag(null);
            setOver(null);
          }}
          className={cn("mb-2 rounded-2xl border-2 border-dashed py-2 text-center text-xs", over === "topo" ? "border-ink bg-acid/30" : "border-neutral-300 text-neutral-500")}
        >
          Solte aqui para colocar no topo (sem superior)
        </div>
      )}
      <div ref={box} className="overflow-auto rounded-2xl bg-[radial-gradient(circle,#e5e5e0_1px,transparent_1px)] [background-size:16px_16px] p-4" style={{ maxHeight: "70vh" }}>
        <div style={{ width: w * zoom, height: h * zoom }} className="relative mx-auto">
          <div style={{ width: w, height: h, transform: `scale(${zoom})`, transformOrigin: "0 0" }} className="absolute left-0 top-0">
            <svg width={w} height={h} className="pointer-events-none absolute inset-0" aria-hidden>
              {pos.map(({ c, x, y }) => {
                const p = c.superiorId ? at.get(c.superiorId) : undefined;
                if (!p) return null;
                const x1 = p.x + W / 2;
                const y1 = p.y + H;
                const x2 = x + W / 2;
                const my = y1 + GY / 2;
                return <path key={c.id} d={`M${x1},${y1} V${my} H${x2} V${y}`} fill="none" stroke="#a3a3a3" strokeWidth={1.5} />;
              })}
            </svg>
            {pos.map(({ c, x, y }) => {
              const dim = dept && c.departamento !== dept;
              const strategic = isStrategic(c);
              return (
                <div
                  key={c.id}
                  draggable
                  onDragStart={(e) => (setDrag(c.id), e.dataTransfer.setData("text/plain", c.id), (e.dataTransfer.effectAllowed = "move"))}
                  onDragEnd={() => (setDrag(null), setOver(null))}
                  onDragOver={(e) => drag && drag !== c.id && (e.preventDefault(), setOver(c.id))}
                  onDragLeave={() => over === c.id && setOver(null)}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (drag) move(drag, c.id);
                    setDrag(null);
                    setOver(null);
                  }}
                  style={{ left: x, top: y, width: W, height: H }}
                  className={cn(
                    "group absolute flex cursor-grab flex-col overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-black/5 transition active:cursor-grabbing",
                    strategic && "ring-2 ring-acid",
                    over === c.id && "scale-105 ring-2 ring-ink",
                    drag === c.id && "opacity-40",
                    dim && "opacity-30"
                  )}
                >
                  <span className="h-1.5 w-full" style={{ background: c.departamento ? colorOf(c.departamento) : "#e5e5e5" }} />
                  <button onClick={() => person(c.id)} className="flex min-h-0 flex-1 items-center gap-2 px-2.5 text-left">
                    <PersonFace c={c} size={34} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1 truncate text-[13px] font-semibold text-ink">
                        {strategic && <Star className="h-3 w-3 shrink-0 fill-acid text-ink" />}
                        <span className="truncate">{c.nome}</span>
                      </span>
                      <span className="block truncate text-[11px] text-neutral-500">{c.cargo || "—"}</span>
                      <span className="block truncate text-[10.5px] text-neutral-400">{c.departamento}</span>
                    </span>
                  </button>
                  <span className="flex items-center gap-1 px-2.5 pb-1.5">
                    {c.classificacoes.slice(0, 2).map((k) => (
                      <span key={k} className="truncate rounded-full bg-neutral-100 px-1.5 text-[10px] text-neutral-600">
                        {k}
                      </span>
                    ))}
                    <span className="ml-auto">
                      <Influence n={c.influencia} />
                    </span>
                  </span>
                  <span className="absolute right-1 top-2 hidden gap-0.5 group-hover:flex">
                    <button title="Adicionar subordinado" aria-label={`Adicionar pessoa abaixo de ${c.nome}`} onClick={() => setForm({ sup: c.id })} className="grid h-6 w-6 place-items-center rounded-full bg-ink text-white">
                      <Plus className="h-3 w-3" />
                    </button>
                    <button title="Editar" aria-label={`Editar ${c.nome}`} onClick={() => setForm({ c })} className="grid h-6 w-6 place-items-center rounded-full bg-white text-ink ring-1 ring-black/10">
                      <Pencil className="h-3 w-3" />
                    </button>
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      {depts.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2 text-xs text-neutral-600">
          {depts.map((d) => (
            <button key={d} onClick={() => setDept(dept === d ? "" : d)} className={cn("inline-flex items-center gap-1.5 rounded-full px-2 py-0.5", dept === d ? "bg-ink text-white" : "bg-neutral-100")}>
              <span className="h-2 w-2 rounded-full" style={{ background: colorOf(d) }} />
              {d} · {all.filter((c) => c.departamento === d).length}
            </button>
          ))}
          <span className="inline-flex items-center gap-1 rounded-full bg-acid/40 px-2 py-0.5">
            <Star className="h-3 w-3" /> pessoa estratégica
          </span>
        </div>
      )}
      {form && <ContactForm initial={form.c} clientId={clientId} superiorId={form.sup} onClose={() => setForm(null)} />}
    </section>
  );
}

/* ---------------- lista de contatos (ficha do cliente e aba geral) ---------------- */
export function ContactCard({ c, showClient }: { c: Contact; showClient?: boolean }) {
  const { store, person } = useCrm();
  const client = store.clients.find((x) => x.id === c.clientId);
  const sup = store.contacts.find((x) => x.id === c.superiorId);
  const nOpp = store.deals.filter((d) => isOpportunity(d) && (d.contatoIds.includes(c.id) || d.opp?.contatoId === c.id)).length;
  return (
    <button onClick={() => person(c.id)} className="flex w-full items-start gap-3 rounded-2xl bg-white p-3.5 text-left ring-1 ring-black/5 transition hover:shadow-md">
      <PersonFace c={c} size={40} ring={isStrategic(c)} />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1 font-medium text-ink">
          <span className="truncate">{c.nome}</span>
          {isStrategic(c) && <Star className="h-3.5 w-3.5 shrink-0 fill-acid text-ink" />}
        </span>
        <span className="block truncate text-xs text-neutral-500">
          {c.cargo || "Cargo não informado"}
          {c.departamento && ` · ${c.departamento}`}
        </span>
        {showClient && <span className="block truncate text-xs font-medium text-ink">{clientName(client)}</span>}
        <span className="mt-1.5 flex flex-wrap items-center gap-1">
          {c.classificacoes.map((k) => (
            <Chip key={k}>{k}</Chip>
          ))}
          {nOpp > 0 && <Chip cls="bg-emerald-100 text-emerald-800">{nOpp} oport.</Chip>}
          <Influence n={c.influencia} />
        </span>
        <PersonTemp c={c} />
        {sup && <span className="mt-1 block truncate text-[11px] text-neutral-400">Responde a {sup.nome}</span>}
      </span>
    </button>
  );
}
