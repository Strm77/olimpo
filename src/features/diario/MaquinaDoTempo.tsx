/**
 * Máquina do Tempo: escrever uma carta para o eu do futuro (lei da atração).
 * Depois de lacrada, a carta não pode ser lida nem editada até o dia escolhido; no dia,
 * ela abre aqui e (na conta com e-mail) chega por e-mail.
 */
import { useEffect, useState, type FormEvent } from "react";
import { Hourglass, Loader2, Mail, MailOpen, RefreshCw, Send, Sparkles, Stamp, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { field, smallLabel, whiteCard } from "@/features/cofrinho/ui";
import { useCartas, type Carta, type CartasStore } from "./cartas";

const pad = (n: number) => String(n).padStart(2, "0");
const isoDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d;
};
const addMonthsDate = (n: number) => {
  const d = new Date();
  d.setMonth(d.getMonth() + n);
  return d;
};
/** meia-noite (horário do aparelho) do dia escolhido */
const midnight = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d, 0, 0, 0);
};
const longDate = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" });

function countdown(target: string, now: number) {
  const ms = new Date(target).getTime() - now;
  if (ms <= 0) return "chegou";
  const days = Math.ceil(ms / 86_400_000);
  if (days > 730) return `faltam ${Math.floor(days / 365)} anos`;
  if (days > 60) return `faltam ${Math.round(days / 30)} meses`;
  if (days > 1) return `faltam ${days} dias`;
  const hours = Math.ceil(ms / 3_600_000);
  return hours > 1 ? `faltam ${hours} horas` : "falta menos de 1 hora";
}

const QUICK = [
  { label: "1 mês", date: () => addMonthsDate(1) },
  { label: "6 meses", date: () => addMonthsDate(6) },
  { label: "1 ano", date: () => addMonthsDate(12) },
  { label: "5 anos", date: () => addMonthsDate(60) },
];

export function MaquinaDoTempo({ cloud, email, vaultKey }: { cloud: boolean; email?: string; vaultKey: CryptoKey }) {
  const store = useCartas({ cloud, vaultKey });
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(t);
  }, []);
  const serverNow = now + store.offset;
  const sealed = store.cartas.filter((c) => !c.liberada);
  const arrived = store.cartas.filter((c) => c.liberada);

  return (
    <div className="space-y-5" data-testid="maquina-do-tempo">
      <section className="relative overflow-hidden rounded-[26px] bg-ink p-5 text-white sm:p-7">
        <div className="pointer-events-none absolute -right-12 -top-16 h-56 w-56 rounded-full border border-white/10" />
        <div className="pointer-events-none absolute -right-4 -top-6 h-36 w-36 rounded-full border border-acid/25" />
        <div className="relative flex flex-wrap items-center gap-4">
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-[18px] bg-acid text-ink">
            <Hourglass className="h-7 w-7" />
          </span>
          <div className="min-w-[min(100%,14rem)] flex-1">
            <p className="text-xs uppercase tracking-[0.3em] text-acid/80">Cartas para o futuro</p>
            <h2 className="font-display text-2xl tracking-wide sm:text-3xl">Máquina do Tempo</h2>
            <p className="text-sm text-white/60">Escreva para o seu eu do futuro como se o que você deseja já fosse realidade. A carta fica lacrada até o dia escolhido.</p>
          </div>
        </div>
        <div className="relative mt-5 flex flex-wrap gap-2 text-xs">
          <span className="rounded-full bg-white/10 px-3 py-1.5">
            <Stamp className="mr-1 inline h-3.5 w-3.5" /> {sealed.length} lacrada(s)
          </span>
          <span className="rounded-full bg-white/10 px-3 py-1.5">
            <MailOpen className="mr-1 inline h-3.5 w-3.5" /> {arrived.length} recebida(s)
          </span>
        </div>
      </section>

      {!cloud && (
        <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Conta de teste: a carta fica só neste aparelho, criptografada, e a data é conferida pelo relógio do aparelho. O envio por e-mail e a trava pelo servidor funcionam com a conta de e-mail.
        </p>
      )}
      {store.error && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">
          <span className="flex-1">{store.error}</span>
          <button onClick={() => void store.reload()} className="flex items-center gap-1.5 font-medium underline">
            <RefreshCw className="h-3.5 w-3.5" /> Tentar de novo
          </button>
        </div>
      )}

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        <Escrever store={store} cloud={cloud} email={email} />
        <div className="space-y-5">
          {store.loading ? (
            <div className="grid place-items-center py-12 text-neutral-500">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          ) : (
            <>
              {arrived.length > 0 && (
                <section className="space-y-3" aria-label="Cartas que chegaram">
                  <h3 className="px-1 text-sm font-medium text-neutral-500">Chegaram</h3>
                  {arrived.map((c) => (
                    <Recebida key={c.id} carta={c} store={store} />
                  ))}
                </section>
              )}
              <section className="space-y-3" aria-label="Cartas lacradas">
                <h3 className="px-1 text-sm font-medium text-neutral-500">Lacradas</h3>
                {sealed.length === 0 ? (
                  <p className={cn(whiteCard, "text-sm text-neutral-500")}>Nenhuma carta viajando no tempo ainda.</p>
                ) : (
                  sealed.map((c) => <Lacrada key={c.id} carta={c} now={serverNow} email={email} store={store} />)
                )}
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------- escrever e lacrar ---------- */
function Escrever({ store, cloud, email }: { store: CartasStore; cloud: boolean; email?: string }) {
  const tomorrow = isoDate(addDays(1));
  const [titulo, setTitulo] = useState("");
  const [texto, setTexto] = useState("");
  const [data, setData] = useState(() => isoDate(addMonthsDate(12)));
  const [porEmail, setPorEmail] = useState(true);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  const valid = texto.trim().length > 0 && data >= tomorrow;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    if (data < tomorrow) return setError("Escolha uma data a partir de amanhã.");
    if (!confirming) return setConfirming(true);
    setBusy(true);
    const err = await store.lacrar(titulo.trim(), texto.trim(), midnight(data), cloud && porEmail);
    setBusy(false);
    setConfirming(false);
    if (err) return setError(err);
    setDone(`Carta lacrada! Ela abre em ${longDate(midnight(data).toISOString())}.`);
    setTitulo("");
    setTexto("");
  };

  return (
    <form onSubmit={submit} className={cn(whiteCard, "space-y-4")} aria-label="Escrever carta para o futuro">
      <div className="flex items-center gap-2">
        <Sparkles className="h-5 w-5" />
        <p className="text-xl font-light">Nova carta</p>
      </div>
      {done && (
        <p role="status" className="rounded-2xl bg-acid/40 px-4 py-3 text-sm text-ink">
          {done}
        </p>
      )}
      <label className="block">
        <span className={smallLabel}>Título</span>
        <input value={titulo} onChange={(e) => (setTitulo(e.target.value), setDone(""))} maxLength={120} placeholder="Para mim, daqui a um ano" className={field} />
      </label>
      <label className="block">
        <span className={smallLabel}>Carta</span>
        <textarea
          value={texto}
          onChange={(e) => (setTexto(e.target.value), setConfirming(false), setDone(""))}
          maxLength={20000}
          rows={12}
          placeholder={"Querido eu do futuro,\n\nHoje eu agradeço porque…"}
          aria-label="Texto da carta"
          className="min-h-[260px] w-full resize-y rounded-[22px] border border-transparent bg-[#faf7ee] p-4 font-[Georgia,serif] text-base leading-relaxed text-ink outline-none placeholder:text-neutral-400 focus-visible:ring-2 focus-visible:ring-acid"
        />
      </label>

      <div>
        <span className={smallLabel}>Abrir em</span>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={data}
            min={tomorrow}
            onChange={(e) => (setData(e.target.value), setConfirming(false))}
            aria-label="Data em que a carta abre"
            className={cn(field, "w-auto")}
          />
          {QUICK.map((q) => (
            <button key={q.label} type="button" onClick={() => (setData(isoDate(q.date())), setConfirming(false))} className={cn("h-9 rounded-full px-3 text-sm", data === isoDate(q.date()) ? "bg-ink text-white" : "bg-[#f2f2ee] text-neutral-600")}>
              {q.label}
            </button>
          ))}
        </div>
      </div>

      {cloud ? (
        <label className="flex items-start gap-3 rounded-2xl bg-[#f6f6f3] p-3 text-sm">
          <input type="checkbox" checked={porEmail} onChange={(e) => setPorEmail(e.target.checked)} className="mt-0.5 h-5 w-5 accent-[#0d0d0d]" />
          <span>
            <span className="font-medium">Receber também por e-mail no dia</span>
            <span className="block text-xs text-neutral-500">Vai para {email ?? "o e-mail da sua conta"}. O e-mail só é enviado a partir da data escolhida.</span>
          </span>
        </label>
      ) : null}

      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}

      {confirming && (
        <div role="alert" className="rounded-2xl bg-ink p-4 text-sm text-white">
          <p className="font-medium text-acid">Lacrar a carta?</p>
          <p className="mt-1 text-white/70">
            Depois de lacrada, ela não pode ser lida nem editada até <strong className="text-white">{longDate(midnight(data).toISOString())}</strong>. Você ainda poderá apagá-la.
          </p>
        </div>
      )}

      <div className="flex justify-end gap-2">
        {confirming && (
          <Button type="button" variant="light" className="h-11" onClick={() => setConfirming(false)}>
            Voltar
          </Button>
        )}
        <Button type="submit" variant={confirming ? "dark" : "lime"} disabled={busy || !valid} className="h-11">
          {busy ? <Loader2 className="animate-spin" /> : confirming ? <Stamp /> : <Send />} {confirming ? "Sim, lacrar carta" : "Lacrar e enviar ao futuro"}
        </Button>
      </div>
    </form>
  );
}

/* ---------- carta lacrada ---------- */
function Lacrada({ carta, now, email, store }: { carta: Carta; now: number; email?: string; store: CartasStore }) {
  const [confirm, setConfirm] = useState(false);
  return (
    <article className="relative overflow-hidden rounded-[26px] bg-gradient-to-br from-[#1f1f1f] to-[#0d0d0d] p-5 text-white" data-testid="carta-lacrada">
      <div className="flex items-start gap-4">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[#b48526] text-[#fff2c4] shadow-[inset_0_-3px_0_rgba(0,0,0,0.25)]" aria-hidden>
          <Stamp className="h-6 w-6" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-light">{carta.titulo || "Carta sem título"}</p>
          <p className="text-sm text-white/60">Abre em {longDate(carta.abrirEm)}</p>
          <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-acid px-2.5 py-1 text-xs font-medium text-ink">
            <Hourglass className="h-3.5 w-3.5" /> {countdown(carta.abrirEm, now)}
          </p>
          {carta.enviarEmail && (
            <p className="mt-2 flex items-center gap-1.5 text-xs text-white/50">
              <Mail className="h-3.5 w-3.5" /> chega por e-mail{email ? ` em ${email}` : ""}
            </p>
          )}
          <p className="mt-1 text-xs text-white/35">Escrita em {longDate(carta.criadaEm)}</p>
        </div>
        <button onClick={() => setConfirm(true)} aria-label="Apagar carta" className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-white/50 hover:bg-white/10 hover:text-red-300">
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
      {confirm && <ConfirmDelete onCancel={() => setConfirm(false)} onConfirm={() => void store.apagar(carta.id)} dark />}
    </article>
  );
}

/* ---------- carta que chegou ---------- */
function Recebida({ carta, store }: { carta: Carta; store: CartasStore }) {
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const isNew = !carta.abertaEm;
  return (
    <article className={cn(whiteCard, "space-y-3", isNew && "ring-2 ring-acid")} data-testid="carta-recebida">
      <div className="flex items-start gap-3">
        <span className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-full", isNew ? "bg-acid text-ink" : "bg-[#f2f2ee] text-neutral-600")}>
          {isNew ? <Mail className="h-5 w-5" /> : <MailOpen className="h-5 w-5" />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-light">{carta.titulo || "Uma carta do seu passado"}</p>
          <p className="text-xs text-neutral-500">
            Escrita em {longDate(carta.criadaEm)} · chegou em {longDate(carta.abrirEm)}
          </p>
        </div>
        <button onClick={() => setConfirm(true)} aria-label="Apagar carta" className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-neutral-400 hover:bg-red-50 hover:text-red-600">
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
      {open ? (
        <div className="rounded-[22px] bg-[#faf7ee] p-5 font-[Georgia,serif] text-base leading-relaxed text-ink animate-in fade-in slide-in-from-top-1 duration-300">
          <p className="whitespace-pre-wrap break-words">{carta.conteudo ?? "Não consegui abrir o texto desta carta."}</p>
        </div>
      ) : (
        <Button
          variant="lime"
          className="h-11 w-full"
          onClick={() => {
            setOpen(true);
            if (isNew) void store.abrir(carta.id);
          }}
        >
          <MailOpen /> {isNew ? "Abrir a carta" : "Ler de novo"}
        </Button>
      )}
      {confirm && <ConfirmDelete onCancel={() => setConfirm(false)} onConfirm={() => void store.apagar(carta.id)} />}
    </article>
  );
}

function ConfirmDelete({ onCancel, onConfirm, dark }: { onCancel: () => void; onConfirm: () => void; dark?: boolean }) {
  return (
    <div role="alert" className={cn("mt-3 flex flex-wrap items-center gap-2 rounded-2xl p-3 text-sm", dark ? "bg-white/10 text-white" : "bg-red-50 text-red-700")}>
      <span className="flex-1">Apagar esta carta para sempre?</span>
      <Button variant="light" className="h-9" onClick={onCancel}>
        Cancelar
      </Button>
      <Button className="h-9 rounded-full bg-red-500 text-white hover:bg-red-600" onClick={onConfirm}>
        Apagar
      </Button>
    </div>
  );
}
