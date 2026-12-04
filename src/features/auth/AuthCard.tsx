import { useState, type FormEvent, type ReactNode } from "react";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

type View = "login" | "register" | "reset" | "newpass";
export type UserAccount = {
  name: string;
  login: string;
  password: string;
  /* preenchidos em "Meu perfil" */
  photo?: string;
  color?: string;
  email?: string;
  role?: string;
  startMenu?: string;
  greet?: "nome" | "primeiro";
  autoLock?: number; // minutos parado até ligar o Lock (0 = nunca)
  /** conta no servidor (Supabase): login = e-mail, a senha não fica no app */
  cloud?: boolean;
};

/** ações de conta no servidor (implementadas no App com o Supabase) */
export interface CloudAuth {
  signIn: (email: string, password: string) => Promise<string | null>;
  signUp: (name: string, email: string, password: string) => Promise<{ error?: string; confirm?: boolean }>;
  reset: (email: string) => Promise<string | null>;
  setNewPassword: (password: string) => Promise<string | null>;
}

/** Conta de teste disponível desde o início (login: Teste · senha: 1234) */
export const TEST_ACCOUNT: UserAccount = { name: "Teste", login: "teste", password: "1234" };
type Status = { type: "error" | "success" | "info"; message: string } | null;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/* ---------- Campo sublinhado (estilo do layout) ---------- */
interface FieldProps {
  id: string;
  label: string;
  type?: string;
  autoComplete?: string;
  value: string;
  onChange: (v: string) => void;
  trailing?: ReactNode;
}

function Field({ id, label, type = "text", autoComplete, value, onChange, trailing }: FieldProps) {
  return (
    <div className="relative">
      <Label htmlFor={id} className="sr-only">
        {label}
      </Label>
      <Input
        id={id}
        type={type}
        placeholder={label}
        autoComplete={autoComplete}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-10 rounded-none border-0 border-b border-white/70 bg-transparent px-0.5 pr-9 font-mono text-[15px] text-white shadow-none placeholder:text-white/85 focus-visible:border-acid focus-visible:ring-0"
      />
      {trailing && <span className="absolute right-0 top-1/2 -translate-y-1/2">{trailing}</span>}
    </div>
  );
}

function PasswordToggle({ visible, onToggle }: { visible: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      className="grid h-8 w-8 place-items-center rounded-full text-white/70 transition-colors hover:text-acid focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acid/60"
      onClick={onToggle}
      aria-label={visible ? "Ocultar senha" : "Mostrar senha"}
    >
      {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
    </button>
  );
}

function StatusMessage({ status }: { status: Status }) {
  if (!status) return null;
  const styles = {
    error: "border-red-300/50 bg-red-500/15 text-red-100",
    success: "border-acid/50 bg-acid/15 text-white",
    info: "border-white/30 bg-white/10 text-white/90",
  }[status.type];
  return (
    <p role="status" className={`animate-in fade-in slide-in-from-top-1 rounded-xl border px-3 py-2 text-center text-sm ${styles}`}>
      {status.message}
    </p>
  );
}

/* ---------- Cartão de autenticação (vidro fosco) ---------- */
interface AuthCardProps {
  /** contas que existem só neste navegador (a de teste) */
  accounts: UserAccount[];
  onLogin: (account: UserAccount) => void;
  cloud: CloudAuth;
  /** a pessoa chegou pelo link "redefinir senha" do e-mail */
  recovery?: boolean;
  /** aviso vindo de fora (ex.: sessão que não carregou) */
  notice?: string;
}

export function AuthCard({ accounts, onLogin, cloud, recovery, notice }: AuthCardProps) {
  const [view, setView] = useState<View>(recovery ? "newpass" : "login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<Status>(notice ? { type: "error", message: notice } : null);

  const goTo = (next: View) => {
    setView(next);
    setStatus(null);
    setPassword("");
    setConfirm("");
    setShowPassword(false);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setStatus(null);
    const mail = email.trim().toLowerCase();

    if (view === "login") {
      if (!mail || !password) return setStatus({ type: "error", message: "Preencha usuário/e-mail e senha." });
      // 1) conta deste navegador (teste)
      const local = accounts.find((a) => a.login === mail && a.password === password);
      if (local) return onLogin(local);
      // 2) conta no servidor: entra pelo e-mail em qualquer computador
      if (!EMAIL_RE.test(mail)) return setStatus({ type: "error", message: "Usuário ou senha incorretos." });
      setLoading(true);
      const err = await cloud.signIn(mail, password);
      setLoading(false);
      if (err) setStatus({ type: "error", message: err });
      return;
    }

    if (view === "newpass") {
      if (password.length < 6) return setStatus({ type: "error", message: "A senha precisa ter pelo menos 6 caracteres." });
      if (password !== confirm) return setStatus({ type: "error", message: "As senhas não coincidem." });
      setLoading(true);
      const err = await cloud.setNewPassword(password);
      setLoading(false);
      if (err) setStatus({ type: "error", message: err });
      return;
    }

    if (view === "register" && name.trim().length < 2) return setStatus({ type: "error", message: "Informe seu nome." });
    if (!EMAIL_RE.test(mail)) return setStatus({ type: "error", message: "Digite um e-mail válido." });
    if (view === "register" && password.length < 6)
      return setStatus({ type: "error", message: "A senha precisa ter pelo menos 6 caracteres." });
    if (view === "register" && password !== confirm)
      return setStatus({ type: "error", message: "As senhas não coincidem." });

    setLoading(true);
    if (view === "register") {
      const r = await cloud.signUp(name.trim(), mail, password);
      setLoading(false);
      if (r.error) return setStatus({ type: "error", message: r.error });
      if (r.confirm)
        setStatus({ type: "success", message: `Perfil criado, ${name.trim().split(" ")[0]}! Confirme pelo link que enviamos para ${mail} e depois entre.` });
      return; // sem confirmação por e-mail: o App já entra sozinho
    }
    const err = await cloud.reset(mail);
    setLoading(false);
    if (err) return setStatus({ type: "error", message: err });
    setStatus({ type: "success", message: `Se ${mail} estiver cadastrado, você receberá um link para redefinir a senha.` });
  };

  const titles: Record<View, string> = { login: "entrar", register: "criar perfil", reset: "resetar senha", newpass: "nova senha" };
  const actions: Record<View, string> = { login: "entrar", register: "criar perfil", reset: "enviar link", newpass: "salvar nova senha" };
  const passwordType = showPassword ? "text" : "password";

  return (
    <div className="w-full max-w-[380px] animate-fade-up">
      <div className="rounded-[30px] border border-white/35 bg-white/[0.08] px-7 pb-7 pt-9 shadow-[0_20px_60px_-20px_rgba(0,0,0,0.6)] backdrop-blur-xl sm:px-8">
        <h1 key={view} className="animate-in fade-in slide-in-from-bottom-1 text-center font-outfit text-3xl font-semibold text-white">
          {titles[view]}
        </h1>

        <form key={`f-${view}`} onSubmit={handleSubmit} noValidate className="mt-8 space-y-5 animate-in fade-in duration-300">
          {view === "register" && <Field id="name" label="Nome" autoComplete="name" value={name} onChange={setName} />}

          {view !== "newpass" && (
          <Field
            id="email"
            label={view === "login" ? "E-mail ou usuário" : "E-mail"}
            type={view === "login" ? "text" : "email"}
            autoComplete={view === "login" ? "username" : "email"}
            value={email}
            onChange={setEmail}
          />
          )}

          {view !== "reset" && (
            <Field
              id="password"
              label={view === "newpass" ? "Nova senha" : "Senha"}
              type={passwordType}
              autoComplete={view === "login" ? "current-password" : "new-password"}
              value={password}
              onChange={setPassword}
              trailing={<PasswordToggle visible={showPassword} onToggle={() => setShowPassword((v) => !v)} />}
            />
          )}

          {(view === "register" || view === "newpass") && (
            <Field id="confirm" label="Confirmar senha" type={passwordType} autoComplete="new-password" value={confirm} onChange={setConfirm} />
          )}

          {view === "login" && (
            <div className="flex items-center justify-between font-mono text-[11px] text-white/70">
              <span>
                teste: <span className="text-acid">Teste</span> / <span className="text-acid">1234</span>
              </span>
              <button type="button" className="hover:text-acid hover:underline" onClick={() => goTo("reset")}>
                esqueceu a senha?
              </button>
            </div>
          )}

          <StatusMessage status={status} />

          <Button
            type="submit"
            disabled={loading}
            className="h-11 w-full rounded-full bg-acid font-outfit text-base font-semibold text-ink shadow-[0_8px_30px_-8px_rgba(214,243,91,0.7)] hover:bg-acid-600"
          >
            {loading && <Loader2 className="animate-spin" />}
            {actions[view]}
          </Button>
        </form>

        {view === "login" ? (
          <>
            <div className="mt-4 flex justify-center gap-3 font-mono text-xs text-white/80">
              <button type="button" className="hover:text-acid hover:underline" onClick={() => goTo("register")}>
                criar perfil
              </button>
              <span className="text-white/40">·</span>
              <button type="button" className="hover:text-acid hover:underline" onClick={() => goTo("reset")}>
                resetar senha
              </button>
            </div>
          </>
        ) : (
          <button
            type="button"
            className={cn("mx-auto mt-5 block font-mono text-xs text-white/80 hover:text-acid hover:underline")}
            onClick={() => goTo("login")}
          >
            ← voltar para o login
          </button>
        )}
      </div>
    </div>
  );
}
