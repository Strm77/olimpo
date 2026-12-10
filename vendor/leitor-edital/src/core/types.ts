/**
 * Tipos de domínio do Leitor de Edital.
 * São os mesmos formatos usados pelo protótipo (artifact) e persistidos pelo backend.
 */

/** Status de conformidade de um campo ou exigência. */
export type Status = "ok" | "atencao" | "impeditivo" | "verificar" | "na";

/** Decisão humana da equipe sobre o edital. */
export type Decisao = "participar" | "condicoes" | "descartar";

export type Gravidade = "alta" | "media" | "baixa";

/** Página de texto extraída do PDF. `n` é a numeração global (todos os arquivos em sequência). */
export interface Pagina {
  n: number;
  file: string;
  text: string;
}

/** Fonte no formato "p. 12, item 8.3" ou "não localizado". */
export type Fonte = string;

export interface Campo {
  campo: string;
  valor: string;
  fonte: Fonte;
  status: Status;
}

export interface ItemHabilitacao {
  exigencia: string;
  detalhe: string;
  fonte: Fonte;
  status: Status;
  nota: string;
}

export interface Risco {
  titulo: string;
  detalhe: string;
  fonte: Fonte;
  gravidade: Gravidade;
}

export interface PrazoExtraido {
  evento: string;
  /** AAAA-MM-DD ou vazio quando o prazo é relativo (ex.: "5 dias úteis após a convocação"). */
  data: string;
  hora: string;
  fonte: Fonte;
  obs: string;
}

export interface SubScore {
  n: number;
  porque: string;
}

export type ChaveScore = "objeto" | "habilitacao" | "financeiro" | "prazos" | "riscos" | "competitividade";

/** Bloco A: ficha bate-pronto, scores, riscos, prazos. */
export interface AnaliseA {
  resumo: {
    orgao: string;
    objeto: string;
    modalidade: string;
    numero: string;
    valorTotal: string;
    sessaoData: string;
    sessaoHora: string;
    criterio: string;
    modoDisputa: string;
    plataforma: string;
    local: string;
    prazoExecucao: string;
    garantia: string;
    meEpp: string;
    atestado: string;
    fontes: Partial<Record<string, Fonte>>;
  };
  scores: Record<ChaveScore, SubScore>;
  riscos: Risco[];
  prazos: PrazoExtraido[];
  condicoes: string[];
}

/** Bloco B: habilitação (arts. 66 a 69) e checklist de documentos. */
export interface AnaliseB {
  habilitacao: {
    juridica: ItemHabilitacao[];
    fiscal: ItemHabilitacao[];
    economica: ItemHabilitacao[];
    tecnica: ItemHabilitacao[];
  };
  checklist: { doc: string; frente: string; fonte: Fonte }[];
}

/** Bloco C: objeto e itens, seções de campos e impugnação. */
export interface AnaliseC {
  objeto: {
    resumo: string;
    itens: { item: string; descricao: string; qtd: string; unidade: string; valor: string }[];
  };
  secoes: {
    proposta: Campo[];
    valores: Campo[];
    contrato: Campo[];
    garantias: Campo[];
    sancoes: Campo[];
  };
  impugnacao: {
    pontos: { ponto: string; fundamento: string; fonte: Fonte }[];
    perguntas: string[];
  };
}

export interface ArquivoEdital {
  name: string;
  pages: number;
  /** Chave do PDF original no storage (S3, disco...). */
  pdfKey?: string;
}

export interface LogEntry {
  at: number;
  ev: string;
}

/** Registro principal: uma análise de edital. */
export interface Edital {
  id: string;
  ownerId: string;
  type: "edital";
  nome: string;
  nota: string;
  createdAt: number;
  updatedAt: number;
  status: "analisando" | "pronto" | "erro";
  err?: string;
  /** Progresso das 3 etapas enquanto status = "analisando". */
  progresso?: Partial<Record<"a" | "b" | "c", ["run" | "ok" | "err", string]>>;
  nPages: number;
  partial?: boolean;
  files: ArquivoEdital[];
  analysis: { a?: AnaliseA; b?: AnaliseB; c?: AnaliseC };
  /** Status alterado manualmente pelo analista. Chave: "hab.juridica.0", "proposta.2"... */
  marks: Record<string, Status>;
  /** Checklist marcado. Chave: índice do item em analysis.b.checklist. */
  check: Record<string, boolean>;
  decisao: { v: Decisao; nota: string; at: number } | null;
  log: LogEntry[];
}

export interface Mensagem {
  id: string;
  editalId: string;
  role: "user" | "assistant";
  text: string;
  at: number;
}
