import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Bot, Copy, ExternalLink, FileText, Loader2, MessageSquare, Plus, Search, Send, Sparkles, Square, Upload, X } from "lucide-react";
import { marked } from "marked";
import DOMPurify from "dompurify";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  DOCS_BUDGET,
  MODALIDADES,
  PNCP_KINDS,
  buildRules,
  claudeLink,
  docsSize,
  errorText,
  getSample,
  pastedDocument,
  pncpPrompt,
  readDocument,
  type OrbitalMsg,
  type OrbitalStore,
  type OrbitalTab,
  type PncpKind,
} from "./engine";

/* cores do Orbital: índigo escuro */
const hero = "bg-[radial-gradient(120%_140%_at_0%_0%,#4338ca_0%,#1e1b4b_55%,#0b0a1f_100%)]";
const card = "rounded-[26px] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] sm:p-6";
const field = "w-full rounded-2xl border border-transparent bg-[#f2f2ee] px-4 py-2.5 text-sm text-ink placeholder:text-neutral-400 outline-none focus:border-indigo-300 focus:ring-2 focus:ring-indigo-200";

/* ---------- markdown seguro ---------- */
DOMPurify.addHook("afterSanitizeAttributes", (node) => {
  if (node.tagName === "A") {
    const href = node.getAttribute("href") ?? "";
    if (!/^https:\/\//i.test(href)) node.removeAttribute("href");
    node.setAttribute("target", "_blank");
    node.setAttribute("rel", "noopener noreferrer");
  }
});
function Markdown({ text }: { text: string }) {
  const html = useMemo(() => DOMPurify.sanitize(marked.parse(text, { async: false, gfm: true, breaks: false }) as string, { FORBID_TAGS: ["img", "style", "iframe", "form", "input"] }), [text]);
  return <div className="orbital-md" dangerouslySetInnerHTML={{ __html: html }} />;
}

/** robô do Orbital */
export function OrbitalBot({ className }: { className?: string }) {
  return <Bot className={className} />;
}

const SUGGESTIONS = [
  "Quais são as boas práticas para participar de um pregão eletrônico de TI?",
  "O que costuma eliminar uma empresa na habilitação técnica?",
  "Como montar um pedido de esclarecimento bem feito?",
];

export function Orbital({ store }: { store: OrbitalStore }) {
  const { tab, setTab } = store;
  const [status, setStatus] = useState<"checking" | "on" | "off">("checking");
  useEffect(() => {
    let alive = true;
    getSample().then((s) => alive && setStatus(s ? "on" : "off"));
    return () => {
      alive = false;
    };
  }, []);

  const TABS: { id: OrbitalTab; label: string; icon: ReactNode }[] = [
    { id: "conversa", label: "Conversar", icon: <MessageSquare /> },
    { id: "analisar", label: "Analisar edital", icon: <FileText /> },
    { id: "pncp", label: "Buscar no PNCP", icon: <Search /> },
  ];

  return (
    <div className="space-y-5" data-testid="orbital">
      {/* ---------- cabeçalho ---------- */}
      <section className={cn("relative overflow-hidden rounded-[26px] p-5 text-white sm:p-7", hero)}>
        <div className="pointer-events-none absolute -right-10 -top-16 h-56 w-56 rounded-full border border-white/10" />
        <div className="pointer-events-none absolute -right-2 -top-6 h-36 w-36 rounded-full border border-indigo-300/20" />
        <div className="relative flex flex-wrap items-center gap-4">
          <span className="grid h-16 w-16 shrink-0 place-items-center rounded-[22px] bg-white/10 ring-1 ring-white/20 backdrop-blur">
            <Bot className="h-9 w-9 text-indigo-200" />
          </span>
          <div className="min-w-[min(100%,14rem)] flex-1">
            <p className="text-xs uppercase tracking-[0.3em] text-indigo-200/80">Agente Claude</p>
            <h2 className="text-3xl font-light tracking-tight">O.R.B.I.T.A.L</h2>
            <p className="text-sm text-white/65">Busca editais no PNCP e analisa editais de TI (Lei 14.133/2021) do ponto de vista de quem vai participar.</p>
          </div>
          <span
            className={cn(
              "flex items-center gap-2 rounded-full px-3 py-1.5 text-xs",
              status === "on" ? "bg-emerald-400/15 text-emerald-200" : status === "off" ? "bg-amber-400/15 text-amber-200" : "bg-white/10 text-white/70"
            )}
            data-testid="orbital-status"
          >
            <i className={cn("h-2 w-2 rounded-full", status === "on" ? "bg-emerald-400" : status === "off" ? "bg-amber-400" : "animate-pulse bg-white/60")} />
            {status === "on" ? "Ligado ao Claude" : status === "off" ? "Claude indisponível aqui" : "Conectando…"}
          </span>
        </div>
        <div className="relative mt-5 inline-flex max-w-full overflow-x-auto rounded-full bg-white/10 p-1 [scrollbar-width:none]" role="tablist">
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={cn("flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm transition-colors [&_svg]:h-4 [&_svg]:w-4", tab === t.id ? "bg-white text-indigo-950" : "text-white/75 hover:text-white")}
            >
              {t.icon} {t.label}
            </button>
          ))}
        </div>
      </section>

      {status === "off" && tab !== "pncp" && (
        <div className="rounded-[22px] bg-amber-50 px-5 py-4 text-sm text-amber-900">
          O Claude só responde dentro do app quando ele é aberto pelo claude.ai (e você permite o acesso). Fora dele, use os botões <b>Abrir no Claude</b>.
        </div>
      )}

      {tab === "conversa" && <Chat store={store} online={status === "on"} />}
      {tab === "analisar" && <Analisar store={store} online={status === "on"} />}
      {tab === "pncp" && <Pncp />}
    </div>
  );
}

/* ======================= conversa ======================= */
let runningCtl: AbortController | null = null;

function useAsk(store: OrbitalStore) {
  const { msgs, setMsgs, docs, company } = store;
  const [busy, setBusy] = useState(false);

  const ask = async (content: string, prompt?: string) => {
    const sample = await getSample();
    const user: OrbitalMsg = { id: Date.now(), role: "user", content, prompt };
    const reply: OrbitalMsg = { id: Date.now() + 1, role: "assistant", content: "", partial: true };
    const history = [...msgs.filter((m) => !m.error || m.content), user];
    setMsgs([...history, reply]);
    if (!sample) {
      setMsgs((l) => l.map((m) => (m.id === reply.id ? { ...m, partial: false, error: "O Claude não está disponível neste visualizador. Abra o app pelo claude.ai." } : m)));
      return;
    }
    const turns = history
      .filter((m) => m.content || m.prompt)
      .slice(-14)
      .map((m) => ({ role: m.role, content: m.prompt ?? m.content }));
    while (turns.length && turns[0].role === "assistant") turns.shift();
    const ctl = new AbortController();
    runningCtl = ctl;
    setBusy(true);
    try {
      const { text, truncated } = await sample([{ role: "user", content: buildRules(docs, company) }, ...turns], {
        cache: false,
        signal: ctl.signal,
        onText: ({ text }) => setMsgs((l) => l.map((m) => (m.id === reply.id ? { ...m, content: text } : m))),
      });
      setMsgs((l) => l.map((m) => (m.id === reply.id ? { ...m, content: text, partial: false, error: truncated ? "Resposta cortada no limite de tamanho — peça a continuação." : undefined } : m)));
    } catch (e) {
      const err = e as { code?: string; text?: string };
      setMsgs((l) =>
        l.map((m) => (m.id === reply.id ? { ...m, content: err.code === "refused" ? "" : err.text ?? m.content, partial: false, error: err.code === "cancelled" ? "Interrompido." : errorText(err.code) } : m))
      );
    } finally {
      setBusy(false);
      runningCtl = null;
    }
  };
  return { ask, busy, stop: () => runningCtl?.abort() };
}

function Chat({ store, online }: { store: OrbitalStore; online: boolean }) {
  const { msgs, setMsgs, docs, setTab } = store;
  const { ask, busy, stop } = useAsk(store);
  const [input, setInput] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (msgs.length) endRef.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [msgs.length]);

  const send = (e?: FormEvent) => {
    e?.preventDefault();
    const q = input.trim();
    if (!q || busy) return;
    setInput("");
    ask(q);
  };
  const lastQuestion = [...msgs].reverse().find((m) => m.role === "user")?.content ?? "";

  return (
    <section className={cn(card, "flex min-h-[460px] flex-col")} aria-label="Conversa com o Orbital">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-xl font-light">Conversa</p>
        {docs.length > 0 && (
          <button onClick={() => setTab("analisar")} className="flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs text-indigo-800">
            <FileText className="h-3.5 w-3.5" /> {docs.length} documento(s) anexado(s)
          </button>
        )}
        <div className="ml-auto flex gap-2">
          <a href={claudeLink(`Use a skill orbital. ${lastQuestion}`.trim())} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#f2f2ee] px-3.5 text-xs hover:bg-indigo-50">
            <ExternalLink className="h-3.5 w-3.5" /> Abrir no Claude
          </a>
          {msgs.length > 0 && (
            <Button variant="light" size="sm" className="h-9 rounded-full px-3.5 text-xs" onClick={() => !busy && setMsgs([])} disabled={busy}>
              <Plus className="h-3.5 w-3.5" /> Nova conversa
            </Button>
          )}
        </div>
      </div>

      <div className="mt-4 flex-1 space-y-4" data-testid="orbital-msgs">
        {msgs.length === 0 && (
          <div className="grid place-items-center py-8 text-center">
            <span className={cn("grid h-14 w-14 place-items-center rounded-2xl text-indigo-100", hero)}>
              <Bot className="h-7 w-7" />
            </span>
            <p className="mt-3 text-lg font-light">Pergunte ao Orbital</p>
            <p className="max-w-md text-sm text-neutral-500">Dúvidas sobre licitação, ou anexe um edital na aba “Analisar edital” e pergunte sobre ele aqui.</p>
            <div className="mt-4 flex max-w-2xl flex-wrap justify-center gap-2">
              {SUGGESTIONS.map((s) => (
                <button key={s} disabled={!online || busy} onClick={() => ask(s)} className="rounded-full bg-[#f2f2ee] px-3.5 py-2 text-left text-xs hover:bg-indigo-50 disabled:opacity-50">
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
        {msgs.map((m) =>
          m.role === "user" ? (
            <div key={m.id} className="flex justify-end">
              <p className="max-w-[85%] whitespace-pre-wrap rounded-[20px] rounded-br-md bg-ink px-4 py-2.5 text-sm text-white">{m.content}</p>
            </div>
          ) : (
            <div key={m.id} className="flex gap-3">
              <span className={cn("mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-xl text-indigo-100", hero)}>
                <Bot className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1 rounded-[20px] rounded-tl-md bg-[#f6f6f3] px-4 py-3 text-sm">
                {m.content ? <Markdown text={m.content} /> : m.partial ? <span className="flex items-center gap-2 text-neutral-500"><Loader2 className="h-4 w-4 animate-spin" /> Pensando… (análises de edital podem levar 1–2 min)</span> : null}
                {m.error && <p className="mt-2 text-xs text-red-600">{m.error}</p>}
                {!m.partial && m.content && (
                  <button onClick={() => navigator.clipboard?.writeText(m.content)} className="mt-2 flex items-center gap-1 text-xs text-neutral-400 hover:text-ink">
                    <Copy className="h-3 w-3" /> Copiar
                  </button>
                )}
              </div>
            </div>
          )
        )}
        <div ref={endRef} />
      </div>

      <form onSubmit={send} className="mt-4 flex items-end gap-2">
        <textarea
          aria-label="Mensagem para o Orbital"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
          rows={2}
          placeholder={online ? "Pergunte algo ao Orbital…" : "Abra o app pelo claude.ai para conversar aqui"}
          className={cn(field, "min-h-[52px] resize-none")}
        />
        {busy ? (
          <Button type="button" variant="dark" className="h-12 w-12 shrink-0 rounded-full p-0" onClick={stop} aria-label="Parar">
            <Square className="h-4 w-4" />
          </Button>
        ) : (
          <Button type="submit" className="h-12 w-12 shrink-0 rounded-full bg-indigo-700 p-0 text-white hover:bg-indigo-800" aria-label="Enviar" disabled={!input.trim()}>
            <Send className="h-4 w-4" />
          </Button>
        )}
      </form>
    </section>
  );
}

/* ======================= analisar edital ======================= */
const FOCUS = [
  { id: "completa", label: "Análise completa", prompt: "Faça a análise completa dos documentos anexados seguindo a skill: inventário, fase do certame, Go/No-Go, Checklist de Exigências, Ficha-Resumo, Roteiro de Leitura, Calendário de Prazos, Contradições e pedidos de esclarecimento sugeridos, e Lacunas." },
  { id: "praticas", label: "Melhores práticas para participar", prompt: "Com base nos documentos anexados, traga as melhores práticas para eu participar deste certame: Go/No-Go curto, o que preparar para habilitação, cuidados na proposta e no preço, POC/amostra, prazos críticos, riscos (🔴🟡🟢) e esclarecimentos/impugnações que valem protocolar." },
  { id: "qa", label: "Perguntas e respostas", prompt: "Com base nos documentos anexados, entregue o Go/No-Go curto, o Checklist de Exigências e as Perguntas e Respostas (Entrega 5)." },
  { id: "prazos", label: "Só prazos e calendário", prompt: "Com base nos documentos anexados, monte só o Calendário de Prazos (datas absolutas, dia da semana, o que já venceu e prazos calculados com a conta)." },
];

function Analisar({ store, online }: { store: OrbitalStore; online: boolean }) {
  const { docs, setDocs, company, setCompany, setTab } = store;
  const { ask, busy } = useAsk(store);
  const [loading, setLoading] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const [paste, setPaste] = useState("");
  const [focus, setFocus] = useState(FOCUS[0].id);
  const [extra, setExtra] = useState("");
  const [drag, setDrag] = useState(false);
  const size = docsSize(docs);
  const over = size > DOCS_BUDGET;

  const addFiles = async (files: FileList | File[] | null) => {
    if (!files) return;
    setErr("");
    for (const f of Array.from(files)) {
      if (!/\.(pdf|txt|md)$/i.test(f.name)) {
        setErr(`"${f.name}": envie PDF ou texto (.txt/.md).`);
        continue;
      }
      setLoading(f.name);
      try {
        const d = await readDocument(f);
        setDocs((l) => [...l, d]);
      } catch {
        setErr(`Não consegui ler "${f.name}". Se for protegido por senha, salve uma cópia sem senha.`);
      }
    }
    setLoading(null);
  };

  const start = () => {
    const f = FOCUS.find((x) => x.id === focus)!;
    const shown = `${f.label}${docs.length ? ` — ${docs.map((d) => d.name).join(", ")}` : ""}${extra.trim() ? `\n${extra.trim()}` : ""}`;
    setTab("conversa");
    ask(shown, `${f.prompt}${extra.trim() ? `\n\nPedido adicional: ${extra.trim()}` : ""}`);
  };

  return (
    <div className="grid gap-5 xl:grid-cols-[1.3fr_1fr]">
      <section className={card} aria-label="Documentos do edital">
        <p className="text-xl font-light">Documentos</p>
        <p className="text-xs text-neutral-500">Edital, TR, ETP, anexos, erratas, esclarecimentos… O texto é lido aqui no app (página por página) e vai para o Orbital.</p>
        <label
          onDragOver={(e) => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            addFiles(e.dataTransfer.files);
          }}
          className={cn("mt-4 flex cursor-pointer flex-col items-center gap-2 rounded-[22px] border-2 border-dashed px-4 py-8 text-center transition-colors", drag ? "border-indigo-400 bg-indigo-50" : "border-neutral-300 hover:border-indigo-300 hover:bg-[#fafaf7]")}
        >
          {loading ? <Loader2 className="h-7 w-7 animate-spin text-indigo-600" /> : <Upload className="h-7 w-7 text-indigo-600" />}
          <span className="text-sm">{loading ? `Lendo ${loading}…` : "Arraste PDFs aqui ou clique para escolher"}</span>
          <span className="text-xs text-neutral-500">PDF com texto, .txt ou .md · vários arquivos</span>
          <input type="file" multiple accept=".pdf,.txt,.md,application/pdf,text/plain" className="sr-only" aria-label="Arquivos do edital" onChange={(e) => addFiles(e.target.files)} />
        </label>
        {err && <p className="mt-2 text-sm text-red-600">{err}</p>}

        <ul className="mt-4 space-y-2" data-testid="orbital-docs">
          {docs.map((d) => (
            <li key={d.id} className="flex items-center gap-3 rounded-2xl bg-[#f6f6f3] px-3.5 py-2.5">
              <FileText className="h-4 w-4 shrink-0 text-indigo-700" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{d.name}</span>
                <span className="block text-xs text-neutral-500">
                  {d.pages} pág. · {Math.round(new Blob([d.text]).size / 1024)} KB de texto
                  {d.emptyPages.length > 0 && <span className="text-amber-700"> · {d.emptyPages.length} pág. sem texto (escaneadas)</span>}
                </span>
              </span>
              <button aria-label={`Remover ${d.name}`} onClick={() => setDocs((l) => l.filter((x) => x.id !== d.id))} className="rounded-full p-1.5 text-neutral-400 hover:bg-red-50 hover:text-red-600">
                <X className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
        {docs.length > 0 && (
          <div className="mt-3">
            <div className="h-1.5 overflow-hidden rounded-full bg-[#efefea]">
              <div className={cn("h-full rounded-full", over ? "bg-red-500" : "bg-indigo-600")} style={{ width: `${Math.min(100, (size / DOCS_BUDGET) * 100)}%` }} />
            </div>
            <p className={cn("mt-1 text-xs", over ? "text-red-600" : "text-neutral-500")}>
              {over ? "Texto demais para uma conversa: remova anexos menos importantes ou use “Abrir no Claude”." : `${Math.round((size / DOCS_BUDGET) * 100)}% do espaço da conversa`}
            </p>
          </div>
        )}

        <details className="mt-4 rounded-2xl bg-[#f6f6f3] px-4 py-3">
          <summary className="cursor-pointer text-sm">Colar texto em vez de arquivo</summary>
          <textarea aria-label="Texto do edital" value={paste} onChange={(e) => setPaste(e.target.value)} rows={5} placeholder="Cole aqui trechos do edital, TR, esclarecimento…" className={cn(field, "mt-3 bg-white")} />
          <Button
            variant="light"
            size="sm"
            className="mt-2 h-9 rounded-full bg-white px-3.5"
            disabled={!paste.trim()}
            onClick={() => {
              setDocs((l) => [...l, pastedDocument(`texto-colado-${l.length + 1}`, paste)]);
              setPaste("");
            }}
          >
            <Plus className="h-4 w-4" /> Adicionar texto
          </Button>
        </details>
      </section>

      <section className={cn(card, "space-y-4")} aria-label="O que o Orbital deve fazer">
        <p className="text-xl font-light">O que você quer?</p>
        <div className="grid gap-2">
          {FOCUS.map((f) => (
            <label key={f.id} className={cn("flex cursor-pointer items-center gap-3 rounded-2xl px-4 py-3 text-sm transition-colors", focus === f.id ? "bg-indigo-700 text-white" : "bg-[#f6f6f3] hover:bg-indigo-50")}>
              <input type="radio" name="foco" value={f.id} checked={focus === f.id} onChange={() => setFocus(f.id)} className="sr-only" />
              <Sparkles className={cn("h-4 w-4 shrink-0", focus === f.id ? "text-indigo-200" : "text-indigo-600")} />
              {f.label}
            </label>
          ))}
        </div>
        <div className="space-y-1.5">
          <label htmlFor="orb-extra" className="text-sm">Pedido adicional (opcional)</label>
          <textarea id="orb-extra" value={extra} onChange={(e) => setExtra(e.target.value)} rows={2} placeholder="Ex.: foque no SLA e nas multas" className={field} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="orb-empresa" className="text-sm">Sobre a sua empresa (opcional)</label>
          <textarea id="orb-empresa" value={company} onChange={(e) => setCompany(e.target.value)} rows={2} placeholder="Ex.: parceiros de quais fabricantes, porte, região — ajuda no Go/No-Go" className={field} />
          <p className="text-[11px] text-neutral-500">Fica só nesta sessão do app.</p>
        </div>
        <Button className="h-12 w-full rounded-full bg-indigo-700 text-white hover:bg-indigo-800" disabled={!online || busy || !docs.length || over || !!loading} onClick={start}>
          {busy ? <Loader2 className="animate-spin" /> : <Bot />} Analisar com o Orbital
        </Button>
        {!docs.length && <p className="text-center text-xs text-neutral-500">Anexe pelo menos um documento.</p>}
        <a
          href={claudeLink(`Use a skill orbital. ${FOCUS.find((x) => x.id === focus)!.prompt} Vou anexar os documentos aqui.`)}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-1.5 text-xs text-neutral-500 hover:text-indigo-700"
        >
          <ExternalLink className="h-3.5 w-3.5" /> Prefere a análise completa com verificação de citações e planilha? Abrir no Claude
        </a>
      </section>
    </div>
  );
}

/* ======================= buscar no PNCP ======================= */
function Pncp() {
  const [kind, setKind] = useState<PncpKind>("abertas");
  const [words, setWords] = useState<string[]>([]);
  const [word, setWord] = useState("");
  const [modalidade, setModalidade] = useState("pregao");
  const [ate, setAte] = useState("");
  const [uf, setUf] = useState("");
  const [extra, setExtra] = useState("");
  const [copied, setCopied] = useState(false);
  const prompt = pncpPrompt({ kind, words, modalidade, ate, uf, extra });

  const addWord = () => {
    const w = word.trim();
    if (w && !words.includes(w)) setWords((l) => [...l, w]);
    setWord("");
  };

  return (
    <div className="grid gap-5 xl:grid-cols-[1.2fr_1fr]">
      <section className={cn(card, "space-y-4")} aria-label="Busca no PNCP">
        <div>
          <p className="text-xl font-light">Buscar no PNCP</p>
          <p className="text-xs text-neutral-500">Monte o pedido e o Orbital faz a busca no Claude, com o script do PNCP da skill.</p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {(Object.keys(PNCP_KINDS) as PncpKind[]).map((k) => (
            <button key={k} onClick={() => setKind(k)} className={cn("rounded-2xl px-3.5 py-3 text-left transition-colors", kind === k ? "bg-indigo-700 text-white" : "bg-[#f6f6f3] hover:bg-indigo-50")}>
              <span className="block text-sm font-medium">{PNCP_KINDS[k].label}</span>
              <span className={cn("block text-[11px]", kind === k ? "text-indigo-100" : "text-neutral-500")}>{PNCP_KINDS[k].hint}</span>
            </button>
          ))}
        </div>
        <div className="space-y-1.5">
          <label htmlFor="pncp-palavra" className="text-sm">Palavras do objeto</label>
          <div className="flex gap-2">
            <input
              id="pncp-palavra"
              value={word}
              onChange={(e) => setWord(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addWord();
                }
              }}
              placeholder="Ex.: dados, observabilidade, licenças"
              className={field}
            />
            <Button variant="light" className="h-11 shrink-0 rounded-full px-4" onClick={addWord} disabled={!word.trim()}>
              <Plus className="h-4 w-4" /> Adicionar
            </Button>
          </div>
          {words.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {words.map((w) => (
                <span key={w} className="flex items-center gap-1 rounded-full bg-indigo-50 py-1 pl-3 pr-1.5 text-xs text-indigo-900">
                  {w}
                  <button aria-label={`Remover ${w}`} onClick={() => setWords((l) => l.filter((x) => x !== w))} className="rounded-full p-0.5 hover:bg-indigo-100">
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
          {!words.length && <p className="text-[11px] text-neutral-500">Sem palavras, o Orbital usa os termos da sua oferta e da base de parceiros.</p>}
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {kind === "abertas" && (
            <div className="space-y-1.5">
              <label htmlFor="pncp-mod" className="text-sm">Modalidade</label>
              <select id="pncp-mod" value={modalidade} onChange={(e) => setModalidade(e.target.value)} className={field}>
                {MODALIDADES.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
          )}
          {(kind === "abertas" || kind === "pca") && (
            <div className="space-y-1.5">
              <label htmlFor="pncp-ate" className="text-sm">{kind === "abertas" ? "Propostas até" : "Atualizados até"}</label>
              <input id="pncp-ate" type="date" value={ate} onChange={(e) => setAte(e.target.value)} className={field} />
            </div>
          )}
          <div className="space-y-1.5">
            <label htmlFor="pncp-uf" className="text-sm">UF (opcional)</label>
            <input id="pncp-uf" value={uf} maxLength={2} onChange={(e) => setUf(e.target.value.replace(/[^a-z]/gi, ""))} placeholder="SP" className={cn(field, "uppercase")} />
          </div>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="pncp-extra" className="text-sm">Algo mais? (opcional)</label>
          <input id="pncp-extra" value={extra} onChange={(e) => setExtra(e.target.value)} placeholder="Ex.: só valores acima de R$ 1 milhão" className={field} />
        </div>
      </section>

      <section className={cn("flex flex-col rounded-[26px] p-5 text-white sm:p-6", hero)} aria-label="Pedido para o Orbital">
        <p className="text-sm text-indigo-200/80">Pedido que vai para o Orbital</p>
        <pre className="mt-3 flex-1 whitespace-pre-wrap rounded-2xl bg-black/25 p-4 font-outfit text-sm leading-relaxed text-white/90" data-testid="pncp-prompt">
          {prompt}
        </pre>
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          <a href={claudeLink(prompt)} target="_blank" rel="noopener noreferrer" className="flex h-12 items-center justify-center gap-2 rounded-full bg-white text-sm font-medium text-indigo-950 hover:bg-indigo-50" data-testid="pncp-abrir">
            <Search className="h-4 w-4" /> Buscar no Claude
          </a>
          <button
            onClick={() => {
              navigator.clipboard?.writeText(prompt).then(
                () => {
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1800);
                },
                () => setCopied(false)
              );
            }}
            className="flex h-12 items-center justify-center gap-2 rounded-full bg-white/10 text-sm hover:bg-white/15"
          >
            <Copy className="h-4 w-4" /> {copied ? "Copiado!" : "Copiar pedido"}
          </button>
        </div>
        <p className="mt-3 text-[11px] leading-relaxed text-white/55">
          A busca roda no Claude porque o app não acessa a internet por segurança. Quando os resultados chegarem, baixe o edital escolhido e traga para a aba <b>Analisar edital</b>.
        </p>
      </section>
    </div>
  );
}

