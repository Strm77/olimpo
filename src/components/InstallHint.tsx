/**
 * Convite para instalar o Olimpo como app (PWA), mostrado na tela de login.
 * - iPhone/iPad no Safari: explica o caminho Compartilhar → "Adicionar à Tela de Início"
 *   (o iOS não tem botão de instalação automático).
 * - Android/Chrome/Edge: usa o pedido de instalação do próprio navegador.
 * Não aparece no app já instalado, no artifact do claude.ai nem depois de dispensado.
 */
import { useEffect, useState } from "react";
import { Download, Share, X } from "lucide-react";
import { localLoad, localSave } from "@/lib/storage";
import { INSTALL_READY, canPromptInstall, isIOS, isStandalone, promptInstall, pwaAvailable } from "@/lib/pwa";

const KEY = "dica-instalar";

export function InstallHint() {
  const [hidden, setHidden] = useState(() => !pwaAvailable() || isStandalone() || localLoad<boolean>(KEY, false));
  const [canPrompt, setCanPrompt] = useState(canPromptInstall);
  useEffect(() => {
    const ready = () => setCanPrompt(true);
    window.addEventListener(INSTALL_READY, ready);
    return () => window.removeEventListener(INSTALL_READY, ready);
  }, []);

  const ios = isIOS();
  if (hidden || (!ios && !canPrompt)) return null;
  const dismiss = () => {
    localSave(KEY, true);
    setHidden(true);
  };

  return (
    <div
      role="region"
      aria-label="Instalar o app"
      className="mx-auto flex w-full max-w-sm items-center gap-3 rounded-2xl border border-white/15 bg-white/[0.07] p-3 pl-4 text-left text-white/80 backdrop-blur-md animate-in fade-in slide-in-from-bottom-2 duration-500"
    >
      <img src="./apple-touch-icon.png" alt="" className="h-10 w-10 shrink-0 rounded-[11px]" />
      {ios ? (
        <p className="flex-1 text-xs leading-relaxed">
          Instale o Olimpo: toque em <Share className="inline h-3.5 w-3.5 -translate-y-px text-white" aria-label="Compartilhar" /> e depois em{" "}
          <span className="font-medium text-white">Adicionar à Tela de Início</span>.
        </p>
      ) : (
        <button
          onClick={() => void promptInstall().then((ok) => ok && setHidden(true))}
          className="flex flex-1 items-center gap-2 text-left text-sm font-medium text-white"
        >
          <Download className="h-4 w-4 text-[#d6f35b]" /> Instalar o Olimpo como app
        </button>
      )}
      <button onClick={dismiss} aria-label="Dispensar" className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-white/60 hover:bg-white/10">
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
