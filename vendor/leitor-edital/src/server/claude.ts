/**
 * Agente sobre a Messages API do Claude, com loop manual de ferramentas.
 *
 * - Modelo: LEITOR_MODEL (padrão claude-opus-5-5).
 * - Pensamento adaptativo (padrão do modelo) e esforço configurável por tarefa.
 * - Fallback de recusa no servidor (`fallbacks: "default"`): se o classificador de segurança
 *   recusar, a própria API repete a chamada num modelo de fallback.
 * - Documento em bloco de sistema com cache_control: as 3 análises e o chat reaproveitam o cache.
 * - Ferramentas: buscar e ler_paginas, executadas aqui no servidor sobre o texto já extraído.
 */
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { buscar, lerPaginas, SISTEMA, blocoDocumento } from "../core/index.js";
import type { Pagina } from "../core/index.js";

type MessageParam = Anthropic.Beta.Messages.BetaMessageParam;
type Tool = Anthropic.Beta.Messages.BetaTool;
type ToolResult = Anthropic.Beta.Messages.BetaToolResultBlockParam;
type ToolUse = Anthropic.Beta.Messages.BetaToolUseBlock;

const MODEL = process.env.LEITOR_MODEL || "claude-opus-5-5";
const MAX_VOLTAS = 12;

let client: Anthropic | null = null;
const cli = () => (client ??= new Anthropic());

const BuscarInput = z.object({ termo: z.string().min(1) });
const LerInput = z.object({ de: z.number().int(), ate: z.number().int().optional() });

export const FERRAMENTAS: Tool[] = [
  {
    name: "buscar",
    description:
      "Busca um termo ou expressão em todas as páginas do edital e anexos (sem diferenciar acento ou maiúsculas). Retorna até 10 trechos com o número da página. Use para localizar cláusulas fora do trecho inicial.",
    input_schema: { type: "object", properties: { termo: { type: "string" } }, required: ["termo"] },
    eager_input_streaming: true,
  },
  {
    name: "ler_paginas",
    description: "Lê o texto integral de um intervalo de páginas, no máximo 6 por chamada.",
    input_schema: {
      type: "object",
      properties: { de: { type: "integer" }, ate: { type: "integer" } },
      required: ["de"],
    },
    eager_input_streaming: true,
  },
];

function executar(paginas: Pagina[], uso: ToolUse): ToolResult {
  if (uso.name === "buscar") {
    const p = BuscarInput.safeParse(uso.input);
    if (!p.success) return { type: "tool_result", tool_use_id: uso.id, is_error: true, content: "Entrada inválida: informe termo." };
    return { type: "tool_result", tool_use_id: uso.id, content: buscar(paginas, p.data.termo) };
  }
  if (uso.name === "ler_paginas") {
    const p = LerInput.safeParse(uso.input);
    if (!p.success) return { type: "tool_result", tool_use_id: uso.id, is_error: true, content: "Entrada inválida: informe de (e ate)." };
    return { type: "tool_result", tool_use_id: uso.id, content: lerPaginas(paginas, p.data.de, p.data.ate) };
  }
  return { type: "tool_result", tool_use_id: uso.id, is_error: true, content: `Ferramenta desconhecida: ${uso.name}` };
}

export interface ChamadaAgente {
  paginas: Pagina[];
  /** Texto do documento já montado por montarContexto(). */
  documento: string;
  /** Histórico; a última mensagem deve ser do usuário. */
  mensagens: MessageParam[];
  esforco?: "low" | "medium" | "high" | "xhigh" | "max";
  /** Recebe o texto acumulado da resposta (para streaming ao cliente). */
  onTexto?: (textoAcumulado: string) => void;
  signal?: AbortSignal;
}

export class RecusaError extends Error {}

/** Roda o agente até a resposta final e devolve o texto. */
export async function rodarAgente(c: ChamadaAgente): Promise<string> {
  const messages: MessageParam[] = [...c.mensagens];
  let falhasJson = 0;
  for (let volta = 0; volta < MAX_VOLTAS; volta++) {
    let acumulado = "";
    const stream = cli().beta.messages.stream(
      {
        model: MODEL,
        max_tokens: 64000,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        output_config: { effort: c.esforco ?? "high" },
        system: [
          { type: "text", text: SISTEMA },
          { type: "text", text: blocoDocumento(c.documento), cache_control: { type: "ephemeral" } },
        ],
        tools: FERRAMENTAS,
        messages,
      },
      { signal: c.signal },
    );
    stream.on("text", (delta) => {
      acumulado += delta;
      c.onTexto?.(acumulado);
    });

    let msg: Anthropic.Beta.Messages.BetaMessage;
    try {
      msg = await stream.finalMessage();
      falhasJson = 0;
    } catch (err) {
      // Entrada de ferramenta ilegível ou conexão caída: repete a volta (até 2x). Erros da API sobem.
      if (err instanceof Anthropic.APIError || falhasJson++ >= 2) throw err;
      continue;
    }

    if (msg.stop_reason === "refusal") throw new RecusaError("O modelo recusou esta solicitação.");
    const usos = msg.content.filter((b): b is ToolUse => b.type === "tool_use");
    if (msg.stop_reason === "pause_turn") {
      messages.push({ role: "assistant", content: msg.content });
      continue;
    }
    if (msg.stop_reason !== "tool_use" || usos.length === 0) {
      return msg.content
        .filter((b): b is Anthropic.Beta.Messages.BetaTextBlock => b.type === "text")
        .map((b) => b.text)
        .join("");
    }

    messages.push({ role: "assistant", content: msg.content });
    messages.push({ role: "user", content: usos.map((u) => executar(c.paginas, u)) });
  }
  throw new Error("O agente excedeu o limite de consultas ao documento.");
}
