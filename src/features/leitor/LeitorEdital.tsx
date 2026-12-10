/**
 * Menu do robô: Leitor de Edital (pacote vendor/leitor-edital, integrado ao Olimpo).
 *
 * A interface completa do sistema (9 abas, CRUD, filtros, gaveta do chat, prazos e score) roda em
 * public/leitor-edital/index.html, dentro de um iframe da mesma origem, isolada do CSS do Olimpo.
 * Esta tela entrega à página, pela ponte window.olimpoLeitor:
 *   - o cliente do Supabase do Olimpo (mesmo login e mesmo banco; tabelas em supabase/leitor_edital.sql);
 *   - se a conta é da nuvem (a conta de teste não tem servidor);
 *   - o pdf.js do próprio app, para ler os PDFs sem depender de CDN.
 * O Claude é chamado pela função /api/leitor-edital/claude (Vercel), com a chave guardada no servidor.
 */
import { useEffect, useRef } from "react";
import { Bot } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { loadPdfJs } from "@/lib/pdf";
import { emptyProject, type StefaniniStore } from "@/features/stefanini/data";
import { brandOf } from "@/features/stefanini/marca";
import { clearPending, refreshEditais } from "@/features/stefanini/editais";

/** o que o leitor (iframe) pode pedir à Stefanini: ver e criar o vínculo edital ↔ cliente/projeto */
interface StefaniniBridge {
  vinculo: (editalId: string) => { cliente: string; projeto: string; projectId: number; cor: string; ink: string } | null;
  projetos: () => { id: number; label: string }[];
  clientes: () => { id: number; nome: string }[];
  vincular: (editalId: string, projectId: number) => void;
  desvincular: (editalId: string) => void;
  novoProjeto: (editalId: string, clientId: number, nome: string) => void;
  abrirProjeto: (projectId: number) => void;
  /** um edital acabou de ser criado no leitor: se havia um projeto esperando, liga os dois */
  criado: (editalId: string, nome: string) => void;
}

declare global {
  interface Window {
    olimpoLeitor?: { supabase: typeof supabase; cloud: boolean; pdfjs: typeof loadPdfJs } & Partial<StefaniniBridge>;
  }
}

/** só no site (no claude.ai o app vira um arquivo único e a página do leitor não existe) */
const siteAvailable = () => /^https?:$/.test(location.protocol) && window.top === window;

export function LeitorEdital({ cloud, stefanini, goStefanini }: { cloud: boolean; stefanini?: StefaniniStore; goStefanini?: () => void }) {
  /* o iframe guarda a referência da ponte; as funções leem sempre o estado mais novo por aqui */
  const ref = useRef({ stefanini, goStefanini });
  ref.current = { stefanini, goStefanini };
  const bridge = useRef<StefaniniBridge | null>(null);
  bridge.current ??= {
    vinculo: (editalId) => {
      const st = ref.current.stefanini;
      const p = st?.projects.find((x) => x.editalIds?.includes(editalId));
      const c = p && st?.clients.find((x) => x.id === p.clientId);
      if (!p || !c) return null;
      const b = brandOf(c);
      return { cliente: c.name, projeto: p.name, projectId: p.id, cor: b.primary, ink: b.ink };
    },
    projetos: () => {
      const st = ref.current.stefanini;
      if (!st) return [];
      return st.projects.map((p) => ({ id: p.id, label: `${st.clients.find((c) => c.id === p.clientId)?.name ?? "?"} › ${p.name}` }));
    },
    clientes: () => (ref.current.stefanini?.clients ?? []).map((c) => ({ id: c.id, nome: c.name })),
    vincular: (editalId, projectId) => {
      ref.current.stefanini?.linkEdital(projectId, editalId);
      refreshEditais().catch(() => {});
    },
    desvincular: (editalId) => {
      const st = ref.current.stefanini;
      st?.projects.filter((p) => p.editalIds?.includes(editalId)).forEach((p) => st.unlinkEdital(p.id, editalId));
    },
    novoProjeto: (editalId, clientId, nome) => {
      const st = ref.current.stefanini;
      if (!st) return;
      st.saveProject({ ...emptyProject(clientId, nome || "Edital"), status: "proposta", kind: "edital", editalIds: [editalId] });
      st.projects.forEach((p) => p.editalIds?.includes(editalId) && st.unlinkEdital(p.id, editalId));
    },
    abrirProjeto: (projectId) => {
      ref.current.stefanini?.goProject(projectId);
      ref.current.goStefanini?.();
    },
    criado: (editalId) => {
      try {
        const p = JSON.parse(localStorage.getItem("olimpo:leitor-vincular") || "null");
        if (p?.projectId) {
          ref.current.stefanini?.linkEdital(p.projectId, editalId);
          clearPending();
        }
      } catch {
        /* nada pendente */
      }
    },
  };
  // a ponte precisa existir antes de o iframe carregar
  window.olimpoLeitor = { supabase, cloud, pdfjs: loadPdfJs, ...bridge.current };
  useEffect(() => () => void delete window.olimpoLeitor, []);

  if (!siteAvailable())
    return (
      <div className="grid min-h-[420px] place-items-center rounded-[26px] bg-ink p-8 text-center text-white">
        <div className="max-w-sm">
          <Bot className="mx-auto h-10 w-10 text-indigo-200" />
          <p className="mt-3 text-xl font-light">Leitor de Edital</p>
          <p className="mt-2 text-sm text-white/60">Abra o Olimpo pelo site para analisar editais. Aqui dentro do claude.ai a página do leitor não fica disponível.</p>
        </div>
      </div>
    );

  return (
    <div className="-m-3 overflow-hidden rounded-[26px] bg-[#0b0d10] sm:-m-6">
      <iframe
        key={cloud ? "nuvem" : "local"}
        src="./leitor-edital/index.html"
        title="Leitor de Edital"
        className="block h-[calc(100dvh-var(--safe-top)-var(--safe-bottom)-11rem)] min-h-[520px] w-full border-0 md:h-[calc(100dvh-8rem)]"
      />
    </div>
  );
}
