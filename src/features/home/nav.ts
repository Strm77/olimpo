/** Navegação a partir da Home, da busca e das notificações: abre o módulo de origem e, quando dá, o próprio registro. */
import { CalendarPlus, Bell as BellIcon, Briefcase, ListPlus, Palette, type LucideIcon } from "lucide-react";
import type { MenuId } from "@/app/menus";
import { save } from "@/lib/storage";
import { setIntent, type IntentName } from "@/lib/intent";
import type { SharkStore } from "@/features/shark/Shark";
import type { GoTarget } from "./homeData";

const CRM_NAV = "stefanini3:crm:tela";

export function makeGo(setActive: (m: MenuId) => void, shark: SharkStore) {
  const crm = (nav: unknown) => {
    save(CRM_NAV, nav);
    setActive("stefanini3");
  };
  return (g: GoTarget) => {
    switch (g.t) {
      case "tarefas":
        return setActive("diario");
      case "shark":
        if (g.id != null) shark.goClient(g.id);
        else shark.setTab("quadro");
        return setActive("shark");
      case "crm-cliente":
        return crm({ tab: "clientes", open: { k: "cliente", id: g.id }, stack: [] });
      case "crm-negocio":
        return crm({ tab: "oportunidades", open: { k: "negocio", id: g.id }, stack: [] });
      case "crm-atividades":
        return crm({ tab: "atividades", open: null, stack: [] });
      case "crm":
        return crm({ tab: "inicio", open: null, stack: [] });
    }
  };
}

/* ---------------- ações rápidas: abrem os formulários que já existem em cada módulo ---------------- */
export type QuickId = "tarefa" | "compromisso" | "projeto" | "cliente" | "lembrete";
export const QUICK_ACTIONS: { id: QuickId; label: string; hint: string; icon: LucideIcon }[] = [
  { id: "tarefa", label: "Nova tarefa", hint: "Formulário do menu Tarefas", icon: ListPlus },
  { id: "compromisso", label: "Novo compromisso", hint: "Nova atividade no CRM do Stefanini", icon: CalendarPlus },
  { id: "projeto", label: "Novo projeto", hint: "Novo cliente/projeto no Shark", icon: Palette },
  { id: "cliente", label: "Novo cliente", hint: "Cadastro de cliente do Stefanini", icon: Briefcase },
  { id: "lembrete", label: "Novo lembrete", hint: "Vira uma tarefa com prazo", icon: BellIcon },
];

export function makeQuick(setActive: (m: MenuId) => void, shark: SharkStore) {
  return (id: QuickId) => {
    const intent: Record<QuickId, IntentName> = {
      tarefa: "nova-tarefa",
      lembrete: "novo-lembrete",
      compromisso: "novo-compromisso",
      cliente: "novo-cliente-stefanini",
      projeto: "novo-projeto-shark",
    };
    setIntent(intent[id]);
    if (id === "tarefa" || id === "lembrete") return setActive("diario");
    if (id === "compromisso") save(CRM_NAV, { tab: "atividades", open: null, stack: [] });
    if (id === "cliente") save(CRM_NAV, { tab: "clientes", open: null, stack: [] });
    if (id === "compromisso" || id === "cliente") return setActive("stefanini3");
    shark.setOpenClient(null);
    shark.setTab("clientes");
    setActive("shark");
  };
}
