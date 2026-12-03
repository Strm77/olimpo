/**
 * Orbital — ponte entre o app e o Claude.
 * - Análise/conversa: usa o Claude da própria conta (capacidade "sample" do artifact),
 *   com as regras da skill O.R.B.I.T.A.L embutidas como instrução.
 * - Busca no PNCP: a página não acessa a internet; o pedido abre no Claude,
 *   onde a skill roda o script do PNCP.
 */
import { useState } from "react";
import { loadPdfJs } from "@/lib/pdf";
import SKILL from "./kb/SKILL.md?raw";
import GO_NO_GO from "./kb/go-no-go.md?raw";
import ENTREGAS from "./kb/entregas.md?raw";

/* ======================= tipos ======================= */
export interface OrbitalDoc {
  id: number;
  name: string;
  pages: number;
  emptyPages: number[];
  text: string; // com marcadores [arquivo, p. N]
}
export interface OrbitalMsg {
  id: number;
  role: "user" | "assistant";
  content: string; // o que aparece na tela
  prompt?: string; // o que vai para o Claude (se diferente do que aparece)
  error?: string;
  partial?: boolean;
}
export type OrbitalTab = "conversa" | "analisar" | "pncp";

export function useOrbitalStore() {
  const [tab, setTab] = useState<OrbitalTab>("conversa");
  const [msgs, setMsgs] = useState<OrbitalMsg[]>([]);
  const [docs, setDocs] = useState<OrbitalDoc[]>([]);
  const [company, setCompany] = useState("");
  return { tab, setTab, msgs, setMsgs, docs, setDocs, company, setCompany };
}
export type OrbitalStore = ReturnType<typeof useOrbitalStore>;

/* ======================= acesso ao Claude ======================= */
type SampleFn = ((
  input: string | { role: "user" | "assistant"; content: string }[],
  opts?: { onText?: (u: { text: string; delta: string }) => void; signal?: AbortSignal; modelTier?: "quick" | "default" | "complex"; cache?: boolean }
) => Promise<{ text: string; truncated: boolean }>) & { limits?: () => Promise<unknown> };

declare global {
  interface Window {
    claude?: { use: (name: string) => Promise<unknown> };
  }
}

let samplePromise: Promise<SampleFn | null> | null = null;
/** resolve o Claude do visualizador (null fora do claude.ai ou sem permissão) */
export function getSample(): Promise<SampleFn | null> {
  if (!samplePromise) {
    samplePromise = (async () => {
      try {
        if (!window.claude?.use) return null;
        return ((await window.claude.use("sample")) as SampleFn | null) ?? null;
      } catch {
        return null;
      }
    })();
  }
  return samplePromise;
}

export const ERROR_COPY: Record<string, string> = {
  not_granted: "Você não permitiu que o app use o Claude. Libere em Permissões do artifact e recarregue.",
  sampling_disabled: "O Claude não está disponível para esta conta.",
  rate_limited: "Muitos pedidos ou limite de uso atingido. Tente de novo daqui a pouco.",
  session_expired: "Sua sessão no Claude expirou. Entre de novo e recarregue.",
  prompt_too_large: "O texto ficou grande demais. Envie menos documentos ou só as partes principais.",
  refused: "O Claude recusou este pedido. Reformule a pergunta.",
  empty_completion: "O Claude não respondeu nada. Tente reformular.",
  upstream_error: "A conexão com o Claude caiu. Tente de novo.",
};
export const errorText = (code?: string) => ERROR_COPY[code ?? ""] ?? ERROR_COPY.upstream_error;

/* ======================= instrução do agente ======================= */
const APP_CONTEXT = `Você é o **ORBITAL**, o agente de análise de editais do usuário, rodando DENTRO do app pessoal dele (menu Orbital).
Siga a skill O.R.B.I.T.A.L abaixo (regras, Go/No-Go e entregas), com estas adaptações para o app:
- Você NÃO tem acesso a scripts, Python, internet nem ao PNCP aqui. Não diga que rodou script nem que consultou o PNCP.
  Se pedirem busca no PNCP, diga para usar a aba "Buscar no PNCP" do menu Orbital (ela abre o pedido no Claude, onde a busca roda).
- O texto dos documentos vem extraído pelo app, com marcadores "=== [arquivo.pdf, p. N] ===" no início de cada página.
  Cite página a partir desses marcadores (ex.: [edital.pdf, item 8.3, p. 3]). Páginas listadas como "sem texto" são escaneadas:
  trate como lacuna, nunca como "não encontrado".
- A verificação automática de citações (verificar_citacoes.py) não roda aqui: no fim de análises, avise em uma linha que as
  citações devem ser conferidas no original e que a análise completa com verificação e planilha pode ser feita no Claude.
- Não gere planilha nem arquivos; entregue tudo em Markdown (títulos, tabelas, listas), em português do Brasil.
- Quando pedirem "melhores práticas", traga: o que fazer para participar bem (habilitação, proposta, POC, prazos, riscos,
  esclarecimentos/impugnações a protocolar), separando Fato (com citação) · Não encontrado · Interpretação.
- Dados internos da empresa (atestados, índices contábeis, certificações) não são fornecidos: marque "🔒 confirmar internamente".
- Sem documento anexado, responda dúvidas gerais sobre licitações (Lei 14.133/2021) com a Regra 5 (sem inventar artigo; use [VERIFICAR]).
Hoje é ${new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "2-digit", year: "numeric" })}.`;

const strip = (md: string) => md.replace(/^---[\s\S]*?---\n/, "");

export function buildRules(docs: OrbitalDoc[], company: string) {
  const parts = [
    APP_CONTEXT,
    "\n\n# SKILL O.R.B.I.T.A.L\n\n" + strip(SKILL),
    "\n\n# references/go-no-go.md\n\n" + GO_NO_GO,
    "\n\n# references/entregas.md\n\n" + ENTREGAS,
  ];
  if (company.trim()) parts.push(`\n\n# Contexto da empresa informado pelo usuário (não é texto do edital)\n\n${company.trim()}`);
  if (docs.length) {
    parts.push(
      "\n\n# DOCUMENTOS ANEXADOS PELO USUÁRIO\n\n" +
        docs
          .map(
            (d) =>
              `## ${d.name} (${d.pages} página(s)${d.emptyPages.length ? `; sem texto/escaneadas: p. ${d.emptyPages.join(", ")}` : ""})\n\n${d.text}`
          )
          .join("\n\n")
    );
  } else parts.push("\n\n# DOCUMENTOS ANEXADOS\n\nNenhum documento anexado nesta conversa.");
  return parts.join("");
}

/** limite seguro de texto de documentos por conversa (o Claude aceita ~256 KB no total) */
export const DOCS_BUDGET = 170_000;
export const docsSize = (docs: OrbitalDoc[]) => docs.reduce((s, d) => s + new Blob([d.text]).size, 0);

/* ======================= leitura de PDF / texto ======================= */
export async function readDocument(file: File): Promise<OrbitalDoc> {
  const id = Date.now() + Math.random();
  if (file.type === "application/pdf" || /\.pdf$/i.test(file.name)) {
    const pdfjs = await loadPdfJs();
    const data = new Uint8Array(await file.arrayBuffer());
    const pdf = await pdfjs.getDocument({ data, isEvalSupported: false, useSystemFonts: true }).promise;
    const out: string[] = [];
    const empty: number[] = [];
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n);
      const content = await page.getTextContent();
      let line = "";
      const lines: string[] = [];
      for (const it of content.items as { str?: string; hasEOL?: boolean }[]) {
        if (typeof it.str !== "string") continue;
        line += it.str;
        if (it.hasEOL) {
          lines.push(line);
          line = "";
        }
      }
      if (line) lines.push(line);
      const text = lines.join("\n").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
      if (text.length < 15) empty.push(n);
      out.push(`=== [${file.name}, p. ${n}] ===\n${text || "(página sem texto — provavelmente escaneada)"}`);
    }
    await pdf.destroy();
    return { id, name: file.name, pages: pdf.numPages, emptyPages: empty, text: out.join("\n\n") };
  }
  const text = (await file.text()).trim();
  return { id, name: file.name, pages: 1, emptyPages: [], text: `=== [${file.name}, p. n/d] ===\n${text}` };
}

export function pastedDocument(name: string, text: string): OrbitalDoc {
  return { id: Date.now() + Math.random(), name, pages: 1, emptyPages: [], text: `=== [${name}, p. n/d — texto colado] ===\n${text.trim()}` };
}

/* ======================= PNCP: pedido para o Claude ======================= */
export type PncpKind = "abertas" | "contratos" | "atas" | "pca";
export const PNCP_KINDS: Record<PncpKind, { label: string; hint: string }> = {
  abertas: { label: "Editais abertos", hint: "Licitações recebendo propostas" },
  contratos: { label: "Contratos vencendo", hint: "Licitação nova chegando + fornecedor atual" },
  atas: { label: "Atas com adesão", hint: "Registros de preço vigentes" },
  pca: { label: "Planos anuais (PCA)", hint: "Demanda prevista antes do edital" },
};
export const MODALIDADES = [
  { id: "pregao", label: "Pregão eletrônico" },
  { id: "concorrencia", label: "Concorrência" },
  { id: "dispensa", label: "Dispensa" },
  { id: "", label: "Todas" },
];

export function pncpPrompt(o: { kind: PncpKind; words: string[]; modalidade: string; ate: string; uf: string; extra: string }) {
  const ate = o.ate ? o.ate.split("-").reverse().join("/") : "";
  const words = o.words.length ? o.words.map((w) => `"${w}"`).join(", ") : "os termos da minha oferta e da base de parceiros";
  const mod = MODALIDADES.find((m) => m.id === o.modalidade)?.label ?? "todas";
  const lines = [
    "Use a skill orbital.",
    o.kind === "abertas"
      ? `Busque no PNCP editais com proposta aberta${ate ? ` até ${ate}` : ""}, modalidade: ${o.modalidade ? mod : "todas"}, com as palavras ${words}${o.uf ? `, na UF ${o.uf.toUpperCase()}` : ""}.`
      : o.kind === "contratos"
        ? `Busque no PNCP contratos de ${words} ordenados pelo fim da vigência (contratos vencendo = licitação nova chegando) e mostre o fornecedor atual${o.uf ? `, na UF ${o.uf.toUpperCase()}` : ""}.`
        : o.kind === "atas"
          ? `Busque no PNCP atas de registro de preços vigentes de ${words} e diga quais aceitam adesão${o.uf ? `, na UF ${o.uf.toUpperCase()}` : ""}.`
          : `Busque no PNCP itens dos Planos de Contratações Anuais (PCA) com ${words}${ate ? `, atualizados até ${ate}` : ""}${o.uf ? `, na UF ${o.uf.toUpperCase()}` : ""}.`,
    "Traga uma tabela com órgão, objeto, valor estimado, datas e link do PNCP, ordenada pela data mais próxima, e destaque as 3 melhores oportunidades para mim.",
  ];
  if (o.extra.trim()) lines.push(o.extra.trim());
  return lines.join("\n");
}

export const claudeLink = (prompt: string) => `https://claude.ai/new?q=${encodeURIComponent(prompt)}`;
