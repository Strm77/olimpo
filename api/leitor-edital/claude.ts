/**
 * Leitor de Edital: ponte entre a página e o Claude (função do Vercel).
 *
 * - Só atende quem está logado no Olimpo: confere o token do Supabase a cada chamada.
 *   Opcional: LEITOR_USUARIOS (e-mails separados por vírgula) limita quem pode usar.
 * - A chave fica só no servidor (ANTHROPIC_API_KEY, nas variáveis do projeto no Vercel).
 * - Cada chamada é UMA volta do agente: o navegador roda as ferramentas `buscar` e
 *   `ler_paginas` sobre o texto do edital e manda a próxima volta. Modelo, esforço e
 *   ferramentas são definidos aqui, não pelo navegador.
 * - Resposta em Server-Sent Events:
 *     event: texto  data: {"t": "<pedaço de texto>"}
 *     event: fim    data: {"content": [...], "stop_reason": "...", "stop_details": {...}}
 *     event: erro   data: {"erro": "mensagem", "code": "rate_limited|refused|..."}
 */
import Anthropic from "@anthropic-ai/sdk";
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || "https://dswjfjziqaufnvxcikac.supabase.co";
const SUPABASE_KEY = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || "sb_publishable_L_mYBTPXL2gNgFmc1_UnHA_k06Tc2D4";
const MODEL = process.env.LEITOR_MODEL || "claude-opus-5-5";
const MAX_BODY = 4_000_000; // o Vercel aceita até ~4,5 MB por pedido

/* mesmas ferramentas do protótipo; quem executa é o navegador */
const TOOLS: Anthropic.Beta.BetaToolUnion[] = [
  {
    name: "buscar",
    description: "Busca um termo ou expressão em todas as páginas do edital e anexos. Retorna trechos com o número da página.",
    input_schema: { type: "object", properties: { termo: { type: "string" } }, required: ["termo"] },
    eager_input_streaming: true,
  },
  {
    name: "ler_paginas",
    description: "Lê o texto integral de um intervalo de páginas (no máximo 6 por chamada).",
    input_schema: { type: "object", properties: { de: { type: "integer" }, ate: { type: "integer" } }, required: ["de"] },
    eager_input_streaming: true,
  },
];

const json = (status: number, erro: string, code?: string) =>
  new Response(JSON.stringify({ erro, code }), { status, headers: { "Content-Type": "application/json" } });

/** confere o formato da conversa vinda do navegador (só user/assistant) */
function validMessages(m: unknown): m is Anthropic.Beta.BetaMessageParam[] {
  return (
    Array.isArray(m) &&
    m.length > 0 &&
    m.length <= 80 &&
    m.every(
      (x) =>
        x &&
        typeof x === "object" &&
        ((x as { role?: unknown }).role === "user" || (x as { role?: unknown }).role === "assistant") &&
        (typeof (x as { content?: unknown }).content === "string" || Array.isArray((x as { content?: unknown }).content))
    ) &&
    (m[0] as { role: string }).role === "user"
  );
}

/** a página pergunta se o agente está ativo antes de ler os PDFs (não revela nada além disso) */
export function GET(): Response {
  const ativo = !!process.env.ANTHROPIC_API_KEY;
  return new Response(JSON.stringify(ativo ? { ativo } : { ativo, erro: "O agente ainda não foi ativado: falta a chave do Claude (ANTHROPIC_API_KEY) nas variáveis do projeto no Vercel." }), {
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

export async function POST(request: Request): Promise<Response> {
  if (!process.env.ANTHROPIC_API_KEY)
    return json(503, "O agente ainda não foi ativado: falta a chave do Claude (ANTHROPIC_API_KEY) nas variáveis do projeto no Vercel.", "not_configured");

  /* quem está pedindo? */
  const token = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) return json(401, "Entre na sua conta do Olimpo para usar o agente.", "session_expired");
  const sb = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: who, error: authErr } = await sb.auth.getUser(token);
  if (authErr || !who.user) return json(401, "Sua sessão expirou. Saia e entre de novo no Olimpo.", "session_expired");
  const allow = (process.env.LEITOR_USUARIOS || "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  if (allow.length && !allow.includes((who.user.email || "").toLowerCase()))
    return json(403, "Sua conta não tem acesso ao agente de editais.", "not_granted");

  /* o pedido */
  const raw = await request.text();
  if (raw.length > MAX_BODY) return json(413, "O documento ficou grande demais para uma pergunta. Envie menos anexos.", "prompt_too_large");
  let body: { modo?: string; messages?: unknown };
  try {
    body = JSON.parse(raw);
  } catch {
    return json(400, "Pedido inválido.");
  }
  if (!validMessages(body.messages)) return json(400, "Conversa inválida.");
  const chat = body.modo === "chat";

  const client = new Anthropic();
  const enc = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: string, data: unknown) => controller.enqueue(enc.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
      // mantém a conexão viva enquanto o modelo pensa (sem texto por vários segundos)
      const ping = setInterval(() => controller.enqueue(enc.encode(": ping\n\n")), 15_000);
      try {
        const s = client.beta.messages.stream(
          {
            model: MODEL,
            max_tokens: 64000,
            thinking: { type: "adaptive" },
            output_config: { effort: chat ? "medium" : "high" },
            cache_control: { type: "ephemeral" }, // o documento se repete em cada volta do agente
            betas: ["server-side-fallback-2026-07-01"],
            fallbacks: "default",
            tools: TOOLS,
            messages: body.messages as Anthropic.Beta.BetaMessageParam[],
          },
          { signal: request.signal }
        );
        for await (const ev of s) {
          if (ev.type === "content_block_delta" && ev.delta.type === "text_delta") send("texto", { t: ev.delta.text });
        }
        const msg = await s.finalMessage();
        send("fim", { content: msg.content, stop_reason: msg.stop_reason, stop_details: msg.stop_details ?? null });
      } catch (err) {
        if (err instanceof Anthropic.RateLimitError) send("erro", { erro: "Muitos pedidos ao Claude agora. Tente de novo em um minuto.", code: "rate_limited" });
        else if (err instanceof Anthropic.AuthenticationError) send("erro", { erro: "A chave do Claude no Vercel é inválida.", code: "not_configured" });
        else if (err instanceof Anthropic.BadRequestError) send("erro", { erro: "O Claude não aceitou o pedido: " + err.message, code: "bad_request" });
        else if (err instanceof Anthropic.APIError) send("erro", { erro: "O Claude está instável agora (erro " + (err.status ?? "?") + "). Tente de novo.", code: "upstream_error" });
        else if (!request.signal.aborted) send("erro", { erro: "A conexão com o Claude caiu. Tente de novo.", code: "upstream_error" });
      } finally {
        clearInterval(ping);
        controller.close();
      }
    },
  });
  return new Response(stream, {
    headers: { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no" },
  });
}
