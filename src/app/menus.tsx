/** Menus do app: ordem da lateral, ícones e o "Meu perfil" (aberto pelo avatar). */
import type { ReactNode } from "react";
import { BookLock, House, NotebookPen, PiggyBank, UserRound } from "lucide-react";
import { SharkIcon } from "@/features/shark/Shark";
import { StefaniniIcon } from "@/features/stefanini/StefaniniIcon";

export type MenuId = "home" | "cofrinho" | "shark" | "stefanini" | "diario" | "bordo" | "orbital" | "perfil";

/* "Meu perfil" não é um menu da lista: abre pelo avatar da lateral */
export const PROFILE_MENU = { id: "perfil" as MenuId, label: "Meu perfil", description: "Conta, senhas e preferências", icon: <UserRound /> };

export const MENUS: { id: MenuId; label: string; description: string; icon: ReactNode }[] = [
  { id: "home", label: "Home", description: "Painel geral e a assistente Lola", icon: <House /> },
  { id: "cofrinho", label: "Cofrinho", description: "Seu controle financeiro pessoal", icon: <PiggyBank /> },
  { id: "shark", label: "Shark", description: "Projetos e clientes de design", icon: <SharkIcon /> },
  { id: "stefanini", label: "Stefanini", description: "Meu CRM de clientes", icon: <StefaniniIcon /> },
  { id: "diario", label: "Tarefas", description: "Pessoal, Stefanini e Shark", icon: <NotebookPen /> },
  /* "diario" já é o id das Tarefas: o Diário de bordo usa "bordo" */
  { id: "bordo", label: "Diário", description: "Diário de bordo e Máquina do Tempo", icon: <BookLock /> },
  /* Orbital fora do menu por enquanto (em repensamento). O código segue em features/orbital;
     para voltar, descomente a linha abaixo.
  { id: "orbital", label: "Orbital", description: "Seu agente no Claude: editais e PNCP", icon: <Bot /> }, */
];
