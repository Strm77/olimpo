import { useState } from "react";
import { AuthCard, TEST_ACCOUNT, type UserAccount } from "@/features/auth/AuthCard";
import { Dashboard } from "@/app/Dashboard";
import { StarrySky } from "@/features/auth/StarrySky";

export default function App() {
  // contas em memória: a de teste + as criadas em "Criar perfil"
  const [accounts, setAccounts] = useState<UserAccount[]>([TEST_ACCOUNT]);
  const [user, setUser] = useState<UserAccount | null>(null);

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
