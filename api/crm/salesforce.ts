/**
 * CRM (Stefanini 2) → Salesforce: cria a oportunidade depois do GO, sem duplicar.
 *
 * Desacoplado: o CRM funciona sem isto. Só age quando o Vercel tiver as variáveis:
 *   SALESFORCE_DOMAIN         ex.: https://suaempresa.my.salesforce.com
 *   SALESFORCE_CLIENT_ID      Connected App com o fluxo "Client Credentials" habilitado
 *   SALESFORCE_CLIENT_SECRET
 * Opcionais:
 *   SALESFORCE_EXTERNAL_FIELD campo externo da Opportunity com o id do Olimpo (padrão Olimpo_Id__c)
 *   SALESFORCE_STAGE_MAP      JSON {"ideia":"Prospecting","qualificacao":"Qualification",...}
 *   SALESFORCE_API_VERSION    padrão v61.0
 *   CRM_USUARIOS              e-mails autorizados (separados por vírgula)
 *
 * Antes de criar, procura uma oportunidade com o mesmo id do Olimpo: se existir, devolve a existente.
 * Nenhuma credencial fica no navegador.
 */
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || "https://dswjfjziqaufnvxcikac.supabase.co";
const SUPABASE_KEY = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || "sb_publishable_L_mYBTPXL2gNgFmc1_UnHA_k06Tc2D4";
const DEFAULT_STAGES: Record<string, string> = { ideia: "Prospecting", qualificacao: "Qualification", proposta: "Proposal/Price Quote", negociacao: "Negotiation/Review" };

const json = (status: number, body: Record<string, unknown>) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

export async function POST(request: Request): Promise<Response> {
  const { SALESFORCE_DOMAIN, SALESFORCE_CLIENT_ID, SALESFORCE_CLIENT_SECRET } = process.env;
  if (!SALESFORCE_DOMAIN || !SALESFORCE_CLIENT_ID || !SALESFORCE_CLIENT_SECRET)
    return json(503, { erro: "Integração com o Salesforce ainda não configurada no Vercel.", code: "not_configured" });

  const token = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) return json(401, { erro: "Entre na sua conta do Olimpo.", code: "session_expired" });
  const sb = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: who, error: authErr } = await sb.auth.getUser(token);
  if (authErr || !who.user) return json(401, { erro: "Sua sessão expirou.", code: "session_expired" });
  const allow = (process.env.CRM_USUARIOS || "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  if (allow.length && !allow.includes((who.user.email || "").toLowerCase())) return json(403, { erro: "Sem acesso à integração.", code: "not_granted" });

  let b: { olimpoId?: string; nome?: string; estagio?: string; fechamento?: string; valor?: number | null; cliente?: string; descricao?: string };
  try {
    b = await request.json();
  } catch {
    return json(400, { erro: "Pedido inválido." });
  }
  if (!b.olimpoId || !/^[\w-]{6,64}$/.test(b.olimpoId) || !b.nome) return json(400, { erro: "Faltam o id e o nome da oportunidade." });

  const domain = SALESFORCE_DOMAIN.replace(/\/+$/, "");
  const version = process.env.SALESFORCE_API_VERSION || "v61.0";
  const field = process.env.SALESFORCE_EXTERNAL_FIELD || "Olimpo_Id__c";
  if (!/^\w+$/.test(field)) return json(500, { erro: "SALESFORCE_EXTERNAL_FIELD inválido." });

  /* token do Connected App (client credentials) */
  const tr = await fetch(`${domain}/services/oauth2/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "client_credentials", client_id: SALESFORCE_CLIENT_ID, client_secret: SALESFORCE_CLIENT_SECRET }),
  });
  if (!tr.ok) return json(502, { erro: "O Salesforce recusou as credenciais do Connected App.", code: "auth_failed" });
  const { access_token, instance_url } = (await tr.json()) as { access_token: string; instance_url?: string };
  const base = `${(instance_url || domain).replace(/\/+$/, "")}/services/data/${version}`;
  const H = { Authorization: `Bearer ${access_token}`, "Content-Type": "application/json" };

  /* 1) já existe? (novas tentativas nunca duplicam) */
  const q = `SELECT Id FROM Opportunity WHERE ${field} = '${b.olimpoId.replace(/'/g, "")}' LIMIT 1`;
  const qr = await fetch(`${base}/query?q=${encodeURIComponent(q)}`, { headers: H });
  if (!qr.ok) return json(502, { erro: `Consulta no Salesforce falhou (${qr.status}). Confira se o campo ${field} existe na Opportunity.`, code: "query_failed" });
  const found = ((await qr.json()) as { records?: { Id: string }[] }).records?.[0];
  if (found) return json(200, { status: "ja_existia", id: found.Id, url: `${instance_url || domain}/${found.Id}` });

  /* 2) cria */
  let stages = DEFAULT_STAGES;
  try {
    if (process.env.SALESFORCE_STAGE_MAP) stages = { ...stages, ...JSON.parse(process.env.SALESFORCE_STAGE_MAP) };
  } catch {
    /* mapa inválido: usa o padrão */
  }
  const close = b.fechamento && /^\d{4}-\d{2}-\d{2}$/.test(b.fechamento) ? b.fechamento : new Date(Date.now() + 90 * 86_400_000).toISOString().slice(0, 10);
  const body: Record<string, unknown> = {
    Name: b.nome.slice(0, 120),
    StageName: stages[b.estagio || ""] || stages.ideia,
    CloseDate: close,
    Description: [b.cliente && `Cliente: ${b.cliente}`, b.descricao].filter(Boolean).join("\n").slice(0, 32000),
    [field]: b.olimpoId,
  };
  if (typeof b.valor === "number") body.Amount = b.valor; // valor não informado não vai como zero
  const cr = await fetch(`${base}/sobjects/Opportunity`, { method: "POST", headers: H, body: JSON.stringify(body) });
  const out = (await cr.json().catch(() => ({}))) as { id?: string } | { message?: string }[];
  if (!cr.ok || !("id" in out) || !out.id) {
    const msg = Array.isArray(out) ? out.map((e) => e.message).join(" · ") : `HTTP ${cr.status}`;
    return json(502, { erro: `O Salesforce não criou a oportunidade: ${msg}`, code: "create_failed" });
  }
  return json(201, { status: "criada", id: out.id, url: `${instance_url || domain}/${out.id}` });
}
