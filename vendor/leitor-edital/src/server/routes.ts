/**
 * API REST do Leitor de Edital (CRUD + análise + chat).
 * Montar no Olimpo com: app.use("/api", criarRotas(repo, { usuario }))
 */
import express, { type Request, type Response, type NextFunction } from "express";
import multer from "multer";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import Anthropic from "@anthropic-ai/sdk";
import { blocoPerfil, montarContexto, TAREFA_CHAT } from "../core/index.js";
import type { Edital, Mensagem } from "../core/index.js";
import type { Repositorio } from "./store.js";
import { extrairPaginas, temTexto } from "./pdf.js";
import { analisarEdital, ROTULO_ETAPA } from "./analise.js";
import { rodarAgente, RecusaError } from "./claude.js";

export interface OpcoesRotas {
  /** Devolve o id do usuário autenticado. No Olimpo: ler da sessão/JWT. */
  usuario: (req: Request) => string | null;
  maxArquivoMB?: number;
}

const StatusZ = z.enum(["ok", "atencao", "impeditivo", "verificar", "na"]);
const PatchZ = z
  .object({
    nome: z.string().trim().min(1).max(120),
    nota: z.string().max(5000),
    marks: z.record(StatusZ),
    check: z.record(z.boolean()),
    decisao: z
      .object({ v: z.enum(["participar", "condicoes", "descartar"]), nota: z.string().max(2000), at: z.number() })
      .nullable(),
    log: z.array(z.object({ at: z.number(), ev: z.string().max(400) })).max(200),
  })
  .partial()
  .strict();

const ok = (res: Response, body: unknown, code = 200) => res.status(code).json(body);
const falha = (res: Response, code: number, msg: string) => res.status(code).json({ erro: msg });

export function criarRotas(repo: Repositorio, op: OpcoesRotas) {
  const r = express.Router();
  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: (op.maxArquivoMB ?? 32) * 1024 * 1024, files: 10 } });
  const emAndamento = new Map<string, AbortController>();

  r.use(express.json({ limit: "1mb" }));
  r.use((req: Request, res: Response, next: NextFunction) => {
    const u = op.usuario(req);
    if (!u) return falha(res, 401, "Não autenticado");
    res.locals.uid = u;
    next();
  });
  const uid = (res: Response) => res.locals.uid as string;

  async function carregar(req: Request, res: Response): Promise<Edital | null> {
    const e = await repo.obter(uid(res), String(req.params.id));
    if (!e) falha(res, 404, "Análise não encontrada");
    return e;
  }

  /** Grava o progresso da análise sem sobrescrever o que o usuário editou nesse meio tempo. */
  async function gravarResultado(owner: string, e: Edital): Promise<boolean> {
    const atual = await repo.obter(owner, e.id);
    if (!atual) return false; // excluída durante a análise
    Object.assign(atual, {
      analysis: e.analysis,
      status: e.status,
      err: e.err,
      partial: e.partial,
      progresso: e.progresso,
      updatedAt: Date.now(),
    });
    if (e.status !== "analisando") {
      delete atual.progresso;
      atual.log = [...(atual.log || []), { at: Date.now(), ev: e.status === "pronto" ? "Análise gerada pelo agente" : "Análise falhou" }].slice(-200);
    }
    await repo.salvar(atual);
    return true;
  }

  function dispararAnalise(owner: string, e: Edital) {
    const ctrl = new AbortController();
    emAndamento.set(e.id, ctrl);
    (async () => {
      try {
        const paginas = await repo.paginas(e.id);
        if (!paginas) throw new Error("Texto do edital indisponível");
        const perfil = await repo.perfil(owner);
        e.analysis = {};
        e.progresso = {};
        await analisarEdital(e, paginas, perfil, async (k, st, det) => {
          e.progresso![k] = [st, det ? `${ROTULO_ETAPA[k]} — ${det}` : ROTULO_ETAPA[k]];
          if (ctrl.signal.aborted || !(await gravarResultado(owner, e))) ctrl.abort();
        });
      } catch (err) {
        e.status = "erro";
        e.err = err instanceof Error ? err.message : "Falha na análise";
      } finally {
        if (!ctrl.signal.aborted) await gravarResultado(owner, e).catch(() => {});
        emAndamento.delete(e.id);
      }
    })();
  }

  // ---------- READ ----------
  r.get("/editais", async (_req, res) => ok(res, await repo.listar(uid(res))));
  r.get("/editais/:id", async (req, res) => {
    const e = await carregar(req, res);
    if (e) ok(res, e);
  });
  r.get("/editais/:id/paginas", async (req, res) => {
    const e = await carregar(req, res);
    if (!e) return;
    ok(res, (await repo.paginas(e.id)) ?? []);
  });
  r.get("/editais/:id/arquivos/:i", async (req, res) => {
    const e = await carregar(req, res);
    if (!e) return;
    const f = e.files[Number(req.params.i)];
    const dados = f?.pdfKey ? await repo.lerPdf(f.pdfKey) : null;
    if (!dados) return falha(res, 404, "Arquivo não encontrado");
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `inline; filename="${encodeURIComponent(f.name)}"`);
    res.send(Buffer.from(dados));
  });
  r.get("/editais/:id/mensagens", async (req, res) => {
    const e = await carregar(req, res);
    if (e) ok(res, await repo.mensagens(e.id));
  });

  // ---------- CREATE ----------
  r.post("/editais", upload.array("arquivos", 10), async (req, res) => {
    const arqs = ((req.files as Express.Multer.File[]) || []).filter((f) => /pdf$/i.test(f.mimetype) || /\.pdf$/i.test(f.originalname));
    if (!arqs.length) return falha(res, 400, "Envie ao menos um PDF no campo 'arquivos'");
    const owner = uid(res);
    if (typeof req.body.perfil === "string") await repo.salvarPerfil(owner, req.body.perfil.slice(0, 5000));
    let paginas;
    try {
      paginas = await extrairPaginas(arqs.map((f) => ({ nome: f.originalname, dados: new Uint8Array(f.buffer) })));
    } catch {
      return falha(res, 422, "Não foi possível ler o PDF");
    }
    if (!temTexto(paginas)) return falha(res, 422, "O PDF parece escaneado (sem texto). OCR ainda não é suportado.");
    const id = randomUUID();
    const agora = Date.now();
    const files = [];
    for (const f of arqs)
      files.push({ name: f.originalname, pages: paginas.filter((p) => p.file === f.originalname).length, pdfKey: await repo.salvarPdf(id, f.originalname, new Uint8Array(f.buffer)) });
    const e: Edital = {
      id, ownerId: owner, type: "edital",
      nome: String(req.body.nome || "").trim().slice(0, 120) || arqs[0].originalname.replace(/\.pdf$/i, ""),
      nota: "", createdAt: agora, updatedAt: agora, status: "analisando", nPages: paginas.length,
      files, analysis: {}, marks: {}, check: {}, decisao: null,
      log: [{ at: agora, ev: `Análise criada (${paginas.length} páginas, ${arqs.length} arquivo${arqs.length > 1 ? "s" : ""})` }],
    };
    await repo.salvarPaginas(id, paginas);
    await repo.salvar(e);
    dispararAnalise(owner, e);
    ok(res, e, 202);
  });

  // ---------- UPDATE ----------
  r.patch("/editais/:id", async (req, res) => {
    const e = await carregar(req, res);
    if (!e) return;
    const p = PatchZ.safeParse(req.body);
    if (!p.success) return falha(res, 400, "Campos inválidos: " + p.error.issues.map((i) => i.path.join(".")).join(", "));
    Object.assign(e, p.data, { updatedAt: Date.now() });
    await repo.salvar(e);
    ok(res, e);
  });
  r.post("/editais/:id/reanalisar", async (req, res) => {
    const e = await carregar(req, res);
    if (!e) return;
    if (emAndamento.has(e.id)) return falha(res, 409, "A análise já está em andamento");
    e.status = "analisando";
    e.err = undefined;
    e.log = [...e.log, { at: Date.now(), ev: "Análise refeita" }].slice(-200);
    await repo.salvar(e);
    dispararAnalise(uid(res), e);
    ok(res, e, 202);
  });

  // ---------- DELETE ----------
  async function excluir(owner: string, id: string) {
    emAndamento.get(id)?.abort();
    emAndamento.delete(id);
    await repo.excluir(owner, id);
  }
  r.delete("/editais/:id", async (req, res) => {
    const e = await carregar(req, res);
    if (!e) return;
    await excluir(uid(res), e.id);
    res.status(204).end();
  });
  r.post("/editais/excluir-lote", async (req, res) => {
    const p = z.object({ ids: z.array(z.string()).min(1).max(200) }).safeParse(req.body);
    if (!p.success) return falha(res, 400, "Informe ids");
    const owner = uid(res);
    let excluidas = 0;
    for (const id of p.data.ids) if (await repo.obter(owner, id)) { await excluir(owner, id); excluidas++; }
    ok(res, { excluidas });
  });

  // ---------- PERFIL DA EMPRESA ----------
  r.get("/perfil", async (_req, res) => ok(res, { texto: await repo.perfil(uid(res)) }));
  r.put("/perfil", async (req, res) => {
    const p = z.object({ texto: z.string().max(5000) }).safeParse(req.body);
    if (!p.success) return falha(res, 400, "Informe texto");
    await repo.salvarPerfil(uid(res), p.data.texto);
    ok(res, { texto: p.data.texto });
  });

  // ---------- CHAT (Server-Sent Events) ----------
  r.post("/editais/:id/chat", async (req, res) => {
    const e = await carregar(req, res);
    if (!e) return;
    const p = z.object({ pergunta: z.string().trim().min(1).max(2000) }).safeParse(req.body);
    if (!p.success) return falha(res, 400, "Informe a pergunta");
    const paginas = await repo.paginas(e.id);
    if (!paginas) return falha(res, 409, "Texto do edital indisponível");

    const historico = (await repo.mensagens(e.id)).slice(-12);
    while (historico.length && historico[0].role !== "user") historico.shift();
    const pergunta: Mensagem = { id: randomUUID(), editalId: e.id, role: "user", text: p.data.pergunta, at: Date.now() };
    await repo.adicionarMensagem(pergunta);
    const perfil = await repo.perfil(uid(res));
    const msgs: Anthropic.Beta.Messages.BetaMessageParam[] = [...historico, pergunta].map((m, i) => ({
      role: m.role,
      content: i === 0 ? `${TAREFA_CHAT}\n\n${blocoPerfil(perfil)}\n\nPERGUNTA: ${m.text}` : m.text,
    }));

    res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive" });
    const evento = (nome: string, dados: unknown) => res.write(`event: ${nome}\ndata: ${JSON.stringify(dados)}\n\n`);
    const ctrl = new AbortController();
    res.on("close", () => ctrl.abort());
    try {
      const texto = await rodarAgente({
        paginas, documento: montarContexto(paginas).texto, mensagens: msgs, esforco: "medium", signal: ctrl.signal,
        onTexto: (t) => evento("texto", { texto: t }),
      });
      const resposta: Mensagem = { id: randomUUID(), editalId: e.id, role: "assistant", text: texto, at: Date.now() };
      await repo.adicionarMensagem(resposta);
      const atual = await repo.obter(uid(res), e.id);
      if (atual) {
        atual.log = [...atual.log, { at: Date.now(), ev: "Pergunta ao agente: " + p.data.pergunta.slice(0, 90) }].slice(-200);
        await repo.salvar(atual);
      }
      evento("fim", resposta);
    } catch (err) {
      const msg =
        err instanceof RecusaError ? "O agente não pode responder a essa pergunta."
        : err instanceof Anthropic.RateLimitError ? "Muitas perguntas seguidas. Aguarde um minuto e tente de novo."
        : err instanceof Anthropic.APIError ? "O serviço do Claude está indisponível no momento."
        : "Não consegui responder.";
      if (!ctrl.signal.aborted) evento("erro", { erro: msg });
    }
    res.end();
  });

  return r;
}
