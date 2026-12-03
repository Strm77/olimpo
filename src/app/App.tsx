import { useEffect, useState } from "react";
import { AuthCard, TEST_ACCOUNT, type UserAccount } from "@/features/auth/AuthCard";
import { Dashboard } from "@/app/Dashboard";
import { StarrySky } from "@/features/auth/StarrySky";
import { load, remove, save } from "@/lib/storage";

/** contas gravadas no navegador (a de teste sempre existe) */
function savedAccounts(): UserAccount[] {
  const list = load<UserAccount[]>("contas", []);
  return list.some((a) => a.login === TEST_ACCOUNT.login) ? list : [TEST_ACCOUNT, ...list];
}

export default function App() {
  // contas: a de teste + as criadas em "Criar perfil", gravadas no navegador
  const [accounts, setAccounts] = useState<UserAccount[]>(savedAccounts);
  // sessão: quem entrou continua logado ao atualizar a página, até clicar em Sair
  const [user, setUser] = useState<UserAccount | null>(() => {
    const login = load<string | null>("sessao", null);
    return login ? (savedAccounts().find((a) => a.login === login) ?? null) : null;
  });
  useEffect(() => {
    save("contas", accounts);
  }, [accounts]);
  useEffect(() => {
    if (user) save("sessao", user.login);
    else remove("sessao");
  }, [user]);

  return (
    <>
      {/* o céu estrelado fica só na tela de login; o painel usa o tema claro */}
      {!user && <StarrySky />}
      {user ? (
        <Dashboard
          user={user}
          onLogout={() => setUser(null)}
          onUpdateUser={(next) => {
            if (next.login !== user.login && accounts.some((a) => a.login === next.login)) return "Esse usuário já está em uso.";
            setAccounts((list) => list.map((a) => (a.login === user.login ? next : a)));
            setUser(next);
            return null;
          }}
        />
      ) : (
        <div className="relative z-10 flex min-h-full flex-col">
          <main className="flex flex-1 items-center justify-center px-4 py-16">
            <AuthCard accounts={accounts} onRegister={(a) => setAccounts((list) => [...list, a])} onLogin={setUser} />
          </main>
          <p className="pointer-events-none absolute bottom-4 left-0 right-0 text-center font-mono text-[11px] text-white/45">
            © {new Date().getFullYear()} Nox Aurea
          </p>
        </div>
      )}
    </>
  );
}
