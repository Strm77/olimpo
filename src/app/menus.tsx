/** Menus do app: ordem da lateral, ícones e o "Meu perfil" (aberto pelo avatar). */
import type { ReactNode } from "react";
import { BookLock, Bot, House, LayoutGrid, NotebookPen, PiggyBank, Swords, Target, UserRound, Workflow } from "lucide-react";
import { SharkIcon } from "@/features/shark/Shark";
import { StefaniniIcon } from "@/features/stefanini/StefaniniIcon";
import artHome from "@/assets/menus/menu-home.webp";
import artCofrinho from "@/assets/menus/menu-cofrinho.webp";
import artShark from "@/assets/menus/menu-shark.webp";
import artStefanini from "@/assets/menus/menu-stefanini.webp";
import artTarefas from "@/assets/menus/menu-tarefas.webp";
import artDiario from "@/assets/menus/menu-diario.webp";

export type MenuId = "home" | "cofrinho" | "shark" | "stefanini" | "stefanini2" | "stefanini3" | "diario" | "atividades" | "bordo" | "orbital" | "jornada" | "metas" | "perfil";

/* "Meu perfil" não é um menu da lista: abre pelo avatar da lateral */
export const PROFILE_MENU = { id: "perfil" as MenuId, label: "Meu perfil", description: "Conta, senhas e preferências", icon: <UserRound /> };

/**
 * hidden: o menu continua existindo (dados e telas guardados, abre por link interno), mas sai da lateral.
 * "Stefanini" na lateral é o unificado (id interno "stefanini3"); o antigo virou "Stefanini 3" e,
 * junto com o "Stefanini 2", fica escondido.
 */
export const MENUS: { id: MenuId; label: string; description: string; icon: ReactNode; art?: string; hidden?: boolean }[] = [
  { id: "home", label: "Home", description: "Painel geral e a assistente Lola", icon: <House />, art: artHome },
  { id: "cofrinho", label: "Cofrinho", description: "Seu controle financeiro pessoal", icon: <PiggyBank />, art: artCofrinho },
  { id: "shark", label: "Shark", description: "Projetos e clientes de design", icon: <SharkIcon />, art: artShark },
  { id: "stefanini3", label: "Stefanini", description: "Meu CRM de clientes", icon: <StefaniniIcon />, art: artStefanini },
  { id: "stefanini", label: "Stefanini 3", description: "Stefanini antigo", icon: <StefaniniIcon />, hidden: true, art: artStefanini },
  { id: "stefanini2", label: "Stefanini 2", description: "CRM: clientes, projetos e oportunidades", icon: <Workflow />, hidden: true },
  { id: "diario", label: "Tarefas", description: "Tarefas em blocos, por área", icon: <NotebookPen />, art: artTarefas },
  /* as mesmas tarefas do menu Tarefas, em blocos por urgência */
  { id: "atividades", label: "Atividades 2", description: "Tela antiga de tarefas", icon: <LayoutGrid />, hidden: true },
  /* "diario" já é o id das Tarefas: o Diário de bordo usa "bordo" */
  { id: "bordo", label: "Diário", description: "Diário de bordo e Máquina do Tempo", icon: <BookLock />, art: artDiario },
  /* água e treinos gamificados (XP, níveis, herói 16-bit) */
  { id: "jornada", label: "Jornada", description: "Água e treinos que viram XP", icon: <Swords /> },
  /* metas do ano: meta grande → hábitos → ações, ligadas ao CRM, Cofrinho, Jornada e Tarefas */
  { id: "metas", label: "Metas 2027", description: "Metas do ano, hábitos e check-ins", icon: <Target /> },
  /* menu do robô: Leitor de Edital (o id "orbital" mantém o visual do robô na lateral) */
  { id: "orbital", label: "Editais", description: "Leitor de Edital: análise com o agente", icon: <Bot /> },
];
/** menus que aparecem na lateral, na barra do celular e nas preferências */
export const VISIBLE_MENUS = MENUS.filter((m) => !m.hidden);
