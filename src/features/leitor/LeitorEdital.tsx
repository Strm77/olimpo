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
import { useEffect } from "react";
import { Bot } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { loadPdfJs } from "@/lib/pdf";

declare global {
  interface Window {
    olimpoLeitor?: { supabase: typeof supabase; cloud: boolean; pdfjs: typeof loadPdfJs };
  }
}

/** só no site (no claude.ai o app vira um arquivo único e a página do leitor não existe) */
const siteAvailable = () => /^https?:$/.test(location.protocol) && window.top === window;

export function LeitorEdital({ cloud }: { cloud: boolean }) {
  // a ponte precisa existir antes de o iframe carregar
  window.olimpoLeitor = { supabase, cloud, pdfjs: loadPdfJs };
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
