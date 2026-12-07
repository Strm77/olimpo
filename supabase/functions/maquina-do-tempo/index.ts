/**
 * Edge Function "maquina-do-tempo": entrega por e-mail as cartas cuja data chegou.
 *
 * Chamada de hora em hora pelo pg_cron (veja supabase/maquina_do_tempo.sql).
 * Segredos da função (Supabase → Edge Functions → Secrets):
 *   RESEND_API_KEY     chave da API do Resend (https://resend.com), usado para enviar os e-mails
 *   CARTAS_REMETENTE   remetente verificado no Resend, ex.: "Olimpo <cartas@seudominio.com>"
 *   CRON_SECRET        texto aleatório; o mesmo vai no cabeçalho x-cron-secret do agendamento
 *   APP_URL            (opcional) endereço do site, para o botão "Abrir no Olimpo"
 * SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY já existem em toda Edge Function.
 *
 * Publicar sem checagem de JWT (quem chama é o agendador, protegido pelo CRON_SECRET):
 *   supabase functions deploy maquina-do-tempo --no-verify-jwt
 *
 * Cada carta é "reservada" (enviada_em preenchido só se ainda estiver vazio) antes de enviar,
 * então duas execuções ao mesmo tempo nunca mandam a mesma carta duas vezes. Se o envio falhar,
 * a reserva é desfeita e a carta volta na próxima hora.
 */
import { createClient } from "npm:@supabase/supabase-js@2";

const env = (k: string) => Deno.env.get(k) ?? "";

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function emailHtml(titulo: string, conteudo: string, criadaEm: string, appUrl: string) {
  const escrita = new Date(criadaEm).toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric", timeZone: "America/Sao_Paulo" });
  const corpo = escapeHtml(conteudo).replace(/\n/g, "<br>");
  const botao = appUrl
    ? `<p style="margin:28px 0 0"><a href="${escapeHtml(appUrl)}" style="display:inline-block;background:#d6f35b;color:#0d0d0d;text-decoration:none;padding:12px 22px;border-radius:999px;font-weight:600">Abrir no Olimpo</a></p>`
    : "";
  return `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#050505;padding:32px 16px;font-family:Helvetica,Arial,sans-serif">
  <div style="max-width:560px;margin:0 auto;background:#0d0d0d;border-radius:24px;padding:32px;color:#f5f5f5">
    <p style="margin:0;color:#e9c45a;letter-spacing:.3em;font-size:11px;text-transform:uppercase">Máquina do Tempo</p>
    <h1 style="margin:8px 0 4px;font-weight:300;font-size:26px">${escapeHtml(titulo || "Uma carta do seu passado")}</h1>
    <p style="margin:0 0 24px;color:rgba(255,255,255,.55);font-size:13px">Escrita por você em ${escrita}.</p>
    <div style="background:#f6f6f3;color:#0d0d0d;border-radius:18px;padding:24px;font-size:16px;line-height:1.6">${corpo}</div>
    ${botao}
  </div></body></html>`;
}

Deno.serve(async (req) => {
  if (!env("CRON_SECRET") || req.headers.get("x-cron-secret") !== env("CRON_SECRET")) return new Response("forbidden", { status: 403 });
  if (!env("RESEND_API_KEY") || !env("CARTAS_REMETENTE")) return new Response("RESEND_API_KEY e CARTAS_REMETENTE não configurados", { status: 500 });

  const db = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });
  const agora = new Date().toISOString();
  const { data: devidas, error } = await db
    .from("olimpo_cartas")
    .select("id, user_id, titulo, conteudo, criada_em")
    .eq("enviar_email", true)
    .is("enviada_em", null)
    .lte("abrir_em", agora)
    .limit(100);
  if (error) return new Response(error.message, { status: 500 });

  let enviadas = 0;
  const falhas: string[] = [];
  for (const c of devidas ?? []) {
    // reserva: só uma execução consegue preencher enviada_em
    const { data: reservada } = await db.from("olimpo_cartas").update({ enviada_em: agora }).eq("id", c.id).is("enviada_em", null).select("id");
    if (!reservada?.length) continue;
    try {
      const { data: u, error: ue } = await db.auth.admin.getUserById(c.user_id);
      if (ue || !u.user?.email) throw new Error("usuário sem e-mail");
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${env("RESEND_API_KEY")}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: env("CARTAS_REMETENTE"),
          to: [u.user.email],
          subject: `✉️ Máquina do Tempo: ${c.titulo || "uma carta do seu passado"}`,
          html: emailHtml(c.titulo, c.conteudo, c.criada_em, env("APP_URL")),
          text: `${c.titulo || "Uma carta do seu passado"}\n\n${c.conteudo}`,
        }),
      });
      if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text()}`);
      enviadas++;
    } catch (e) {
      await db.from("olimpo_cartas").update({ enviada_em: null }).eq("id", c.id);
      falhas.push(`${c.id}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  return Response.json({ enviadas, falhas });
});
