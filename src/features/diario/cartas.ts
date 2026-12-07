/**
 * Máquina do Tempo: cartas para o eu do futuro.
 *
 * - Conta da nuvem: a carta vai para a tabela olimpo_cartas (supabase/maquina_do_tempo.sql).
 *   O app não consegue ler a tabela; as funções do servidor só devolvem o texto quando a data
 *   chega pelo relógio do SERVIDOR. No dia, a Edge Function manda a carta por e-mail.
 * - Conta de teste (sem servidor): a carta fica só neste aparelho, criptografada com a chave do
 *   diário, e a data é conferida pelo relógio do aparelho. Não há envio por e-mail.
 */
import { useCallback, useEffect, useState } from "react";
import { seal, unseal, type Sealed } from "@/lib/cofre";
import { usePersisted } from "@/lib/storage";
import { supabase } from "@/lib/supabase";

export type Carta = {
  id: string;
  titulo: string;
  abrirEm: string; // ISO
  criadaEm: string;
  enviarEmail: boolean;
  enviadaEm: string | null;
  abertaEm: string | null;
  liberada: boolean;
  conteudo: string | null; // só vem quando liberada
};

type LocalCarta = { id: string; abrirEm: string; criadaEm: string; abertaEm: string | null; head: Sealed; body: Sealed };

type Row = {
  id: string;
  titulo: string;
  abrir_em: string;
  criada_em: string;
  enviar_email: boolean;
  enviada_em: string | null;
  aberta_em: string | null;
  liberada: boolean;
  conteudo: string | null;
  agora: string;
};

/** mensagem amigável para os erros das funções da Máquina do Tempo */
function cartaError(e: unknown) {
  const err = e as { message?: string; code?: string } | null;
  const msg = err?.message ?? String(e);
  if (err?.code === "PGRST202" || /could not find the function/i.test(msg))
    return "A Máquina do Tempo ainda não foi ativada no servidor (falta aplicar supabase/maquina_do_tempo.sql no Supabase).";
  if (/failed to fetch|networkerror|load failed/i.test(msg)) return "Sem conexão com o servidor. Confira a internet e tente de novo.";
  if (/futuro|50 anos|Muitas cartas|lacrada/i.test(msg)) return msg;
  return "Algo deu errado no servidor. Tente de novo.";
}

export type CartasStore = ReturnType<typeof useCartas>;

export function useCartas({ cloud, vaultKey }: { cloud: boolean; vaultKey: CryptoKey }) {
  const [cartas, setCartas] = useState<Carta[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  /** diferença entre o relógio do servidor e o do aparelho (só para a contagem regressiva) */
  const [offset, setOffset] = useState(0);
  const [local, setLocal] = usePersisted<LocalCarta[]>("diario:cartas", []);

  const reload = useCallback(async () => {
    setError("");
    if (cloud) {
      const { data, error } = await supabase.rpc("olimpo_cartas_listar");
      if (error) {
        setError(cartaError(error));
        setLoading(false);
        return;
      }
      const rows = (data ?? []) as Row[];
      if (rows[0]) setOffset(new Date(rows[0].agora).getTime() - Date.now());
      setCartas(
        rows.map((r) => ({
          id: r.id,
          titulo: r.titulo,
          abrirEm: r.abrir_em,
          criadaEm: r.criada_em,
          enviarEmail: r.enviar_email,
          enviadaEm: r.enviada_em,
          abertaEm: r.aberta_em,
          liberada: r.liberada,
          conteudo: r.conteudo,
        }))
      );
    } else {
      const now = Date.now();
      const list = await Promise.all(
        local.map(async (c): Promise<Carta> => {
          const liberada = now >= new Date(c.abrirEm).getTime();
          return {
            id: c.id,
            titulo: await unseal<string>(vaultKey, c.head).catch(() => ""),
            abrirEm: c.abrirEm,
            criadaEm: c.criadaEm,
            enviarEmail: false,
            enviadaEm: null,
            abertaEm: c.abertaEm,
            liberada,
            // o texto só é decifrado quando a data chega
            conteudo: liberada ? await unseal<string>(vaultKey, c.body).catch(() => null) : null,
          };
        })
      );
      setCartas(list.sort((a, b) => a.abrirEm.localeCompare(b.abrirEm)));
    }
    setLoading(false);
  }, [cloud, local, vaultKey]);

  useEffect(() => {
    void reload();
  }, [reload]);

  /** lacra uma carta: devolve null se deu certo, ou a mensagem de erro */
  const lacrar = async (titulo: string, conteudo: string, abrirEm: Date, enviarEmail: boolean): Promise<string | null> => {
    if (cloud) {
      const { error } = await supabase.rpc("olimpo_carta_lacrar", {
        p_titulo: titulo,
        p_conteudo: conteudo,
        p_abrir_em: abrirEm.toISOString(),
        p_enviar_email: enviarEmail,
      });
      if (error) return cartaError(error);
      await reload();
      return null;
    }
    const nova: LocalCarta = {
      id: crypto.randomUUID(),
      abrirEm: abrirEm.toISOString(),
      criadaEm: new Date().toISOString(),
      abertaEm: null,
      head: await seal(vaultKey, titulo),
      body: await seal(vaultKey, conteudo),
    };
    setLocal((l) => [...l, nova]);
    return null;
  };

  const abrir = async (id: string) => {
    if (cloud) {
      const { error } = await supabase.rpc("olimpo_carta_abrir", { p_id: id });
      if (error) return setError(cartaError(error));
      await reload();
    } else setLocal((l) => l.map((c) => (c.id === id && !c.abertaEm ? { ...c, abertaEm: new Date().toISOString() } : c)));
  };

  const apagar = async (id: string) => {
    if (cloud) {
      const { error } = await supabase.rpc("olimpo_carta_apagar", { p_id: id });
      if (error) return setError(cartaError(error));
      await reload();
    } else setLocal((l) => l.filter((c) => c.id !== id));
  };

  return { cartas, loading, error, offset, reload, lacrar, abrir, apagar, cloud };
}

/** troca a chave das cartas locais (usada ao trocar a senha do diário) */
export async function resealLocalCartas(list: LocalCarta[], from: CryptoKey, to: CryptoKey): Promise<LocalCarta[]> {
  return Promise.all(
    list.map(async (c) => ({
      ...c,
      head: await seal(to, await unseal(from, c.head)),
      body: await seal(to, await unseal(from, c.body)),
    }))
  );
}
export type { LocalCarta };
