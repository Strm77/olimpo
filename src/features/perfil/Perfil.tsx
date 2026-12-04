/**
 * Meu perfil — abre ao clicar no avatar da lateral (substitui o antigo menu Nebulosa).
 * Foto, nome, usuário, senha de acesso, senha do modo Lock e preferências.
 */
import { authError, supabase } from "@/lib/supabase";
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { Camera, Check, Eye, EyeOff, KeyRound, Lock, LogOut, Palette, Settings2, Trash2, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { UserAccount } from "@/features/auth/AuthCard";

/* ---------- avatar (foto ou inicial na cor escolhida) ---------- */
export const AVATAR_COLORS: { id: string; bg: string; fg: string; label: string }[] = [
  { id: "lima", bg: "#d6f35b", fg: "#0d0d0d", label: "Verde-limão" },
  { id: "azul", bg: "#3b6cf6", fg: "#ffffff", label: "Azul" },
  { id: "roxo", bg: "#7c4ddb", fg: "#ffffff", label: "Roxo" },
  { id: "laranja", bg: "#f97316", fg: "#ffffff", label: "Laranja" },
  { id: "rosa", bg: "#ec4899", fg: "#ffffff", label: "Rosa" },
  { id: "grafite", bg: "#2b2b2b", fg: "#d6f35b", label: "Grafite" },
];

export function Avatar({ user, className }: { user: UserAccount; className?: string }) {
  const color = AVATAR_COLORS.find((c) => c.id === user.color) ?? AVATAR_COLORS[0];
  if (user.photo) return <img src={user.photo} alt="" className={cn("rounded-full object-cover", className)} />;
  return (
    <span className={cn("grid place-items-center rounded-full font-medium", className)} style={{ background: color.bg, color: color.fg }}>
      {user.name.trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}

/** reduz a foto para 256×256 (corte central) para não pesar */
function resizePhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Não foi possível ler o arquivo."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Esse arquivo não é uma imagem válida."));
      img.onload = () => {
        const size = 256;
        const s = Math.min(img.width, img.height);
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = size;
        canvas.getContext("2d")!.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
        resolve(canvas.toDataURL("image/jpeg", 0.88));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

/* ---------- peças visuais ---------- */
const card = "rounded-[26px] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] sm:p-6";
const input =
  "h-11 w-full rounded-full border border-transparent bg-[#f2f2ee] px-4 text-sm text-ink placeholder:text-neutral-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acid disabled:opacity-60";
const labelCls = "mb-1.5 block px-1 text-xs text-neutral-500";

function Head({ icon, title, subtitle, dark }: { icon: ReactNode; title: string; subtitle: string; dark?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-full [&_svg]:h-4 [&_svg]:w-4", dark ? "bg-acid text-ink" : "bg-[#f2f2ee] text-ink")}>{icon}</span>
      <div className="min-w-0">
        <p className="text-xl font-light">{title}</p>
        <p className={cn("text-sm", dark ? "text-white/55" : "text-neutral-500")}>{subtitle}</p>
      </div>
    </div>
  );
}

function Feedback({ msg }: { msg: { ok: boolean; text: string } | null }) {
  if (!msg) return null;
  return (
    <p role="status" className={cn("flex items-center gap-1.5 text-sm", msg.ok ? "text-[#4d7c0f]" : "text-red-600")}>
      {msg.ok && <Check className="h-4 w-4" />} {msg.text}
    </p>
  );
}

function PasswordInput({ id, value, onChange, placeholder, dark, maxLength }: { id: string; value: string; onChange: (v: string) => void; placeholder?: string; dark?: boolean; maxLength?: number }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input
        id={id}
        type={show ? "text" : "password"}
        value={value}
        maxLength={maxLength}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete="new-password"
        className={cn(input, "pr-11", dark && "bg-white/10 text-white placeholder:text-white/35")}
      />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        aria-label={show ? "Esconder senha" : "Mostrar senha"}
        className={cn("absolute right-1.5 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full", dark ? "text-white/60 hover:bg-white/10" : "text-neutral-500 hover:bg-black/5")}
      >
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

type Msg = { ok: boolean; text: string } | null;
const flash = (set: (m: Msg) => void, m: Msg) => {
  set(m);
  if (m?.ok) setTimeout(() => set(null), 2500);
};

/* ======================= tela ======================= */
export function Perfil({
  user,
  onSave,
  menus,
  pin,
  setPin,
  locked,
  onLockNow,
  onUnlockMode,
  onLogout,
  since,
}: {
  user: UserAccount;
  /** devolve uma mensagem de erro, ou null se salvou */
  onSave: (next: UserAccount) => string | null;
  menus: { id: string; label: string }[];
  pin: string | null;
  setPin: (p: string | null) => void;
  locked: boolean;
  onLockNow: () => void;
  onUnlockMode: () => void;
  onLogout: () => void;
  since: Date;
}) {
  return (
    <div className="grid items-start gap-5 xl:grid-cols-2" data-testid="perfil">
      <div className="space-y-5">
        <Identidade user={user} onSave={onSave} />
        <SenhaAcesso user={user} onSave={onSave} />
      </div>
      <div className="space-y-5">
        <SenhaLock pin={pin} setPin={setPin} locked={locked} onLockNow={onLockNow} onUnlockMode={onUnlockMode} user={user} onSave={onSave} />
        <Preferencias user={user} onSave={onSave} menus={menus} />
        <Sessao user={user} since={since} onLogout={onLogout} />
      </div>
    </div>
  );
}

/* ---------- foto, nome, usuário ---------- */
function Identidade({ user, onSave }: { user: UserAccount; onSave: (u: UserAccount) => string | null }) {
  const [form, setForm] = useState({ name: user.name, login: user.login, email: user.email ?? "", role: user.role ?? "" });
  const [msg, setMsg] = useState<Msg>(null);
  const [photoMsg, setPhotoMsg] = useState<Msg>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const dirty = form.name !== user.name || form.login !== user.login || form.email !== (user.email ?? "") || form.role !== (user.role ?? "");
  const preview: UserAccount = { ...user, name: form.name || user.name };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const name = form.name.trim();
    const login = form.login.trim().toLowerCase();
    if (name.length < 2) return flash(setMsg, { ok: false, text: "O nome precisa ter pelo menos 2 letras." });
    if (!/^[a-z0-9._@-]{3,}$/.test(login)) return flash(setMsg, { ok: false, text: "Usuário: pelo menos 3 caracteres, sem espaços nem acentos." });
    if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) return flash(setMsg, { ok: false, text: "Digite um e-mail válido." });
    const err = onSave({ ...user, name, login, email: form.email.trim() || undefined, role: form.role.trim() || undefined });
    if (err) return flash(setMsg, { ok: false, text: err });
    setForm({ name, login, email: form.email.trim(), role: form.role.trim() });
    flash(setMsg, { ok: true, text: login !== user.login ? "Salvo. Use o novo usuário no próximo login." : "Alterações salvas." });
  };

  const pickPhoto = async (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) return flash(setPhotoMsg, { ok: false, text: "Escolha um arquivo de imagem (JPG, PNG…)." });
    try {
      const photo = await resizePhoto(file);
      onSave({ ...user, photo });
      flash(setPhotoMsg, { ok: true, text: "Foto atualizada." });
    } catch (e) {
      flash(setPhotoMsg, { ok: false, text: (e as Error).message });
    }
  };

  return (
    <section className={card}>
      <Head icon={<UserRound />} title="Meu perfil" subtitle="Foto, nome e como você entra no app" />

      <div className="mt-5 flex flex-wrap items-center gap-5">
        <button type="button" onClick={() => fileRef.current?.click()} className="group relative shrink-0 rounded-full" aria-label="Trocar foto de perfil">
          <Avatar user={preview} className="h-24 w-24 text-3xl" />
          <span className="absolute inset-0 grid place-items-center rounded-full bg-black/45 text-white opacity-0 transition-opacity group-hover:opacity-100">
            <Camera className="h-6 w-6" />
          </span>
        </button>
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="dark" size="sm" className="h-9 px-4" onClick={() => fileRef.current?.click()}>
              <Camera /> {user.photo ? "Trocar foto" : "Enviar foto"}
            </Button>
            {user.photo && (
              <Button type="button" variant="light" size="sm" className="h-9 px-4" onClick={() => onSave({ ...user, photo: undefined })}>
                <Trash2 /> Remover foto
              </Button>
            )}
          </div>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" data-testid="foto-input" onChange={(e) => (pickPhoto(e.target.files?.[0]), (e.target.value = ""))} />
          {!user.photo && (
            <div className="flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label="Cor do avatar">
              <Palette className="mr-1 h-4 w-4 text-neutral-400" />
              {AVATAR_COLORS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  role="radio"
                  aria-checked={(user.color ?? "lima") === c.id}
                  aria-label={c.label}
                  title={c.label}
                  onClick={() => onSave({ ...user, color: c.id })}
                  className={cn("h-7 w-7 rounded-full ring-offset-2 transition", (user.color ?? "lima") === c.id && "ring-2 ring-ink")}
                  style={{ background: c.bg }}
                />
              ))}
            </div>
          )}
          <Feedback msg={photoMsg} />
          <p className="text-xs text-neutral-500">A foto é cortada no centro e reduzida automaticamente.</p>
        </div>
      </div>

      <form onSubmit={submit} className="mt-6 grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="perfil-nome" className={labelCls}>
            Nome
          </label>
          <input id="perfil-nome" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={input} />
        </div>
        <div>
          <label htmlFor="perfil-login" className={labelCls}>
            Usuário (para entrar)
          </label>
          <input id="perfil-login" value={form.login} onChange={(e) => setForm({ ...form, login: e.target.value.toLowerCase().replace(/\s/g, "") })} className={cn(input, user.cloud && "opacity-60")} autoComplete="off" readOnly={user.cloud} title={user.cloud ? "Seu usuário é o e-mail de acesso" : undefined} />
        </div>
        <div>
          <label htmlFor="perfil-email" className={labelCls}>
            E-mail (opcional)
          </label>
          <input id="perfil-email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="voce@exemplo.com" className={input} />
        </div>
        <div>
          <label htmlFor="perfil-cargo" className={labelCls}>
            Cargo / empresa (opcional)
          </label>
          <input id="perfil-cargo" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} placeholder="Ex.: Executivo de contas" className={input} />
        </div>
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <Button type="submit" variant="dark" className="h-11 px-6" disabled={!dirty}>
            Salvar perfil
          </Button>
          {dirty && (
            <button type="button" onClick={() => setForm({ name: user.name, login: user.login, email: user.email ?? "", role: user.role ?? "" })} className="text-sm text-neutral-500 hover:text-ink">
              Desfazer
            </button>
          )}
          <Feedback msg={msg} />
        </div>
      </form>
    </section>
  );
}

/* ---------- senha de acesso (login) ---------- */
async function changeCloudPassword(email: string, current: string, next: string): Promise<string | null> {
  const check = await supabase.auth.signInWithPassword({ email, password: current }).catch((e) => ({ error: e }));
  if (check.error) return /invalid login/i.test(String(check.error.message)) ? "A senha atual está errada." : authError(check.error);
  const { error } = await supabase.auth.updateUser({ password: next }).catch((e) => ({ error: e }));
  return error ? authError(error) : null;
}
function SenhaAcesso({ user, onSave }: { user: UserAccount; onSave: (u: UserAccount) => string | null }) {
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  const [conf, setConf] = useState("");
  const [msg, setMsg] = useState<Msg>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user.cloud && cur !== user.password) return flash(setMsg, { ok: false, text: "A senha atual está errada." });
    if (next.length < 6) return flash(setMsg, { ok: false, text: "A nova senha precisa ter pelo menos 6 caracteres." });
    if (next !== conf) return flash(setMsg, { ok: false, text: "A confirmação não bate com a nova senha." });
    if (next === cur) return flash(setMsg, { ok: false, text: "A nova senha é igual à atual." });
    // conta no servidor: confere a senha atual e troca no Supabase
    const err = user.cloud ? await changeCloudPassword(user.login, cur, next) : onSave({ ...user, password: next });
    if (err) return flash(setMsg, { ok: false, text: err });
    setCur("");
    setNext("");
    setConf("");
    flash(setMsg, { ok: true, text: "Senha de acesso alterada." });
  };

  return (
    <section className={card}>
      <Head icon={<KeyRound />} title="Senha de acesso" subtitle="A senha que você usa na tela de login" />
      <form onSubmit={submit} className="mt-5 grid gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor="senha-atual" className={labelCls}>
            Senha atual
          </label>
          <PasswordInput id="senha-atual" value={cur} onChange={setCur} />
        </div>
        <div>
          <label htmlFor="senha-nova" className={labelCls}>
            Nova senha
          </label>
          <PasswordInput id="senha-nova" value={next} onChange={setNext} placeholder="mín. 6 caracteres" />
        </div>
        <div>
          <label htmlFor="senha-conf" className={labelCls}>
            Confirmar
          </label>
          <PasswordInput id="senha-conf" value={conf} onChange={setConf} />
        </div>
        <div className="flex flex-wrap items-center gap-3 sm:col-span-3">
          <Button type="submit" variant="dark" className="h-11 px-6" disabled={!cur || !next || !conf}>
            Alterar senha
          </Button>
          <Feedback msg={msg} />
        </div>
      </form>
    </section>
  );
}

/* ---------- senha do modo Lock ---------- */
function SenhaLock({
  pin,
  setPin,
  locked,
  onLockNow,
  onUnlockMode,
  user,
  onSave,
}: {
  pin: string | null;
  setPin: (p: string | null) => void;
  locked: boolean;
  onLockNow: () => void;
  onUnlockMode: () => void;
  user: UserAccount;
  onSave: (u: UserAccount) => string | null;
}) {
  const [show, setShow] = useState(false);
  const [next, setNext] = useState("");
  const [conf, setConf] = useState("");
  const [msg, setMsg] = useState<Msg>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (next.length < 2 || next.length > 8) return flash(setMsg, { ok: false, text: "A senha do Lock tem de 2 a 8 caracteres." });
    if (next !== conf) return flash(setMsg, { ok: false, text: "A confirmação não bate." });
    setPin(next);
    setNext("");
    setConf("");
    flash(setMsg, { ok: true, text: pin ? "Senha do Lock alterada." : "Senha do Lock criada." });
  };

  return (
    <section className="rounded-[26px] bg-ink p-5 text-white sm:p-6" data-testid="perfil-lock">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Head dark icon={<Lock />} title="Senha do modo Lock" subtitle="A senha que os menus pedem no modo Lock" />
        <span className={cn("rounded-full px-3 py-1 text-xs", locked ? "bg-acid text-ink" : "bg-white/10 text-white/70")}>{locked ? "Lock ligado" : "Modo Chill"}</span>
      </div>

      {pin ? (
        <div className="mt-5 flex flex-wrap items-center gap-3 rounded-[20px] bg-white/[0.06] p-3">
          <span className="text-sm text-white/60">Senha atual</span>
          <span className="min-w-[96px] font-mono text-lg tracking-[0.3em]" data-testid="lock-pin">
            {show ? pin : "•".repeat(pin.length)}
          </span>
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            aria-label={show ? "Esconder senha do Lock" : "Ver senha do Lock"}
            className="ml-auto flex h-9 items-center gap-1.5 rounded-full bg-white/10 px-3 text-sm hover:bg-white/20"
          >
            {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />} {show ? "Esconder" : "Ver senha"}
          </button>
        </div>
      ) : (
        <p className="mt-5 rounded-[20px] bg-white/[0.06] p-3 text-sm text-white/70">Você ainda não criou uma senha do Lock. Crie abaixo.</p>
      )}

      <form onSubmit={submit} className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <div>
          <label htmlFor="lock-nova" className="mb-1.5 block px-1 text-xs text-white/55">
            {pin ? "Nova senha do Lock" : "Senha do Lock"}
          </label>
          <PasswordInput dark id="lock-nova" value={next} onChange={setNext} placeholder="2 a 8 caracteres" maxLength={8} />
        </div>
        <div>
          <label htmlFor="lock-conf" className="mb-1.5 block px-1 text-xs text-white/55">
            Confirmar
          </label>
          <PasswordInput dark id="lock-conf" value={conf} onChange={setConf} maxLength={8} />
        </div>
        <Button type="submit" variant="lime" className="h-11 px-5" disabled={!next || !conf}>
          {pin ? "Alterar" : "Criar"}
        </Button>
      </form>
      <div className="mt-2 min-h-5">
        <Feedback msg={msg && { ...msg }} />
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="text-xs text-white/55">
          Bloquear sozinho quando eu ficar parado
          <select
            aria-label="Bloqueio automático"
            value={user.autoLock ?? 0}
            disabled={!pin}
            onChange={(e) => onSave({ ...user, autoLock: Number(e.target.value) })}
            className="mt-1.5 h-11 w-full rounded-full bg-white/10 px-4 text-sm text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acid disabled:opacity-50 [&>option]:text-ink"
          >
            <option value={0}>Nunca</option>
            <option value={1}>Depois de 1 minuto</option>
            <option value={5}>Depois de 5 minutos</option>
            <option value={15}>Depois de 15 minutos</option>
            <option value={30}>Depois de 30 minutos</option>
          </select>
        </label>
        <div className="flex flex-wrap items-end gap-2">
          {pin && !locked && (
            <Button type="button" variant="lime" className="h-11 px-5" onClick={onLockNow}>
              <Lock /> Ligar Lock agora
            </Button>
          )}
          {pin && locked && (
            <Button type="button" variant="outline" className="h-11 border-white/20 bg-transparent px-5 text-white hover:bg-white/10" onClick={onUnlockMode}>
              Voltar ao Chill
            </Button>
          )}
          {pin &&
            (confirmRemove ? (
              <span className="flex items-center gap-2 text-sm">
                Remover a senha?
                <button
                  type="button"
                  className="rounded-full bg-red-600 px-3 py-1.5 text-white"
                  onClick={() => {
                    setPin(null);
                    setConfirmRemove(false);
                    setShow(false);
                    flash(setMsg, { ok: true, text: "Senha do Lock removida. O app voltou ao modo Chill." });
                  }}
                >
                  Sim
                </button>
                <button type="button" className="text-white/60 hover:text-white" onClick={() => setConfirmRemove(false)}>
                  Não
                </button>
              </span>
            ) : (
              <button type="button" onClick={() => setConfirmRemove(true)} className="h-11 px-2 text-sm text-white/55 hover:text-red-300">
                Remover senha
              </button>
            ))}
        </div>
      </div>
      {!pin && <p className="mt-2 text-xs text-white/45">O bloqueio automático fica disponível depois que você cria a senha.</p>}
    </section>
  );
}

/* ---------- preferências ---------- */
function Preferencias({ user, onSave, menus }: { user: UserAccount; onSave: (u: UserAccount) => string | null; menus: { id: string; label: string }[] }) {
  return (
    <section className={card}>
      <Head icon={<Settings2 />} title="Preferências" subtitle="Como o app abre para você" />
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <label className="text-xs text-neutral-500">
          Menu que abre ao entrar
          <select aria-label="Menu inicial" value={user.startMenu ?? "home"} onChange={(e) => onSave({ ...user, startMenu: e.target.value })} className={cn(input, "mt-1.5")}>
            {menus.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs text-neutral-500">
          Como o app te chama
          <select aria-label="Saudação" value={user.greet ?? "nome"} onChange={(e) => onSave({ ...user, greet: e.target.value as UserAccount["greet"] })} className={cn(input, "mt-1.5")}>
            <option value="nome">Pelo nome completo</option>
            <option value="primeiro">Só pelo primeiro nome</option>
          </select>
        </label>
      </div>
    </section>
  );
}

/* ---------- sessão ---------- */
function Sessao({ user, since, onLogout }: { user: UserAccount; since: Date; onLogout: () => void }) {
  return (
    <section className={cn(card, "flex flex-wrap items-center gap-4")}>
      <Avatar user={user} className="h-12 w-12 text-lg" />
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{user.name}</p>
        <p className="truncate text-sm text-neutral-500">
          @{user.login} · conectado desde {since.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
        </p>
        <p className="mt-1 text-xs text-neutral-400">Os dados ficam só nesta aba do navegador e somem ao recarregar a página.</p>
      </div>
      <Button variant="dark" className="h-11 px-5" onClick={onLogout}>
        <LogOut /> Sair da conta
      </Button>
    </section>
  );
}
