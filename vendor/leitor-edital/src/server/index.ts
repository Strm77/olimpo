/**
 * Servidor de referência (standalone). No Olimpo, use apenas:
 *   app.use("/api/leitor-edital", criarRotas(seuRepositorio, { usuario: req => req.user?.id ?? null }))
 * e sirva web/index.html na rota do módulo.
 */
import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { criarRotas } from "./routes.js";
import { ArquivoRepositorio } from "./store.js";

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const app = express();
const repo = new ArquivoRepositorio(process.env.LEITOR_DADOS || path.join(raiz, "dados"));

app.use(
  "/api",
  criarRotas(repo, {
    // TROCAR pela autenticação do Olimpo. Em dev aceita o cabeçalho x-user-id ou usa "local".
    usuario: (req) => (process.env.NODE_ENV === "production" ? null : String(req.header("x-user-id") || "local")),
  }),
);
app.use(express.static(path.join(raiz, "web")));

const porta = Number(process.env.PORT || 3333);
app.listen(porta, () => console.log(`Leitor de Edital em http://localhost:${porta}`));
