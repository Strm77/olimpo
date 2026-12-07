/**
 * Menu Diário de bordo: como foi meu dia, minha semana, meu mês. Tudo protegido por uma
 * senha própria do diário e criptografado no aparelho (lib/cofre.ts): o servidor só guarda
 * texto embaralhado. O diário tranca sozinho ao sair do menu, depois de 5 minutos sem uso
 * ou 1 minuto com o app em segundo plano.
 * Inclui a Máquina do Tempo (cartas para o eu do futuro).
 */
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { BookLock, CalendarDays, Eye, EyeOff, Feather, Hourglass, KeyRound, Loader2, Lock, LockKeyhole, NotebookText, Pencil, Search, ShieldCheck, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { createVault, cryptoAvailable, openVault, seal, unseal, type Sealed, type VaultMeta } from "@/lib/cofre";
import { load, save, usePersisted } from "@/lib/storage";
import { field, smallLabel, whiteCard } from "@/features/cofrinho/ui";
import { resealLocalCartas, type LocalCarta } from "./cartas";
import { MaquinaDoTempo } from "./MaquinaDoTempo";

/* ======================= dados ======================= */
export type Kind = "dia" | "semana" | "mes";
export type Entry = { kind: Kind; date: string; title: string; text: string; mood: number | null };
type Item = { id: string; createdAt: string; updatedAt: string; data: Sealed };
type Decoded = Item & { entry: Entry };

const MIN_PASSWORD = 6;
const IDLE_LOCK_MS = 5 * 60_000;
const BACKGROUND_LOCK_MS = 60_000;

const KINDS: { id: Kind; label: string; plural: string; ask: string; prompts: string[] }[] = [
  { id: "dia", label: "Dia", plural: "Dias", ask: "Como foi o seu dia?", prompts: ["O que me fez sorrir hoje?", "O que aprendi hoje?", "Pelo que sou grato hoje?", "O que eu faria diferente?"] },
  { id: "semana", label: "Semana", plural: "Semanas", ask: "Como foi a sua semana?", prompts: ["Qual foi a maior vitória da semana?", "O que me drenou energia?", "O que quero levar para a próxima semana?"] },
  { id: "mes", label: "Mês", plural: "Meses", ask: "Como foi o seu mês?", prompts: ["Quais metas avancei este mês?", "Que momento quero lembrar para sempre?", "O que o próximo mês precisa ter?"] },
];
const MOODS = ["😞", "😕", "😐", "🙂", "😄"];

const pad = (n: number) => String(n).padStart(2, "0");
const isoDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseDate = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d || 1);
};
const mondayOf = (iso: string) => {
  const d = parseDate(iso);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return isoDate(d);
};
const br = (d: Date) => d.toLocaleDateString("pt-BR");

/** "Domingo, 7 de dezembro de 2026" · "Semana de 07/12 a 13/12/2026" · "Dezembro de 2026" */
export function periodLabel(kind: Kind, iso: string) {
  const d = parseDate(iso);
  if (kind === "mes") {
    const s = d.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  if (kind === "semana") {
    const end = new Date(d);
    end.setDate(end.getDate() + 6);
    return `Semana de ${d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })} a ${br(end)}`;
  }
  const s = d.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** data guardada para cada tipo: o próprio dia, a segunda-feira da semana ou o dia 1 do mês */
const normalize = (kind: Kind, iso: string) => (kind === "semana" ? mondayOf(iso) : kind === "mes" ? `${iso.slice(0, 7)}-01` : iso);

const emptyEntry = (kind: Kind = "dia"): Entry => ({ kind, date: normalize(kind, isoDate(new Date())), title: "", text: "", mood: null });

/* ======================= menu ======================= */
export function Diario({ cloud, email }: { cloud: boolean; email?: string }) {
  const [meta, setMeta] = usePersisted<VaultMeta | null>("diario:cofre", null);
  const [key, setKey] = useState<CryptoKey | null>(null);
  const [notice, setNotice] = useState("");
  const lock = useCallback(() => setKey(null), []);

  if (!cryptoAvailable())
    return (
      <div className={cn(whiteCard, "mx-auto max-w-lg text-center")}>
        <LockKeyhole className="mx-auto h-8 w-8" />
        <p className="mt-3 text-lg">Este navegador não tem criptografia disponível.</p>
        <p className="mt-1 text-sm text-neutral-500">Abra o Olimpo pelo site (https) ou atualize o navegador para usar o diário protegido.</p>
      </div>
    );

  if (!key)
    return (
      <VaultGate
        meta={meta}
        notice={notice}
        onCreate={async (password) => {
          const v = await createVault(password);
          setMeta(v.meta);
          setNotice("");
          setKey(v.key);
        }}
        onOpen={async (password) => {
          if (!meta) return false;
          const k = await openVault(meta, password);
          if (k) {
            setNotice("");
            setKey(k);
          }
          return !!k;
        }}
        onReset={() => {
          save("diario:entradas", []);
          save("diario:rascunho", null);
          save("diario:cartas", []);
          setMeta(null);
          setNotice("O diário foi apagado. Crie uma senha nova para começar de novo.");
        }}
      />
    );

  return (
    <Unlocked
      vaultKey={key}
      cloud={cloud}
      email={email}
      onLock={lock}
      onChangePassword={async (current, next) => {
        if (!meta) return "Diário sem senha.";
        const old = await openVault(meta, current);
        if (!old) return "A senha atual não confere.";
        const v = await createVault(next);
        // recifra tudo com a chave nova antes de trocar a senha
        const items = load<Item[]>("diario:entradas", []);
        const reItems = await Promise.all(items.map(async (it) => ({ ...it, data: await seal(v.key, await unseal(old, it.data)) })));
        const draft = load<Sealed | null>("diario:rascunho", null);
        const cartas = load<LocalCarta[]>("diario:cartas", []);
        save("diario:entradas", reItems);
        save("diario:rascunho", draft ? await seal(v.key, await unseal(old, draft)) : null);
        save("diario:cartas", await resealLocalCartas(cartas, old, v.key));
        setMeta(v.meta);
        setNotice("Senha trocada. Abra o diário com a senha nova.");
        setKey(null);
        return null;
      }}
    />
  );
}

/* ======================= portão (criar / abrir) ======================= */
function VaultGate({
  meta,
  notice,
  onCreate,
  onOpen,
  onReset,
}: {
  meta: VaultMeta | null;
  notice: string;
  onCreate: (password: string) => Promise<void>;
  onOpen: (password: string) => Promise<boolean>;
  onReset: () => void;
}) {
  const creating = !meta;
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [forgot, setForgot] = useState(false);
  const [confirmText, setConfirmText] = useState("");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    if (creating) {
      if (pw.length < MIN_PASSWORD) return setError(`Use pelo menos ${MIN_PASSWORD} caracteres.`);
      if (pw !== pw2) return setError("As senhas não conferem.");
    }
    setBusy(true);
    try {
      if (creating) await onCreate(pw);
      else if (!(await onOpen(pw))) {
        setError("Senha incorreta.");
        setPw("");
      }
    } catch {
      setError("Não consegui abrir o cofre neste navegador.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-md py-4 sm:py-10">
      <div className="overflow-hidden rounded-[30px] bg-ink p-6 text-white shadow-xl sm:p-8">
        <span className="grid h-14 w-14 place-items-center rounded-[18px] bg-acid text-ink">
          <BookLock className="h-7 w-7" />
        </span>
        <h2 className="mt-5 text-2xl font-light">{creating ? "Crie a senha do seu diário" : "Diário trancado"}</h2>
        <p className="mt-1 text-sm text-white/60">
          {creating
            ? "Tudo o que você escrever será criptografado neste aparelho com esta senha. Nem o servidor consegue ler."
            : "Digite a senha do diário para abrir."}
        </p>
        {notice && <p className="mt-4 rounded-2xl bg-white/10 px-4 py-3 text-sm text-acid">{notice}</p>}

        {!forgot ? (
          <form onSubmit={submit} className="mt-6 space-y-3">
            <div className="relative">
              <input
                type={show ? "text" : "password"}
                value={pw}
                onChange={(e) => setPw(e.target.value)}
                autoComplete={creating ? "new-password" : "current-password"}
                aria-label="Senha do diário"
                placeholder="Senha do diário"
                autoFocus
                className="h-12 w-full rounded-full border border-white/15 bg-white/10 px-5 pr-12 text-white outline-none placeholder:text-white/40 focus:border-acid"
              />
              <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? "Esconder senha" : "Mostrar senha"} className="absolute right-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full text-white/60">
                {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {creating && (
              <input
                type={show ? "text" : "password"}
                value={pw2}
                onChange={(e) => setPw2(e.target.value)}
                autoComplete="new-password"
                aria-label="Repita a senha do diário"
                placeholder="Repita a senha"
                className="h-12 w-full rounded-full border border-white/15 bg-white/10 px-5 text-white outline-none placeholder:text-white/40 focus:border-acid"
              />
            )}
            {error && (
              <p role="alert" className="px-2 text-sm text-red-300">
                {error}
              </p>
            )}
            <Button type="submit" variant="lime" disabled={busy || !pw} className="h-12 w-full text-base">
              {busy ? <Loader2 className="animate-spin" /> : <KeyRound />} {creating ? "Criar diário protegido" : "Abrir diário"}
            </Button>
            {creating ? (
              <p className="px-2 pt-1 text-xs leading-relaxed text-white/50">
                <strong className="text-white/80">Importante:</strong> não existe recuperação. Se esquecer esta senha, o que estiver escrito não pode ser lido por ninguém. Ela é diferente da senha de login.
              </p>
            ) : (
              <button type="button" onClick={() => setForgot(true)} className="w-full py-2 text-xs text-white/50 underline-offset-2 hover:underline">
                Esqueci a senha do diário
              </button>
            )}
          </form>
        ) : (
          <div className="mt-6 space-y-3 text-sm">
            <p className="text-white/70">
              A senha do diário não pode ser recuperada: o conteúdo é criptografado com ela e ninguém tem cópia. O único caminho é apagar o diário e começar um novo. As cartas da Máquina do Tempo guardadas no servidor não são apagadas.
            </p>
            <label className="block text-xs text-white/50">
              Para apagar, digite APAGAR
              <input value={confirmText} onChange={(e) => setConfirmText(e.target.value)} aria-label="Confirmação para apagar o diário" className="mt-1 h-11 w-full rounded-full border border-white/15 bg-white/10 px-4 text-white outline-none focus:border-red-300" />
            </label>
            <div className="flex gap-2">
              <Button type="button" variant="light" className="h-11 flex-1" onClick={() => setForgot(false)}>
                Voltar
              </Button>
              <Button type="button" disabled={confirmText.trim().toUpperCase() !== "APAGAR"} className="h-11 flex-1 rounded-full bg-red-500 text-white hover:bg-red-600" onClick={onReset}>
                <Trash2 /> Apagar diário
              </Button>
            </div>
          </div>
        )}
      </div>
      <p className="mt-4 flex items-center justify-center gap-1.5 text-xs text-neutral-500">
        <ShieldCheck className="h-3.5 w-3.5" /> AES-256 · a senha nunca sai deste aparelho
      </p>
    </div>
  );
}

/* ======================= diário aberto ======================= */
type Tab = "escrever" | "linha" | "maquina";

function Unlocked({
  vaultKey,
  cloud,
  email,
  onLock,
  onChangePassword,
}: {
  vaultKey: CryptoKey;
  cloud: boolean;
  email?: string;
  onLock: () => void;
  onChangePassword: (current: string, next: string) => Promise<string | null>;
}) {
  const [items, setItems] = usePersisted<Item[]>("diario:entradas", []);
  const [decoded, setDecoded] = useState<Decoded[] | null>(null);
  const [tab, setTab] = useState<Tab>("escrever");
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState<Entry>(() => emptyEntry());
  const [draftReady, setDraftReady] = useState(false);
  const [settings, setSettings] = useState(false);

  /* decifra as entradas (de novo quando outro aparelho muda algo) */
  const cache = useRef(new Map<string, Entry>());
  useEffect(() => {
    let alive = true;
    (async () => {
      const out: Decoded[] = [];
      for (const it of items) {
        let entry = cache.current.get(it.data.iv);
        if (!entry) {
          try {
            entry = await unseal<Entry>(vaultKey, it.data);
            cache.current.set(it.data.iv, entry);
          } catch {
            continue; // cifrado com outra chave: ignora
          }
        }
        out.push({ ...it, entry });
      }
      if (alive) setDecoded(out);
    })();
    return () => {
      alive = false;
    };
  }, [items, vaultKey]);

  /* rascunho: volta ao abrir e é guardado (criptografado) enquanto se escreve */
  useEffect(() => {
    const saved = load<Sealed | null>("diario:rascunho", null);
    (async () => {
      if (saved) {
        const d = await unseal<{ entry: Entry; editing: string | null }>(vaultKey, saved).catch(() => null);
        if (d) {
          setDraft(d.entry);
          setEditing(d.editing);
        }
      }
      setDraftReady(true);
    })();
  }, [vaultKey]);
  useEffect(() => {
    if (!draftReady) return;
    const t = window.setTimeout(async () => {
      const empty = !draft.text.trim() && !draft.title.trim();
      save("diario:rascunho", empty ? null : await seal(vaultKey, { entry: draft, editing }));
    }, 1500);
    return () => window.clearTimeout(t);
  }, [draft, editing, draftReady, vaultKey]);

  /* tranca sozinho: 5 min sem mexer ou 1 min em segundo plano */
  useEffect(() => {
    let idle = window.setTimeout(onLock, IDLE_LOCK_MS);
    let hiddenAt = 0;
    const reset = () => {
      window.clearTimeout(idle);
      idle = window.setTimeout(onLock, IDLE_LOCK_MS);
    };
    const vis = () => {
      if (document.visibilityState === "hidden") hiddenAt = Date.now();
      else if (hiddenAt && Date.now() - hiddenAt > BACKGROUND_LOCK_MS) onLock();
    };
    const evs = ["pointerdown", "keydown", "wheel", "touchstart"] as const;
    evs.forEach((e) => window.addEventListener(e, reset, { passive: true }));
    document.addEventListener("visibilitychange", vis);
    return () => {
      window.clearTimeout(idle);
      evs.forEach((e) => window.removeEventListener(e, reset));
      document.removeEventListener("visibilitychange", vis);
    };
  }, [onLock]);

  const saveEntry = async (entry: Entry) => {
    const now = new Date().toISOString();
    const data = await seal(vaultKey, { ...entry, date: normalize(entry.kind, entry.date) });
    setItems((list) =>
      editing && list.some((i) => i.id === editing)
        ? list.map((i) => (i.id === editing ? { ...i, updatedAt: now, data } : i))
        : [...list, { id: crypto.randomUUID(), createdAt: now, updatedAt: now, data }]
    );
    setEditing(null);
    setDraft(emptyEntry(entry.kind));
    save("diario:rascunho", null);
    setTab("linha");
  };

  const edit = (d: Decoded) => {
    setEditing(d.id);
    setDraft(d.entry);
    setTab("escrever");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const tabs: { id: Tab; label: string; icon: ReactNode }[] = [
    { id: "escrever", label: editing ? "Editando" : "Escrever", icon: <Feather /> },
    { id: "linha", label: "Linha do tempo", icon: <NotebookText /> },
    { id: "maquina", label: "Máquina do Tempo", icon: <Hourglass /> },
  ];

  return (
    <div className="space-y-5" data-testid="diario">
      <div className="flex flex-wrap items-center gap-3">
        <div role="tablist" aria-label="Diário" className="inline-flex max-w-full overflow-x-auto rounded-full bg-white p-1 [scrollbar-width:none]">
          {tabs.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={cn("flex h-9 shrink-0 items-center gap-2 rounded-full px-4 text-sm transition-colors [&_svg]:h-4 [&_svg]:w-4", tab === t.id ? "bg-ink text-white" : "text-neutral-600 hover:text-ink")}
            >
              {t.icon} {t.label}
              {t.id === "linha" && decoded && <span className={cn("text-xs", tab === t.id ? "text-acid" : "text-neutral-400")}>{decoded.length}</span>}
            </button>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-2">
          <button onClick={() => setSettings((s) => !s)} aria-expanded={settings} className="flex h-10 items-center gap-2 rounded-full bg-white px-4 text-sm text-neutral-600 hover:text-ink">
            <KeyRound className="h-4 w-4" /> <span className="max-sm:sr-only">Senha</span>
          </button>
          <Button variant="dark" onClick={onLock} className="h-10">
            <Lock /> Trancar
          </Button>
        </div>
      </div>

      {settings && <ChangePassword onSubmit={onChangePassword} onClose={() => setSettings(false)} />}

      {tab === "escrever" && (
        <Composer
          draft={draft}
          setDraft={setDraft}
          editing={!!editing}
          onCancel={() => {
            setEditing(null);
            setDraft(emptyEntry(draft.kind));
            save("diario:rascunho", null);
          }}
          onSave={saveEntry}
        />
      )}
      {tab === "linha" && (
        <Timeline
          list={decoded}
          onEdit={edit}
          onDelete={(id) => setItems((l) => l.filter((i) => i.id !== id))}
          onWrite={() => setTab("escrever")}
        />
      )}
      {tab === "maquina" && <MaquinaDoTempo cloud={cloud} email={email} vaultKey={vaultKey} />}

      <p className="flex items-center justify-center gap-1.5 text-center text-xs text-neutral-500">
        <ShieldCheck className="h-3.5 w-3.5 shrink-0" /> Criptografado neste aparelho. Tranca sozinho ao sair do menu, após 5 min sem uso ou 1 min em segundo plano.
      </p>
    </div>
  );
}

/* ======================= escrever ======================= */
function Composer({ draft, setDraft, editing, onCancel, onSave }: { draft: Entry; setDraft: (e: Entry) => void; editing: boolean; onCancel: () => void; onSave: (e: Entry) => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const kind = KINDS.find((k) => k.id === draft.kind)!;
  const set = (patch: Partial<Entry>) => setDraft({ ...draft, ...patch });
  const words = draft.text.trim() ? draft.text.trim().split(/\s+/).length : 0;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!draft.text.trim()) return;
    setBusy(true);
    try {
      await onSave(draft);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className={cn(whiteCard, "space-y-4")} aria-label="Escrever no diário">
      <div className="flex flex-wrap items-center gap-3">
        <div role="radiogroup" aria-label="Tipo de registro" className="inline-flex rounded-full bg-[#f2f2ee] p-1">
          {KINDS.map((k) => (
            <button
              key={k.id}
              type="button"
              role="radio"
              aria-checked={draft.kind === k.id}
              onClick={() => setDraft({ ...draft, kind: k.id, date: normalize(k.id, draft.date) })}
              className={cn("h-9 rounded-full px-4 text-sm transition-colors", draft.kind === k.id ? "bg-ink text-white" : "text-neutral-600 hover:text-ink")}
            >
              {k.label}
            </button>
          ))}
        </div>
        <label className="ml-auto flex items-center gap-2 text-sm text-neutral-500">
          <CalendarDays className="h-4 w-4" />
          {draft.kind === "mes" ? (
            <input type="month" value={draft.date.slice(0, 7)} onChange={(e) => e.target.value && set({ date: `${e.target.value}-01` })} aria-label="Mês" className={cn(field, "h-10 w-auto")} />
          ) : (
            <input type="date" value={draft.date} onChange={(e) => e.target.value && set({ date: normalize(draft.kind, e.target.value) })} aria-label={draft.kind === "semana" ? "Semana" : "Dia"} className={cn(field, "h-10 w-auto")} />
          )}
        </label>
      </div>

      <div>
        <p className="text-2xl font-light tracking-tight">{kind.ask}</p>
        <p className="text-sm text-neutral-500">{periodLabel(draft.kind, draft.date)}</p>
      </div>

      <input value={draft.title} onChange={(e) => set({ title: e.target.value })} maxLength={120} placeholder="Título (opcional)" aria-label="Título" className={field} />

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-neutral-500">Humor</span>
        {MOODS.map((m, i) => (
          <button
            key={m}
            type="button"
            aria-label={`Humor ${i + 1} de 5`}
            aria-pressed={draft.mood === i + 1}
            onClick={() => set({ mood: draft.mood === i + 1 ? null : i + 1 })}
            className={cn("grid h-10 w-10 place-items-center rounded-full text-xl transition", draft.mood === i + 1 ? "bg-acid ring-2 ring-ink" : "bg-[#f2f2ee] opacity-70 hover:opacity-100")}
          >
            {m}
          </button>
        ))}
      </div>

      <textarea
        value={draft.text}
        onChange={(e) => set({ text: e.target.value })}
        placeholder="Escreva livremente…"
        aria-label="Texto do diário"
        rows={10}
        className="min-h-[240px] w-full resize-y rounded-[22px] border border-transparent bg-[#f2f2ee] p-4 text-base leading-relaxed text-ink outline-none placeholder:text-neutral-400 focus-visible:ring-2 focus-visible:ring-acid"
      />

      <div className="flex flex-wrap gap-2">
        {kind.prompts.map((p) => (
          <button key={p} type="button" onClick={() => set({ text: draft.text ? `${draft.text.trimEnd()}\n\n${p}\n` : `${p}\n` })} className="rounded-full border border-black/5 bg-white px-3 py-1.5 text-xs text-neutral-600 hover:bg-[#f2f2ee]">
            + {p}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3 border-t border-black/5 pt-4">
        <span className="text-xs text-neutral-400">{words} palavra(s) · rascunho guardado criptografado</span>
        <div className="ml-auto flex gap-2">
          {(editing || draft.text) && (
            <Button type="button" variant="light" onClick={onCancel} className="h-11">
              {editing ? "Cancelar edição" : "Limpar"}
            </Button>
          )}
          <Button type="submit" variant="lime" disabled={busy || !draft.text.trim()} className="h-11">
            {busy ? <Loader2 className="animate-spin" /> : <LockKeyhole />} {editing ? "Salvar alterações" : "Guardar no diário"}
          </Button>
        </div>
      </div>
    </form>
  );
}

/* ======================= linha do tempo ======================= */
function Timeline({ list, onEdit, onDelete, onWrite }: { list: Decoded[] | null; onEdit: (d: Decoded) => void; onDelete: (id: string) => void; onWrite: () => void }) {
  const [filter, setFilter] = useState<Kind | "todos">("todos");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);

  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    return (list ?? [])
      .filter((d) => filter === "todos" || d.entry.kind === filter)
      .filter((d) => !term || `${d.entry.title} ${d.entry.text}`.toLowerCase().includes(term))
      .sort((a, b) => b.entry.date.localeCompare(a.entry.date) || b.updatedAt.localeCompare(a.updatedAt));
  }, [list, filter, q]);

  const groups = useMemo(() => {
    const map = new Map<string, Decoded[]>();
    for (const d of shown) {
      const k = d.entry.date.slice(0, 7);
      map.set(k, [...(map.get(k) ?? []), d]);
    }
    return [...map.entries()];
  }, [shown]);

  const toggleOpen = useCallback((id: string) => setOpen((o) => (o === id ? null : id)), []);

  if (!list)
    return (
      <div className="grid place-items-center py-16 text-neutral-500">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {(["todos", "dia", "semana", "mes"] as const).map((k) => (
          <button key={k} onClick={() => setFilter(k)} aria-pressed={filter === k} className={cn("h-9 rounded-full px-4 text-sm", filter === k ? "bg-ink text-white" : "bg-white text-neutral-600")}>
            {k === "todos" ? "Todos" : KINDS.find((x) => x.id === k)!.plural}
          </button>
        ))}
        <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar no diário" aria-label="Buscar no diário" className={cn(field, "bg-white pl-10")} />
        </div>
      </div>

      {list.length === 0 ? (
        <div className={cn(whiteCard, "py-12 text-center")}>
          <Feather className="mx-auto h-8 w-8 text-neutral-400" />
          <p className="mt-3 text-lg">Seu diário está em branco</p>
          <p className="text-sm text-neutral-500">Comece contando como foi o seu dia.</p>
          <Button variant="lime" className="mt-4 h-11" onClick={onWrite}>
            <Feather /> Escrever agora
          </Button>
        </div>
      ) : shown.length === 0 ? (
        <p className="px-1 text-sm text-neutral-500">Nada encontrado com esse filtro.</p>
      ) : (
        groups.map(([month, entries]) => (
          <section key={month} className="space-y-3">
            <h3 className="px-1 text-sm font-medium text-neutral-500">{periodLabel("mes", `${month}-01`)}</h3>
            {entries.map((d) => {
              const long = d.entry.text.length > 280 || d.entry.text.split("\n").length > 5;
              const expanded = open === d.id;
              return (
                <article key={d.id} className={cn(whiteCard, "space-y-2")} data-kind={d.entry.kind}>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={cn("rounded-full px-2.5 py-1 text-xs font-medium", d.entry.kind === "dia" ? "bg-acid text-ink" : d.entry.kind === "semana" ? "bg-ink text-white" : "bg-[#efe7cf] text-[#6b5313]")}>
                      {KINDS.find((k) => k.id === d.entry.kind)!.label}
                    </span>
                    <span className="text-sm text-neutral-500">{periodLabel(d.entry.kind, d.entry.date)}</span>
                    {d.entry.mood && (
                      <span className="text-lg" aria-label={`Humor ${d.entry.mood} de 5`}>
                        {MOODS[d.entry.mood - 1]}
                      </span>
                    )}
                    <div className="ml-auto flex gap-1">
                      <button onClick={() => onEdit(d)} aria-label="Editar registro" className="grid h-9 w-9 place-items-center rounded-full text-neutral-500 hover:bg-[#f2f2ee] hover:text-ink">
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button onClick={() => setConfirm(d.id)} aria-label="Apagar registro" className="grid h-9 w-9 place-items-center rounded-full text-neutral-500 hover:bg-red-50 hover:text-red-600">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  {d.entry.title && <p className="text-xl font-light">{d.entry.title}</p>}
                  <p className={cn("whitespace-pre-wrap break-words leading-relaxed text-neutral-700", long && !expanded && "line-clamp-5")}>{d.entry.text}</p>
                  {long && (
                    <button onClick={() => toggleOpen(d.id)} className="py-1 text-sm font-medium text-ink underline-offset-2 hover:underline">
                      {expanded ? "Mostrar menos" : "Ler tudo"}
                    </button>
                  )}
                  {confirm === d.id && (
                    <div role="alert" className="flex flex-wrap items-center gap-2 rounded-2xl bg-red-50 p-3 text-sm text-red-700">
                      <span className="flex-1">Apagar este registro para sempre?</span>
                      <Button variant="light" className="h-9" onClick={() => setConfirm(null)}>
                        Cancelar
                      </Button>
                      <Button className="h-9 rounded-full bg-red-500 text-white hover:bg-red-600" onClick={() => onDelete(d.id)}>
                        Apagar
                      </Button>
                    </div>
                  )}
                </article>
              );
            })}
          </section>
        ))
      )}
    </div>
  );
}

/* ======================= trocar senha ======================= */
function ChangePassword({ onSubmit, onClose }: { onSubmit: (current: string, next: string) => Promise<string | null>; onClose: () => void }) {
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  const [next2, setNext2] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    if (next.length < MIN_PASSWORD) return setError(`A senha nova precisa de pelo menos ${MIN_PASSWORD} caracteres.`);
    if (next !== next2) return setError("As senhas novas não conferem.");
    setBusy(true);
    const err = await onSubmit(cur, next).catch(() => "Não consegui trocar a senha.");
    setBusy(false);
    if (err) setError(err);
  };

  return (
    <form onSubmit={submit} className={cn(whiteCard, "grid gap-3 sm:grid-cols-3")} aria-label="Trocar a senha do diário">
      <p className="text-sm text-neutral-500 sm:col-span-3">Trocar a senha do diário. Todo o conteúdo é criptografado de novo com a senha nova; depois o diário tranca.</p>
      <label>
        <span className={smallLabel}>Senha atual</span>
        <input type="password" value={cur} onChange={(e) => setCur(e.target.value)} autoComplete="current-password" className={field} />
      </label>
      <label>
        <span className={smallLabel}>Senha nova</span>
        <input type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" className={field} />
      </label>
      <label>
        <span className={smallLabel}>Repita a senha nova</span>
        <input type="password" value={next2} onChange={(e) => setNext2(e.target.value)} autoComplete="new-password" className={field} />
      </label>
      {error && (
        <p role="alert" className="text-sm text-red-600 sm:col-span-3">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2 sm:col-span-3">
        <Button type="button" variant="light" onClick={onClose} className="h-10">
          Cancelar
        </Button>
        <Button type="submit" variant="dark" disabled={busy || !cur || !next} className="h-10">
          {busy ? <Loader2 className="animate-spin" /> : <KeyRound />} Trocar senha
        </Button>
      </div>
    </form>
  );
}
