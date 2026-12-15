/**
 * Documentos: um registro por documento (com versões), associado ao cliente e, se quiser,
 * a vários projetos/oportunidades. Aparece no repositório e nas fichas sem ser copiado.
 */
import { useMemo, useState } from "react";
import { Download, ExternalLink, FileText, FileUp, History, Link2, Pencil, Plus, Sparkles, Trash2, Upload, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { load } from "@/lib/storage";
import { DOC_TYPES, clientName, currentVersion, dealName, fmtDay, isOpportunity, nowIso, today, uid, type Doc, type DocVersion, type Id } from "./model";
import { MAX_FILE, deleteFiles, fmtSize, openFile, uploadFile } from "./files";
import { Btn, Chip, Empty, ErrorLine, Field, Modal, SearchBox, Select, card, inp, useCrm } from "./ui";

type Ctx = { clientId?: Id; dealId?: Id };

export function DocForm({ initial, ctx, onClose, defaultType, initialFiles }: { initial?: Doc; ctx: Ctx; onClose: () => void; defaultType?: string; initialFiles?: File[] }) {
  const { store } = useCrm();
  const deal0 = ctx.dealId ? store.deals.find((d) => d.id === ctx.dealId) : undefined;
  const [d, setD] = useState<Doc>(
    () =>
      initial ?? {
        id: uid(),
        clientId: ctx.clientId ?? deal0?.clientId ?? "",
        dealIds: ctx.dealId ? [ctx.dealId] : [],
        nome: "",
        tipo: defaultType ?? (deal0?.tipo === "publico" ? "Edital" : "PDTI"),
        dataDocumento: today(),
        validadeInicio: "",
        validadeFim: "",
        obs: "",
        versoes: [],
        leitura: { status: "nao_lido" },
        criadoEm: nowIso(),
        origem: deal0 ? (isOpportunity(deal0) ? "oportunidade" : "projeto") : "cliente",
      }
  );
  const [files, setFiles] = useState<File[]>(() => (initial ? [] : (initialFiles ?? []).filter((f) => f.size <= MAX_FILE)));
  const file = files[0] ?? null;
  const [link, setLink] = useState("");
  const [vObs, setVObs] = useState("");
  const [busy, setBusy] = useState(false);
  const [prog, setProg] = useState("");
  const [err, setErr] = useState<string | null>(() => (!initial && initialFiles?.some((f) => f.size > MAX_FILE) ? "Arquivos acima de 50 MB foram ignorados." : null));
  const set = <K extends keyof Doc>(k: K, v: Doc[K]) => setD((x) => ({ ...x, [k]: v }));
  const deals = store.deals.filter((x) => x.clientId === d.clientId);
  const isNew = !initial;
  const multi = isNew && files.length > 1;
  const baseName = (f: File) => f.name.replace(/\.[^.]+$/, "");
  const addFiles = (list: FileList | File[] | null | undefined) => {
    const arr = Array.from(list ?? []);
    if (!arr.length) return;
    const big = arr.filter((f) => f.size > MAX_FILE);
    const ok = arr.filter((f) => f.size <= MAX_FILE);
    setErr(big.length ? `Passa de 50 MB e ficou de fora: ${big.map((f) => f.name).join(", ")}` : null);
    if (!ok.length) return;
    setLink("");
    if (!isNew) return setFiles([ok[0]]);
    setFiles((cur) => [...cur, ...ok.filter((f) => !cur.some((c) => c.name === f.name && c.size === f.size))]);
  };

  /** vários arquivos: um documento por arquivo, com os mesmos dados do formulário */
  const saveMany = async () => {
    if (!d.clientId) return setErr("O documento precisa de um cliente.");
    setBusy(true);
    const falhas: File[] = [];
    const msgs: string[] = [];
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      setProg(`Enviando ${i + 1} de ${files.length}: ${f.name}`);
      const id = uid();
      try {
        const v: DocVersion = { n: 1, at: nowIso(), autor: store.me, obs: vObs.trim() || undefined, file: await uploadFile(id, 1, f) };
        const nome = d.nome.trim() ? `${d.nome.trim()} · ${baseName(f)}` : baseName(f);
        const e = store.saveDoc({ ...d, id, nome, versoes: [v], leitura: { status: "nao_lido" }, criadoEm: nowIso() });
        if (e) throw new Error(e);
      } catch (e) {
        falhas.push(f);
        msgs.push(`${f.name}: ${e instanceof Error ? e.message : "falha no envio"}`);
      }
    }
    setBusy(false);
    setProg("");
    if (!falhas.length) return onClose();
    setFiles(falhas);
    setErr(`${files.length - falhas.length} de ${files.length} enviados. Falharam (continuam na lista para tentar de novo): ${msgs.join(" · ")}`);
  };

  const save = async () => {
    setErr(null);
    if (multi) return saveMany();
    let next = d;
    if (file || link.trim()) {
      if (link.trim() && !/^https?:\/\//i.test(link.trim())) return setErr("O link precisa começar com http:// ou https://");
      setBusy(true);
      try {
        const n = d.versoes.length + 1;
        const v: DocVersion = { n, at: nowIso(), autor: store.me, obs: vObs.trim() || undefined };
        if (file) v.file = await uploadFile(d.id, n, file);
        else v.link = link.trim();
        next = { ...d, versoes: [...d.versoes, v], nome: d.nome.trim() || file?.name.replace(/\.[^.]+$/, "") || d.nome, leitura: { status: "nao_lido" } };
      } catch (e) {
        setBusy(false);
        return setErr(e instanceof Error ? e.message : "Falha no envio.");
      }
      setBusy(false);
    }
    const e = store.saveDoc(next);
    if (e) return setErr(e);
    onClose();
  };

  return (
    <Modal
      title={isNew ? "Novo documento" : `Editar · ${initial!.nome}`}
      onClose={onClose}
      footer={
        <>
          <span className="flex-1 text-xs text-neutral-500">{busy && (prog || "Enviando arquivo…")}</span>
          <Btn onClick={onClose}>Cancelar</Btn>
          <Btn kind="dark" onClick={save} disabled={busy}>
            {multi ? `Salvar ${files.length} documentos` : "Salvar"}
          </Btn>
        </>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Cliente" req>
          <select value={d.clientId} disabled={!isNew || !!ctx.clientId || !!ctx.dealId} onChange={(e) => setD((x) => ({ ...x, clientId: e.target.value, dealIds: [] }))} className={inp}>
            <option value="">Escolha…</option>
            {store.clients.map((c) => (
              <option key={c.id} value={c.id}>
                {clientName(c)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Tipo de documento">
          <select value={d.tipo} onChange={(e) => set("tipo", e.target.value)} className={inp}>
            {DOC_TYPES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </Field>
        <Field label="Nome" className="sm:col-span-2" hint={multi ? "vazio: cada documento usa o nome do seu arquivo; preenchido: vira prefixo" : isNew ? "vazio: usa o nome do arquivo" : undefined}>
          <input value={d.nome} onChange={(e) => set("nome", e.target.value)} className={inp} placeholder={d.tipo === "PDTI" ? "PDTI 2025–2027" : ""} />
        </Field>
        <Field label="Data do documento">
          <input type="date" value={d.dataDocumento} onChange={(e) => set("dataDocumento", e.target.value)} className={inp} />
        </Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Validade: início">
            <input type="date" value={d.validadeInicio} onChange={(e) => set("validadeInicio", e.target.value)} className={inp} />
          </Field>
          <Field label="Validade: fim">
            <input type="date" value={d.validadeFim} onChange={(e) => set("validadeFim", e.target.value)} className={inp} />
          </Field>
        </div>
        {deals.length > 0 && (
          <Field label="Associar a projetos / oportunidades" className="sm:col-span-2">
            <div className="flex flex-wrap gap-1.5">
              {deals.map((x) => {
                const on = d.dealIds.includes(x.id);
                return (
                  <button
                    type="button"
                    key={x.id}
                    onClick={() => set("dealIds", on ? d.dealIds.filter((y) => y !== x.id) : [...d.dealIds, x.id])}
                    className={cn("rounded-full px-3 py-1 text-xs", on ? "bg-ink text-white" : "bg-neutral-100 text-neutral-600")}
                  >
                    {isOpportunity(x) ? "Oport." : "Proj."} {dealName(x)}
                  </button>
                );
              })}
            </div>
          </Field>
        )}
        <Field label="Observações" className="sm:col-span-2">
          <textarea rows={2} value={d.obs} onChange={(e) => set("obs", e.target.value)} className={cn(inp, "resize-y")} />
        </Field>
      </div>

      <div className="mt-4 rounded-2xl border border-dashed border-black/15 bg-white p-4">
        <p className="text-sm font-medium text-ink">{isNew ? "Arquivos ou link" : `Nova versão (atual: v${d.versoes.length})`}</p>
        <p className="text-xs text-neutral-500">
          {isNew ? "Escolha ou arraste vários arquivos de uma vez (PDF ou qualquer formato, até 50 MB cada). Cada arquivo vira um documento. Ou um link externo." : "O arquivo atual continua guardado no histórico de versões."}
        </p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <label
            className={cn("flex cursor-pointer items-center gap-2 rounded-2xl px-3 py-2.5 text-sm", file ? "bg-emerald-50 text-emerald-800" : "bg-neutral-50 text-neutral-600 hover:bg-neutral-100")}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              addFiles(e.dataTransfer.files);
            }}
          >
            <Upload className="h-4 w-4 shrink-0" />
            <span className="truncate">
              {!file ? (isNew ? "Escolher ou arrastar arquivos" : "Escolher ou arrastar arquivo") : isNew ? (multi ? `${files.length} arquivos · adicionar mais` : "1 arquivo · adicionar mais") : `${file.name} · ${fmtSize(file.size)}`}
            </span>
            <input
              type="file"
              multiple={isNew}
              className="sr-only"
              onChange={(e) => {
                addFiles(e.target.files);
                e.target.value = "";
              }}
            />
          </label>
          <label className="relative">
            <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
            <input value={link} onChange={(e) => (setLink(e.target.value), e.target.value && setFiles([]))} placeholder="https://… (link externo)" className={cn(inp, "pl-9")} />
          </label>
        </div>
        {isNew && files.length > 0 && (
          <ul className="mt-2 max-h-48 space-y-1 overflow-auto">
            {files.map((f, i) => (
              <li key={`${f.name}-${f.size}-${i}`} className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-1.5 text-sm text-emerald-900">
                <FileText className="h-4 w-4 shrink-0" />
                <span className="min-w-0 flex-1 truncate">{f.name}</span>
                <span className="shrink-0 text-xs text-emerald-700">{fmtSize(f.size)}</span>
                <button type="button" disabled={busy} onClick={() => setFiles((l) => l.filter((_, j) => j !== i))} aria-label={`Tirar ${f.name}`} className="grid h-6 w-6 place-items-center rounded-full hover:bg-white">
                  <X className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
        {(file || link) && <input value={vObs} onChange={(e) => setVObs(e.target.value)} placeholder={multi ? "Nota para todos os arquivos (opcional)" : "Nota desta versão (opcional)"} className={cn(inp, "mt-2")} />}
      </div>
      <div className="mt-3">
        <ErrorLine msg={err} />
      </div>
    </Modal>
  );
}

function VersionLink({ v }: { v: DocVersion }) {
  const [err, setErr] = useState("");
  if (v.link)
    return (
      <a href={v.link} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm text-ink hover:underline">
        <ExternalLink className="h-3.5 w-3.5" /> Abrir link
      </a>
    );
  if (!v.file) return null;
  const run = (dl: boolean) => openFile(v.file!, dl).catch((e) => setErr(e.message));
  return (
    <span className="inline-flex flex-wrap items-center gap-2 text-sm">
      <button onClick={() => run(false)} className="inline-flex items-center gap-1 text-ink hover:underline">
        <ExternalLink className="h-3.5 w-3.5" /> Abrir
      </button>
      <button onClick={() => run(true)} className="inline-flex items-center gap-1 text-neutral-500 hover:text-ink">
        <Download className="h-3.5 w-3.5" /> {fmtSize(v.file.size)}
      </button>
      {v.file.where === "aparelho" && <Chip cls="bg-amber-100 text-amber-800">só neste aparelho</Chip>}
      {err && <span className="text-xs text-rose-600">{err}</span>}
    </span>
  );
}

export function DocRow({ d, showOrigin = true }: { d: Doc; showOrigin?: boolean }) {
  const { store, go } = useCrm();
  const [edit, setEdit] = useState(false);
  const [hist, setHist] = useState(false);
  const v = currentVersion(d);
  const client = store.clients.find((c) => c.id === d.clientId);
  const linked = d.dealIds.map((id) => store.deals.find((x) => x.id === id)).filter(Boolean);
  const vencido = d.validadeFim && d.validadeFim < today();
  return (
    <li className="rounded-2xl bg-neutral-50 px-3 py-3">
      <div className="flex items-start gap-3">
        <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-xl", d.tipo === "PDTI" ? "bg-ink text-acid" : "bg-white text-neutral-500")}>
          <FileText className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-1.5">
            <span className="font-medium text-ink">{d.nome}</span>
            <Chip cls={d.tipo === "PDTI" ? "bg-acid text-ink" : undefined}>{d.tipo}</Chip>
            <Chip>v{d.versoes.length}</Chip>
            {vencido && <Chip cls="bg-rose-100 text-rose-700">validade vencida</Chip>}
          </p>
          <p className="mt-0.5 text-xs text-neutral-500">
            {d.dataDocumento && `${fmtDay(d.dataDocumento)} · `}
            {(d.validadeInicio || d.validadeFim) && `Vale ${d.validadeInicio ? fmtDay(d.validadeInicio) : "…"} a ${d.validadeFim ? fmtDay(d.validadeFim) : "…"} · `}
            enviado por {v?.autor}
          </p>
          {showOrigin && (
            <p className="mt-1 flex flex-wrap items-center gap-1 text-xs text-neutral-500">
              Origem:
              <button className="text-ink hover:underline" onClick={() => client && go({ k: "cliente", id: client.id })}>
                {clientName(client)}
              </button>
              {linked.map((x) => (
                <button key={x!.id} onClick={() => go({ k: "negocio", id: x!.id })} className="rounded-full bg-white px-2 py-0.5 text-ink hover:underline">
                  {isOpportunity(x!) ? "Oport." : "Proj."} {dealName(x)}
                </button>
              ))}
            </p>
          )}
          {d.obs && <p className="mt-1 whitespace-pre-line text-sm text-neutral-600">{d.obs}</p>}
          <div className="mt-2 flex flex-wrap items-center gap-3">
            {v && <VersionLink v={v} />}
            {d.versoes.length > 1 && (
              <button onClick={() => setHist((h) => !h)} className="inline-flex items-center gap-1 text-xs text-neutral-500 hover:text-ink">
                <History className="h-3.5 w-3.5" /> Versões ({d.versoes.length})
              </button>
            )}
            <span className="inline-flex items-center gap-1 text-xs text-neutral-400" title="Estrutura pronta para a leitura inteligente do documento">
              <Sparkles className="h-3.5 w-3.5" /> Leitura inteligente: {d.leitura?.status === "lido" ? "lido" : "em breve"}
            </span>
          </div>
          {hist && (
            <ol className="mt-2 space-y-1.5 border-l border-neutral-200 pl-3">
              {[...d.versoes].reverse().map((x) => (
                <li key={x.n} className="text-xs text-neutral-600">
                  <b>v{x.n}</b> · {fmtDay(x.at)} · {x.autor}
                  {x.n === 1 && " · original"}
                  {x.obs && ` · ${x.obs}`}
                  <span className="ml-2">
                    <VersionLink v={x} />
                  </span>
                </li>
              ))}
            </ol>
          )}
        </div>
        <div className="flex shrink-0 gap-1">
          <button onClick={() => setEdit(true)} aria-label="Editar ou enviar nova versão" title="Editar / nova versão" className="grid h-8 w-8 place-items-center rounded-full hover:bg-white">
            <Pencil className="h-4 w-4" />
          </button>
          <button
            aria-label="Remover documento"
            title="Remover"
            onClick={() => {
              if (!window.confirm(`Remover "${d.nome}" e todas as versões?`)) return;
              store.removeDoc(d.id);
              // o Stefanini 3 nasceu com cópia dos documentos do Stefanini 2: arquivo usado no outro menu fica guardado
              const other = load<Doc[]>(store.ns === "stefanini3" ? "stefanini2:crm:documentos" : "stefanini3:crm:documentos", []);
              const inUse = new Set((Array.isArray(other) ? other : []).flatMap((o) => (o.versoes ?? []).map((v) => v.file?.path)).filter(Boolean));
              deleteFiles(d.versoes.map((x) => x.file!).filter((f) => f && !inUse.has(f.path)));
            }}
            className="grid h-8 w-8 place-items-center rounded-full text-neutral-400 hover:bg-rose-50 hover:text-rose-600"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>
      {edit && <DocForm initial={d} ctx={{ clientId: d.clientId }} onClose={() => setEdit(false)} />}
    </li>
  );
}

/** painel de documentos dentro de cliente / projeto / oportunidade */
export function DocsPanel({ ctx, title = "Documentos", pdti }: { ctx: Ctx; title?: string; pdti?: boolean }) {
  const { store } = useCrm();
  const [q, setQ] = useState("");
  const [add, setAdd] = useState<string | null>(null);
  const [dropped, setDropped] = useState<File[]>([]);
  const [over, setOver] = useState(false);
  const list = store.docs
    .filter((d) => (ctx.dealId ? d.dealIds.includes(ctx.dealId) : d.clientId === ctx.clientId))
    .filter((d) => !q || `${d.nome} ${d.tipo} ${d.obs}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => Number(b.tipo === "PDTI") - Number(a.tipo === "PDTI") || (b.dataDocumento || "").localeCompare(a.dataDocumento || ""));
  return (
    <section
      className={cn(card, "p-4 sm:p-5", over && "ring-2 ring-acid")}
      onDragOver={(e) => {
        if (add !== null || !e.dataTransfer.types.includes("Files")) return;
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setOver(false)}
      onDrop={(e) => {
        if (add !== null || !e.dataTransfer.files.length) return;
        e.preventDefault();
        setOver(false);
        setDropped(Array.from(e.dataTransfer.files));
        setAdd("");
      }}
    >
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-semibold text-ink">{title}</h3>
        <Chip>{list.length}</Chip>
        <span className="ml-auto flex gap-2">
          {pdti && (
            <Btn kind="lime" className="h-8 px-3" onClick={() => setAdd("PDTI")}>
              <FileUp /> PDTI
            </Btn>
          )}
          <Btn kind="dark" className="h-8 px-3" onClick={() => setAdd("")}>
            <Plus /> Documento
          </Btn>
        </span>
      </div>
      {list.length > 3 && (
        <div className="mt-3">
          <SearchBox value={q} onChange={setQ} placeholder="Pesquisar documentos" />
        </div>
      )}
      <ul className="mt-3 space-y-2">
        {list.map((d) => (
          <DocRow key={d.id} d={d} showOrigin={!!ctx.clientId && !ctx.dealId ? d.dealIds.length > 0 : false} />
        ))}
        {!list.length && <li className="text-sm text-neutral-400">{pdti ? "Nenhum documento. Comece pelo PDTI do cliente." : "Nenhum documento."}</li>}
      </ul>
      <button
        type="button"
        onClick={() => setAdd("")}
        className={cn("mt-3 flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed px-3 py-3 text-sm", over ? "border-ink bg-acid/30 text-ink" : "border-black/15 text-neutral-500 hover:bg-neutral-50")}
      >
        <Upload className="h-4 w-4" /> Arraste vários arquivos aqui ou clique para escolher
      </button>
      {add !== null && (
        <DocForm
          ctx={ctx}
          defaultType={add || undefined}
          initialFiles={dropped}
          onClose={() => {
            setAdd(null);
            setDropped([]);
          }}
        />
      )}
    </section>
  );
}

/** repositório geral */
export function Repositorio() {
  const { store, sector } = useCrm();
  const [q, setQ] = useState("");
  const [f, setF] = useState({ cliente: "", negocio: "", tipo: "", de: "", ate: "" });
  const [add, setAdd] = useState(false);
  const list = useMemo(
    () =>
      store.docs
        .filter((d) => {
          const c = store.clients.find((x) => x.id === d.clientId);
          if (sector !== "todos" && c?.sector !== sector) return false;
          if (f.cliente && d.clientId !== f.cliente) return false;
          if (f.negocio === "__cliente" ? d.dealIds.length > 0 : f.negocio && !d.dealIds.includes(f.negocio)) return false;
          if (f.tipo && d.tipo !== f.tipo) return false;
          const dt = d.dataDocumento || d.criadoEm.slice(0, 10);
          if (f.de && dt < f.de) return false;
          if (f.ate && dt > f.ate) return false;
          if (q && !`${d.nome} ${d.obs} ${d.tipo} ${clientName(c)}`.toLowerCase().includes(q.toLowerCase())) return false;
          return true;
        })
        .sort((a, b) => (b.dataDocumento || b.criadoEm).localeCompare(a.dataDocumento || a.criadoEm)),
    [store.docs, store.clients, sector, f, q]
  );
  const deals = store.deals.filter((d) => !f.cliente || d.clientId === f.cliente);
  const set = (k: keyof typeof f, v: string) => setF((x) => ({ ...x, [k]: v }));
  return (
    <div className="space-y-4">
      <div className={cn(card, "space-y-3 p-3 sm:p-4")}>
        <div className="flex flex-wrap gap-2">
          <SearchBox value={q} onChange={setQ} placeholder="Pesquisar por nome" />
          <Btn kind="dark" onClick={() => setAdd(true)} disabled={!store.clients.length}>
            <Plus /> Documento
          </Btn>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select label="Cliente" value={f.cliente} onChange={(v) => setF((x) => ({ ...x, cliente: v, negocio: "" }))}>
            <option value="">Todos os clientes</option>
            {store.clients.map((c) => (
              <option key={c.id} value={c.id}>
                {clientName(c)}
              </option>
            ))}
          </Select>
          <Select label="Projeto ou oportunidade" value={f.negocio} onChange={(v) => set("negocio", v)}>
            <option value="">Qualquer origem</option>
            <option value="__cliente">Só do cliente (sem projeto)</option>
            {deals.map((d) => (
              <option key={d.id} value={d.id}>
                {isOpportunity(d) ? "Oport." : "Proj."}: {dealName(d)}
              </option>
            ))}
          </Select>
          <Select label="Tipo" value={f.tipo} onChange={(v) => set("tipo", v)}>
            <option value="">Todo tipo</option>
            {DOC_TYPES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </Select>
          <label className="flex items-center gap-1 text-xs text-neutral-500">
            De <input type="date" value={f.de} onChange={(e) => set("de", e.target.value)} className={cn(inp, "w-auto rounded-full bg-white")} />
          </label>
          <label className="flex items-center gap-1 text-xs text-neutral-500">
            até <input type="date" value={f.ate} onChange={(e) => set("ate", e.target.value)} className={cn(inp, "w-auto rounded-full bg-white")} />
          </label>
        </div>
      </div>
      {!store.docs.length ? (
        <Empty icon={<FileText />} title="Nenhum documento ainda" text="PDTIs, editais, propostas e contratos ficam aqui, com a origem (cliente, projeto ou oportunidade) e o histórico de versões." />
      ) : (
        <section className={cn(card, "p-3 sm:p-4")}>
          <p className="mb-2 px-1 text-xs text-neutral-500">{list.length} documento(s)</p>
          <ul className="space-y-2">
            {list.map((d) => (
              <DocRow key={d.id} d={d} />
            ))}
          </ul>
        </section>
      )}
      {add && <DocForm ctx={{ clientId: f.cliente || undefined }} onClose={() => setAdd(false)} />}
    </div>
  );
}
