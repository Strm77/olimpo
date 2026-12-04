/**
 * Conexão com o Supabase (login + dados de cada usuário na tabela public.olimpo_data).
 * A chave "publishable" é pública por natureza: quem protege os dados são as
 * políticas de segurança (RLS) da tabela — cada usuário só lê e grava o que é dele.
 * Dá para trocar o projeto pelas variáveis VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY.
 */
import { createClient, type User } from "@supabase/supabase-js";

export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || "https://dswjfjziqaufnvxcikac.supabase.co";
export const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || "sb_publishable_L_mYBTPXL2gNgFmc1_UnHA_k06Tc2D4";

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: "olimpo:auth" },
});

export const TABLE = "olimpo_data";

/** texto amigável para os erros do Supabase / da rede */
export function authError(e: unknown): string {
  const msg = e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e);
  if (/failed to fetch|networkerror|load failed|fetch/i.test(msg))
    return "Não consegui falar com o servidor. Confira a internet. (No claude.ai a página não acessa a internet: use o site.)";
  if (/invalid login credentials/i.test(msg)) return "Usuário ou senha incorretos.";
  if (/email not confirmed/i.test(msg)) return "Confirme seu e-mail pelo link que enviamos antes de entrar.";
  if (/already registered|already exists/i.test(msg)) return "Já existe um perfil com este e-mail.";
  if (/password should be|weak password/i.test(msg)) return "Senha fraca: use pelo menos 6 caracteres, misturando letras e números.";
  if (/rate limit|too many/i.test(msg)) return "Muitas tentativas. Espere um pouco e tente de novo.";
  if (/same password|different from the old/i.test(msg)) return "A nova senha é igual à atual.";
  return "Algo deu errado no servidor. Tente de novo.";
}

export type { User };
