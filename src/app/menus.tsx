/** Menus do app: ordem da lateral, ícones e o "Meu perfil" (aberto pelo avatar). */
import type { ReactNode } from "react";
import { BookLock, Bot, House, NotebookPen, PiggyBank, UserRound, Workflow } from "lucide-react";
import { SharkIcon } from "@/features/shark/Shark";
import { StefaniniIcon } from "@/features/stefanini/StefaniniIcon";

export type MenuId = "home" | "cofrinho" | "shark" | "stefanini" | "stefanini2" | "stefanini3" | "diario" | "bordo" | "orbital" | "perfil";

/* "Meu perfil" não é um menu da lista: abre pelo avatar da lateral */
export const PROFILE_MENU = { id: "perfil" as MenuId, label: "Meu perfil", description: "Conta, senhas e preferências", icon: <UserRound /> };

export const MENUS: { id: MenuId; label: string; description: string; icon: ReactNode }[] = [
  { id: "home", label: "Home", description: "Painel geral e a assistente Lola", icon: <House /> },
  { id: "cofrinho", label: "Cofrinho", description: "Seu controle financeiro pessoal", icon: <PiggyBank /> },
  { id: "shark", label: "Shark", description: "Projetos e clientes de design", icon: <SharkIcon /> },
  { id: "stefanini", label: "Stefanini", description: "Meu CRM de clientes", icon: <StefaniniIcon /> },
  { id: "stefanini2", label: "Stefanini 2", description: "CRM: clientes, projetos e oportunidades", icon: <Workflow /> },
  { id: "stefanini3", label: "Stefanini 3", description: "Stefanini + CRM num menu só", icon: <StefaniniIcon /> },
  { id: "diario", label: "Tarefas", description: "Pessoal, Stefanini e Shark", icon: <NotebookPen /> },
  /* "diario" já é o id das Tarefas: o Diário de bordo usa "bordo" */
  { id: "bordo", label: "Diário", description: "Diário de bordo e Máquina do Tempo", icon: <BookLock /> },
  /* menu do robô: Leitor de Edital (o id "orbital" mantém o visual do robô na lateral) */
  { id: "orbital", label: "Editais", description: "Leitor de Edital: análise com o agente", icon: <Bot /> },
];
