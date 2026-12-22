import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { Coffee, Eye, EyeOff, KeyRound, Lock, X } from "lucide-react";
import { cn } from "@/lib/utils";

export const PIN_MIN = 2;
export const PIN_MAX = 8;

/* ---------- botão Chill / Lock do topo ---------- */
/**
 * `adaptive`: no celular fica escuro e só com ícones (cabeçalho preto); a partir de `md` volta ao visual claro.
 * Os nomes "Chill" e "Lock" continuam acessíveis em qualquer tamanho.
 */
export function ModeToggle({ locked, onChill, onLock, adaptive = false }: { locked: boolean; onChill: () => void; onLock: () => void; adaptive?: boolean }) {
  const idle = adaptive ? "text-white/60 md:text-[#8a8a85] md:hover:text-[#f4f4f0]" : "text-neutral-500 hover:text-ink";
  const pad = adaptive ? "px-2.5 md:px-3" : "px-3 sm:px-4";
  const text = adaptive ? "max-md:sr-only" : undefined;
  return (
    <div role="radiogroup" aria-label="Modo de acesso" className={cn("flex items-center rounded-full p-1 md:p-[3px]", adaptive ? "bg-white/10 md:border md:border-[#262626] md:bg-[#121212]" : "bg-white")}>
      <button
        role="radio"
        aria-checked={!locked}
        onClick={() => locked && onChill()}
        className={cn("flex h-9 items-center gap-1.5 rounded-full text-sm transition-colors", adaptive && "md:h-7 md:gap-1 md:text-xs", pad, !locked ? "bg-acid text-ink" : idle)}
      >
        <Coffee className={cn("h-4 w-4", adaptive && "md:h-3.5 md:w-3.5")} /> <span className={text}>Chill</span>
      </button>
      <button
        role="radio"
        aria-checked={locked}
        onClick={() => !locked && onLock()}
        className={cn("flex h-9 items-center gap-1.5 rounded-full text-sm transition-colors", adaptive && "md:h-7 md:gap-1 md:text-xs", pad, locked ? (adaptive ? "bg-[#2a2a2a] text-acid" : "bg-ink text-acid") : idle)}
      >
        <Lock className={cn("h-4 w-4", adaptive && "md:h-3.5 md:w-3.5")} /> <span className={text}>Lock</span>
      </button>
    </div>
  );
}

/* ---------- cartão de vidro que pede a senha ---------- */
type GlassProps = {
  mode: "create" | "unlock";
  title: string;
  subtitle: string;
  /** retorna uma mensagem de erro, ou null quando deu certo */
  onSubmit: (pin: string) => string | null;
  onCancel?: () => void;
};

export function GlassPinCard({ mode, title, subtitle, onSubmit, onCancel }: GlassProps) {
  const [pin, setPin] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [shake, setShake] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const uid = useId();

  useEffect(() => {
    inputRef.current?.focus({ preventScroll: true });
  }, []);

  const fail = (msg: string) => {
    setError(msg);
    setShake((n) => n + 1);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (pin.length < PIN_MIN || pin.length > PIN_MAX) return fail(`A senha deve ter de ${PIN_MIN} a ${PIN_MAX} caracteres.`);
    if (mode === "create" && pin !== confirm) return fail("As senhas não conferem.");
    const err = onSubmit(pin);
    if (err) {
      fail(err);
      setPin("");
      inputRef.current?.focus();
    }
  };

  const input =
    "h-12 w-full rounded-full border border-white/70 bg-white/45 px-5 text-center font-mono text-lg tracking-[0.4em] text-ink outline-none backdrop-blur placeholder:tracking-normal placeholder:font-outfit placeholder:text-sm placeholder:text-ink/45 focus:border-ink/40 focus:bg-white/65";

  return (
    <form
      key={shake}
      onSubmit={submit}
      className={cn(
        "glass-card relative w-[min(380px,calc(100vw-48px))] rounded-[30px] border border-white/60 bg-white/25 p-6 text-ink sm:p-7",
        "shadow-[0_30px_80px_-24px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.8)] backdrop-blur-2xl backdrop-saturate-150",
        shake > 0 && "pin-shake"
      )}
    >
      {onCancel && (
        <button
          type="button"
          onClick={onCancel}
          aria-label="Cancelar"
          className="absolute right-4 top-4 grid h-8 w-8 place-items-center rounded-full bg-white/40 text-ink/70 hover:bg-white/70"
        >
          <X className="h-4 w-4" />
        </button>
      )}

      <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-ink text-acid shadow-[0_0_0_6px_rgba(255,255,255,0.35)]">
        {mode === "create" ? <KeyRound className="h-6 w-6" /> : <Lock className="h-6 w-6" />}
      </span>
      <p className="mt-4 text-center text-2xl font-light">{title}</p>
      <p className="mt-1 text-center text-sm text-ink/65">{subtitle}</p>

      <div className="mt-5 space-y-3">
        <div className="relative">
          <label htmlFor={`${uid}-pin`} className="sr-only">
            Senha
          </label>
          <input
            ref={inputRef}
            id={`${uid}-pin`}
            data-pin
            type={show ? "text" : "password"}
            autoComplete="off"
            maxLength={PIN_MAX}
            value={pin}
            onChange={(e) => {
              setPin(e.target.value);
              setError("");
            }}
            placeholder={`Senha (${PIN_MIN} a ${PIN_MAX} caracteres)`}
            className={input}
          />
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            aria-label={show ? "Ocultar senha" : "Mostrar senha"}
            className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full text-ink/55 hover:bg-white/50"
          >
            {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        {mode === "create" && (
          <>
            <label htmlFor={`${uid}-confirm`} className="sr-only">
              Confirmar senha
            </label>
            <input
              id={`${uid}-confirm`}
              data-pin-confirm
              type={show ? "text" : "password"}
              autoComplete="off"
              maxLength={PIN_MAX}
              value={confirm}
              onChange={(e) => {
                setConfirm(e.target.value);
                setError("");
              }}
              placeholder="Confirme a senha"
              className={input}
            />
          </>
        )}

        {/* indicador de tamanho: 8 pontinhos */}
        <div className="flex justify-center gap-1.5" aria-hidden>
          {Array.from({ length: PIN_MAX }, (_, i) => (
            <span
              key={i}
              className={cn(
                "h-2 w-2 rounded-full transition-colors",
                i < pin.length ? "bg-ink" : i < PIN_MIN ? "bg-ink/25 ring-1 ring-ink/30" : "bg-white/60"
              )}
            />
          ))}
        </div>

        <p role="alert" className={cn("min-h-5 text-center text-sm text-red-700", !error && "invisible")}>
          {error || "."}
        </p>

        <button type="submit" className="h-12 w-full rounded-full bg-ink text-sm font-medium text-acid transition-colors hover:bg-ink-700">
          {mode === "create" ? "Ativar modo Lock" : "Desbloquear"}
        </button>
      </div>
    </form>
  );
}

/** Vidro em tela cheia: tudo que está atrás fica embaçado */
export function GlassScreen(props: GlassProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && props.onCancel?.();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [props]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={props.title}
      className="fixed inset-0 z-50 grid place-items-center overflow-y-auto overscroll-contain bg-white/10 p-4 pb-[max(1rem,var(--safe-bottom))] pl-[max(1rem,var(--safe-left))] pr-[max(1rem,var(--safe-right))] pt-[max(1rem,var(--safe-top))] backdrop-blur-xl animate-in fade-in duration-200"
    >
      <GlassPinCard {...props} />
    </div>
  );
}

/** Vidro sobre o conteúdo de um menu bloqueado */
export function GlassLock({ menu, onUnlock }: { menu: string; onUnlock: (pin: string) => string | null }) {
  return (
    <div role="dialog" aria-label={`${menu} bloqueado`} className="absolute inset-0 z-30 rounded-[30px] bg-white/15 backdrop-blur-xl animate-in fade-in duration-200">
      <div className="sticky top-[calc(var(--safe-top)+7rem)] flex justify-center px-3 pt-10 sm:pt-16 md:top-6">
        <GlassPinCard mode="unlock" title={`${menu} bloqueado`} subtitle="Modo Lock ativo. Digite sua senha para acessar." onSubmit={onUnlock} />
      </div>
    </div>
  );
}
