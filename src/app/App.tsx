import { useCallback, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { AuthCard, TEST_ACCOUNT, type CloudAuth, type UserAccount } from "@/features/auth/AuthCard";
import { Dashboard } from "@/app/Dashboard";
import { InstallHint } from "@/components/InstallHint";
import { StarrySky } from "@/features/auth/StarrySky";
import { load, localLoad, localRemove, localSave, save, startCloud, stopCloud } from "@/lib/storage";
import { authError, supabase, type User } from "@/lib/supabase";

/**
 * Login:
 * - Conta de teste (Teste / 1234): existe só neste navegador.
 * - Conta com e-mail: fica no Supabase, então entra em qualquer computador ou celular,
 *   com os mesmos dados. A sessão é lembrada até clicar em "Sair".
 */

/** contas deste navegador (a de teste sempre existe) */
function savedAccounts(): UserAccount[] {
  const list = localLoad<UserAccount[]>("contas", []);
  return list.some((a) => a.login === TEST_ACCOUNT.login) ? list : [TEST_ACCOUNT, ...list];
}

/** perfil da conta do servidor: preferências gravadas em "perfil" + e-mail do login */
function cloudAccount(u: User): UserAccount {
  const saved = load<Partial<UserAccount>>("perfil", {});
  const metaName = (u.user_metadata?.name as string | undefined) ?? "";
  const email = (u.email ?? "").toLowerCase();
  return { ...saved, name: saved.name || metaName || email.split("@")[0], login: email, password: "", cloud: true };
}

/** grava o perfil (sem login/senha, que são do Supabase) */
function saveCloudProfile(a: UserAccount) {
  const { login: _l, password: _p, cloud: _c, ...profile } = a;
  void _l, _p, _c;
  save("perfil", profile);
}

export default function App() {
  const [accounts] = useState<UserAccount[]>(savedAccounts);
  const [user, setUser] = useState<UserAccount | null>(() => {
    const login = localLoad<string | null>("sessao", null);
    return login ? (savedAccounts().find((a) => a.login === login) ?? null) : null;
  });
  /* enquanto confere se há sessão no servidor */
  const [booting, setBooting] = useState(() => user === null);
  const [recovery, setRecovery] = useState(false);
  const [notice, setNotice] = useState("");

  /* sessão da conta de teste fica no navegador */
  useEffect(() => {
    if (user && !user.cloud) localSave("sessao", user.login);
    else localRemove("sessao");
  }, [user]);

  /** entra com a conta do servidor: baixa os dados e abre o painel */
  const enterCloud = useCallback(async (u: User) => {
    try {
      await startCloud();
      setUser(cloudAccount(u));
      setNotice("");
    } catch (e) {
      setNotice(authError(e));
      await stopCloud();
    }
  }, []);

  /* ao abrir: retoma a sessão do servidor, se houver */
  useEffect(() => {
    if (!booting) return;
    let alive = true;
    (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        if (alive && data.session && !window.location.hash.includes("type=recovery")) await enterCloud(data.session.user);
      } catch {
        /* sem internet: mostra o login */
      } finally {
        if (alive) setBooting(false);
      }
    })();
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setRecovery(true);
    });
    return () => {
      alive = false;
      sub.subscription.unsubscribe();
    };
  }, [booting, enterCloud]);

  const cloud: CloudAuth = {
    async signIn(email, password) {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password }).catch((e) => ({ data: null, error: e }));
      if (error || !data?.user) return authError(error);
      await enterCloud(data.user);
      return null;
    },
    async signUp(name, email, password) {
      const { data, error } = await supabase.auth
        .signUp({ email, password, options: { data: { name }, emailRedirectTo: window.location.origin + window.location.pathname } })
        .catch((e) => ({ data: null, error: e }));
      if (error) return { error: authError(error) };
      // e-mail já cadastrado: o Supabase devolve um usuário sem identidades
      if (data?.user && data.user.identities?.length === 0) return { error: "Já existe um perfil com este e-mail." };
      if (data?.session && data.user) {
        await enterCloud(data.user);
        return {};
      }
      return { confirm: true };
    },
    async reset(email) {
      const { error } = await supabase.auth
        .resetPasswordForEmail(email, { redirectTo: window.location.origin + window.location.pathname })
        .catch((e) => ({ error: e }));
      return error ? authError(error) : null;
    },
    async setNewPassword(password) {
      const { data, error } = await supabase.auth.updateUser({ password }).catch((e) => ({ data: null, error: e }));
      if (error || !data?.user) return authError(error);
      setRecovery(false);
      window.history.replaceState(null, "", window.location.pathname);
      await enterCloud(data.user);
      return null;
    },
  };

  const logout = async () => {
    if (user?.cloud) {
      await stopCloud();
      await supabase.auth.signOut().catch(() => undefined);
    }
    setUser(null);
  };

  if (booting)
    return (
      <div className="grid min-h-full place-items-center bg-[#050505] text-white/60" aria-label="Carregando">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );

  return (
    <>
      {/* o céu estrelado fica só na tela de login; o painel usa o tema claro */}
      {!user && <StarrySky />}
      {user ? (
        <Dashboard
          user={user}
          onLogout={() => void logout()}
          onUpdateUser={(next) => {
            if (user.cloud) {
              if (next.login !== user.login) return "O usuário é o seu e-mail de acesso e não muda por aqui.";
              saveCloudProfile(next);
              setUser({ ...next, password: "", cloud: true });
              return null;
            }
            if (next.login !== user.login && accounts.some((a) => a.login === next.login)) return "Esse usuário já está em uso.";
            const list = accounts.map((a) => (a.login === user.login ? next : a));
            localSave("contas", list);
            setUser(next);
            return null;
          }}
        />
      ) : (
        <div className="relative z-10 flex min-h-full flex-col pl-[var(--safe-left)] pr-[var(--safe-right)]">
          <main className="flex flex-1 items-center justify-center px-4 pb-6 pt-[max(4rem,calc(var(--safe-top)+2rem))]">
            <AuthCard key={recovery ? "rec" : "login"} accounts={accounts} onLogin={setUser} cloud={cloud} recovery={recovery} notice={notice} />
          </main>
          <div className="space-y-4 px-4 pb-[max(1rem,var(--safe-bottom))]">
            <InstallHint />
            <p className="pointer-events-none text-center font-mono text-[11px] text-white/45">© {new Date().getFullYear()} Nox Aurea</p>
          </div>
        </div>
      )}
    </>
  );
}
