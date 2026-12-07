/**
 * Integração com o celular e a PWA:
 * - registra o Service Worker (só no site publicado, nunca no artifact do claude.ai nem em file://);
 * - marca o <html> com o modo de exibição (app instalado ou navegador) e o tipo de toque;
 * - teclado virtual do iPhone: esconde a barra de abas enquanto se digita e garante que o
 *   campo focado não fique atrás do teclado.
 */

/** aberto pela tela de início (app instalado), no iOS ou em outros sistemas */
export const isStandalone = () =>
  (typeof navigator !== "undefined" && (navigator as Navigator & { standalone?: boolean }).standalone === true) ||
  (typeof window !== "undefined" && window.matchMedia?.("(display-mode: standalone)").matches);

/** iPhone / iPad (o iPadOS se apresenta como Mac, mas tem toque) */
export const isIOS = () =>
  typeof navigator !== "undefined" && (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));

/** dentro de um iframe (artifact do claude.ai) */
const inFrame = () => {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
};

/** a PWA só existe no site (https ou localhost), fora de iframes */
export const pwaAvailable = () =>
  typeof window !== "undefined" &&
  !inFrame() &&
  (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1");

function registerServiceWorker() {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator) || !pwaAvailable()) return;
  const register = () =>
    navigator.serviceWorker
      .register("./sw.js")
      .then((reg) => {
        // procura versão nova quando o app volta para a frente (comum no app instalado, que fica aberto por dias)
        document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && reg.update().catch(() => undefined));
      })
      .catch(() => undefined);
  if (document.readyState === "complete") register();
  else window.addEventListener("load", register, { once: true });
}

const TEXT_INPUT = 'input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]):not([type=range]):not([type=file]):not([type=color]), textarea, select, [contenteditable="true"]';

function setupKeyboard() {
  const root = document.documentElement;
  const coarse = window.matchMedia("(pointer: coarse)");
  let timer = 0;

  /** campo focado escondido pelo teclado: rola até ele */
  const reveal = () => {
    const el = document.activeElement as HTMLElement | null;
    if (!el?.matches?.(TEXT_INPUT)) return;
    const vv = window.visualViewport;
    const bottom = vv ? vv.height + vv.offsetTop : window.innerHeight;
    const r = el.getBoundingClientRect();
    if (r.bottom > bottom - 12 || r.top < 8) el.scrollIntoView({ block: "center", behavior: "smooth" });
  };

  document.addEventListener("focusin", (e) => {
    if (!coarse.matches || !(e.target as Element)?.matches?.(TEXT_INPUT)) return;
    window.clearTimeout(timer);
    root.dataset.keyboard = "open";
    // o teclado do iOS leva ~300 ms para subir
    window.setTimeout(reveal, 350);
  });
  document.addEventListener("focusout", () => {
    // pequena espera: ao pular de um campo para outro o teclado não fecha
    timer = window.setTimeout(() => {
      if (!document.activeElement?.matches?.(TEXT_INPUT)) delete root.dataset.keyboard;
    }, 120);
  });
  window.visualViewport?.addEventListener("resize", () => root.dataset.keyboard && reveal());
}

/** Android/Chrome/Edge: o pedido de instalação fica guardado para o botão "Instalar" */
type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
let deferredInstall: InstallPrompt | null = null;
export const INSTALL_READY = "olimpo:install-ready";
export const canPromptInstall = () => deferredInstall !== null;
export async function promptInstall() {
  const e = deferredInstall;
  deferredInstall = null;
  if (!e) return false;
  await e.prompt();
  return (await e.userChoice).outcome === "accepted";
}

export function setupPlatform() {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredInstall = e as InstallPrompt;
    window.dispatchEvent(new Event(INSTALL_READY));
  });
  const root = document.documentElement;
  if (isStandalone()) root.dataset.standalone = "";
  if (isIOS()) root.dataset.ios = "";
  setupKeyboard();
  registerServiceWorker();
}
