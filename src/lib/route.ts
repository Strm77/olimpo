/**
 * Rotas por hash (#/menu/...): a URL guarda onde a pessoa está, para que atualizar a página,
 * voltar/avançar no navegador e reabrir um link caiam na mesma tela.
 * Só mexe em hashes que começam com "#/" (os hashes de login do Supabase ficam intactos).
 */
import { useEffect, useLayoutEffect, useRef } from "react";

/** nome de cada menu na URL (os ids internos ficam iguais) */
const SLUG: Record<string, string> = {
  home: "home",
  cofrinho: "cofrinho",
  shark: "shark",
  stefanini3: "stefanini",
  diario: "tarefas",
  bordo: "diario",
  orbital: "editais",
  jornada: "jornada",
  metas: "metas",
  perfil: "perfil",
  stefanini: "stefanini-antigo",
  stefanini2: "stefanini2",
  atividades: "atividades2",
};
const BY_SLUG = Object.fromEntries(Object.entries(SLUG).map(([id, slug]) => [slug, id]));

export function menuSlug(id: string) {
  return SLUG[id] ?? id;
}

/** lê a rota atual: menu (id interno) e o resto do caminho */
export function readRoute(): { menu: string | null; parts: string[] } {
  const h = window.location.hash;
  if (!h.startsWith("#/")) return { menu: null, parts: [] };
  const [slug = "", ...parts] = h
    .slice(2)
    .split("/")
    .map((p) => decodeURIComponent(p))
    .filter(Boolean);
  return { menu: BY_SLUG[slug] ?? null, parts };
}

/** hash de login/recuperação do Supabase: não sobrescrever */
const authHash = () => /access_token|type=recovery|error_description/.test(window.location.hash);

export function writeRoute(menu: string, parts: string[], replace: boolean) {
  if (authHash()) return;
  const hash = "#/" + [menuSlug(menu), ...parts.filter((p) => p !== "" && p != null).map((p) => encodeURIComponent(String(p)))].join("/");
  if (window.location.hash === hash) return;
  const url = window.location.pathname + window.location.search + hash;
  if (replace) history.replaceState(history.state, "", url);
  else history.pushState(history.state, "", url);
  window.dispatchEvent(new Event("olimpo:rota"));
}

/** avisa quando a URL muda por voltar/avançar ou por um link colado na barra */
export function useRouteChange(fn: () => void) {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    const on = () => ref.current();
    window.addEventListener("popstate", on);
    window.addEventListener("hashchange", on);
    return () => {
      window.removeEventListener("popstate", on);
      window.removeEventListener("hashchange", on);
    };
  }, []);
}

/**
 * Liga o estado interno de um menu à URL.
 * - `parts`: o caminho que representa a tela atual do menu (ex.: ["projetos", "12"]).
 * - `apply`: recebe o caminho da URL e ajusta o estado (ao abrir a página e ao voltar/avançar).
 */
export function useSubRoute(menu: string, parts: (string | number | null | undefined)[], apply: (parts: string[]) => void) {
  const applyRef = useRef(apply);
  applyRef.current = apply;
  const fixNext = useRef(false);
  const key = parts.filter((p) => p !== null && p !== undefined && p !== "").map(String);

  /* ao montar: se a URL já aponta para este menu, ela manda */
  const pending = useRef(false);
  useLayoutEffect(() => {
    const r = readRoute();
    if (r.menu === menu && r.parts.length) {
      pending.current = true;
      fixNext.current = true;
      applyRef.current(r.parts);
    }
  }, [menu]);

  useRouteChange(() => {
    const r = readRoute();
    if (r.menu !== menu) return;
    fixNext.current = true;
    applyRef.current(r.parts);
  });

  const sig = key.join("/");
  useEffect(() => {
    if (pending.current) {
      pending.current = false; // o estado ainda é o antigo; o próximo render já vem com a URL aplicada
      return;
    }
    const r = readRoute();
    // só o menu na URL (acabou de trocar de menu) ou correção depois de aplicar a URL: substitui em vez de empilhar
    const replace = fixNext.current || r.menu !== menu || r.parts.length === 0;
    fixNext.current = false;
    writeRoute(menu, key, replace);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [menu, sig]);
}
