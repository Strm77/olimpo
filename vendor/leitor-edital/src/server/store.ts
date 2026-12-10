/**
 * Camada de persistência. O Olimpo deve implementar `Repositorio` sobre o banco dele
 * (ver db/schema.sql). `ArquivoRepositorio` grava em disco (JSON + PDFs) e serve para
 * desenvolvimento e testes.
 *
 * Toda operação recebe ownerId: uma análise só é visível para quem a criou
 * (ou para o escopo que o Olimpo definir, ex.: organização).
 */
import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import type { Edital, Mensagem, Pagina } from "../core/index.js";

export interface Repositorio {
  listar(ownerId: string): Promise<Edital[]>;
  obter(ownerId: string, id: string): Promise<Edital | null>;
  salvar(e: Edital): Promise<void>;
  excluir(ownerId: string, id: string): Promise<void>;

  salvarPaginas(editalId: string, paginas: Pagina[]): Promise<void>;
  paginas(editalId: string): Promise<Pagina[] | null>;

  salvarPdf(editalId: string, nome: string, dados: Uint8Array): Promise<string>;
  lerPdf(chave: string): Promise<Uint8Array | null>;

  mensagens(editalId: string): Promise<Mensagem[]>;
  adicionarMensagem(m: Mensagem): Promise<void>;

  perfil(ownerId: string): Promise<string>;
  salvarPerfil(ownerId: string, texto: string): Promise<void>;
}

const seguro = (s: string) => s.replace(/[^a-zA-Z0-9_.-]/g, "_");

export class ArquivoRepositorio implements Repositorio {
  constructor(private raiz: string) {}

  private dir(...p: string[]) {
    return path.join(this.raiz, ...p.map(seguro));
  }
  private async lerJson<T>(f: string, padrao: T): Promise<T> {
    try {
      return JSON.parse(await fs.readFile(f, "utf8")) as T;
    } catch {
      return padrao;
    }
  }
  private async gravarJson(f: string, v: unknown) {
    await fs.mkdir(path.dirname(f), { recursive: true });
    const tmp = `${f}.${randomUUID()}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(v));
    await fs.rename(tmp, f);
  }

  async listar(ownerId: string) {
    const d = this.dir("editais", ownerId);
    const nomes = await fs.readdir(d).catch(() => [] as string[]);
    const out: Edital[] = [];
    for (const n of nomes) if (n.endsWith(".json")) out.push(await this.lerJson<Edital>(path.join(d, n), null as never));
    return out.filter(Boolean).sort((a, b) => b.createdAt - a.createdAt);
  }
  async obter(ownerId: string, id: string) {
    return this.lerJson<Edital | null>(path.join(this.dir("editais", ownerId), seguro(id) + ".json"), null);
  }
  async salvar(e: Edital) {
    await this.gravarJson(path.join(this.dir("editais", e.ownerId), seguro(e.id) + ".json"), e);
  }
  async excluir(ownerId: string, id: string) {
    await fs.rm(path.join(this.dir("editais", ownerId), seguro(id) + ".json"), { force: true });
    await fs.rm(this.dir("paginas", id + ".json"), { force: true });
    await fs.rm(this.dir("mensagens", id + ".json"), { force: true });
    await fs.rm(this.dir("pdfs", id), { recursive: true, force: true });
  }

  async salvarPaginas(id: string, p: Pagina[]) {
    await this.gravarJson(this.dir("paginas", id + ".json"), p);
  }
  async paginas(id: string) {
    return this.lerJson<Pagina[] | null>(this.dir("paginas", id + ".json"), null);
  }

  async salvarPdf(id: string, nome: string, dados: Uint8Array) {
    const chave = `${seguro(id)}/${Date.now()}-${seguro(nome)}`;
    const f = path.join(this.raiz, "pdfs", chave);
    await fs.mkdir(path.dirname(f), { recursive: true });
    await fs.writeFile(f, dados);
    return chave;
  }
  async lerPdf(chave: string) {
    const [a, b] = chave.split("/");
    if (!a || !b) return null;
    try {
      return new Uint8Array(await fs.readFile(path.join(this.raiz, "pdfs", seguro(a), seguro(b))));
    } catch {
      return null;
    }
  }

  async mensagens(id: string) {
    return this.lerJson<Mensagem[]>(this.dir("mensagens", id + ".json"), []);
  }
  async adicionarMensagem(m: Mensagem) {
    const l = await this.mensagens(m.editalId);
    l.push(m);
    await this.gravarJson(this.dir("mensagens", m.editalId + ".json"), l.slice(-200));
  }

  async perfil(ownerId: string) {
    return (await this.lerJson<{ texto: string }>(this.dir("perfis", ownerId + ".json"), { texto: "" })).texto;
  }
  async salvarPerfil(ownerId: string, texto: string) {
    await this.gravarJson(this.dir("perfis", ownerId + ".json"), { texto });
  }
}
