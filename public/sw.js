/**
 * Service Worker do Olimpo (PWA).
 *
 * Estratégias:
 * - Páginas (navegação): rede primeiro, com limite de tempo. Sem rede, abre o app que ficou
 *   guardado (o build é um arquivo único, então o app inteiro abre offline) ou a página offline.
 * - Ícones, manifest e telas de abertura: cache primeiro (mudam pouco).
 * - Fontes do Google: guardadas depois do primeiro uso.
 * - Todo o resto (Supabase, login, dados, Claude, PNCP) NUNCA passa pelo cache: vai direto à rede.
 *   Assim nenhum dado pessoal ou token fica guardado pelo Service Worker.
 *
 * __BUILD__ é trocado pela data do build (vite.config.ts), o que renova o cache a cada versão.
 */
const VERSION = "__BUILD__";
const SHELL = `olimpo-shell-${VERSION}`;
const ASSETS = `olimpo-assets-${VERSION}`;
const FONTS = "olimpo-fonts-v1";
const KEEP = [SHELL, ASSETS, FONTS];

const SHELL_URLS = ["./", "./index.html", "./offline.html", "./manifest.webmanifest"];
const ASSET_URLS = ["./apple-touch-icon.png", "./favicon.png", "./favicon-64.png", "./icons/icon-192.png", "./icons/icon-512.png"];
const NETWORK_TIMEOUT = 4000;

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const shell = await caches.open(SHELL);
      await shell.addAll(SHELL_URLS.map((u) => new Request(u, { cache: "reload" })));
      const assets = await caches.open(ASSETS);
      await Promise.all(ASSET_URLS.map((u) => assets.add(u).catch(() => undefined)));
      await self.skipWaiting();
    })()
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) if (key.startsWith("olimpo-") && !KEEP.includes(key)) await caches.delete(key);
      if (self.registration.navigationPreload) await self.registration.navigationPreload.enable().catch(() => undefined);
      await self.clients.claim();
    })()
  );
});

/** rede com limite de tempo: em conexão instável não deixa a tela em branco */
function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("timeout")), ms);
    promise.then((r) => (clearTimeout(t), resolve(r)), (e) => (clearTimeout(t), reject(e)));
  });
}

async function handleNavigation(event) {
  const shell = await caches.open(SHELL);
  let saving = Promise.resolve();
  const network = (async () => {
    const response = (event.preloadResponse && (await event.preloadResponse)) || (await fetch(event.request));
    // guarda a página do app para abrir sem internet (a chave não leva parâmetros nem tokens da URL)
    if (response.ok && response.type === "basic") saving = shell.put("./index.html", response.clone());
    return response;
  })();
  event.waitUntil(network.then(() => saving, () => undefined));
  try {
    return await withTimeout(network, NETWORK_TIMEOUT);
  } catch {
    return (await shell.match("./index.html")) || (await shell.match("./offline.html")) || Response.error();
  }
}

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(request);
  if (hit) return hit;
  const response = await fetch(request);
  if (response.ok || response.type === "opaque") cache.put(request, response.clone());
  return response;
}

async function staleWhileRevalidate(request, cacheName) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(request);
  const network = fetch(request)
    .then((r) => {
      if (r.ok) cache.put(request, r.clone());
      return r;
    })
    .catch(() => hit);
  return hit || network;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);

  // fontes do Google: a folha de estilo pode mudar, os arquivos de fonte não
  if (url.hostname === "fonts.googleapis.com") return event.respondWith(staleWhileRevalidate(request, FONTS));
  if (url.hostname === "fonts.gstatic.com") return event.respondWith(cacheFirst(request, FONTS));

  // outras origens (Supabase, Claude, PNCP...): sem cache, direto à rede
  if (url.origin !== self.location.origin) return;

  // só a página principal do app vira cópia offline; páginas em iframe (ex.: leitor-edital) vão direto à rede
  if (request.mode === "navigate" && request.destination === "document") return event.respondWith(handleNavigation(event));
  if (request.mode === "navigate") return;

  // arquivos estáticos do próprio site
  if (/\.(png|ico|svg|webp|jpg|jpeg|webmanifest)$/.test(url.pathname)) return event.respondWith(cacheFirst(request, ASSETS));
});

self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
});
