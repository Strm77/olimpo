import { test } from "node:test";
import assert from "node:assert/strict";
import { pascoa, limiteImpugnacao, somarDiasUteis, ymd, diaUtil, parseData } from "../src/core/prazos.js";
import { calcularScore, recomendacao, valorBRL } from "../src/core/score.js";
import { buscar, lerPaginas, montarContexto, paginaDaFonte } from "../src/core/contexto.js";
import { extrairJSON } from "../src/core/parse.js";

test("Páscoa", () => {
  assert.equal(ymd(pascoa(2026)), "2026-04-05");
  assert.equal(ymd(pascoa(2027)), "2027-03-28");
});

test("feriados nacionais e móveis", () => {
  assert.equal(diaUtil(parseData("2026-12-25")!), false); // Natal
  assert.equal(diaUtil(parseData("2027-02-09")!), false); // Carnaval (terça)
  assert.equal(diaUtil(parseData("2026-06-04")!), false); // Corpus Christi
  assert.equal(diaUtil(parseData("2026-11-20")!), false); // Consciência Negra
  assert.equal(diaUtil(parseData("2027-01-11")!), true);
});

test("art. 164: 3 dias úteis antes da sessão", () => {
  // sessão terça 12/01/2027 -> seg 11, sex 08, qui 07
  assert.equal(ymd(limiteImpugnacao(parseData("2027-01-12")!)), "2027-01-07");
  // sessão quarta 11/02/2027, após Carnaval (08 e 09/02) -> qua 10, sex 05, qui 04
  assert.equal(ymd(limiteImpugnacao(parseData("2027-02-11")!)), "2027-02-04");
  // feriado local extra
  assert.equal(ymd(limiteImpugnacao(parseData("2027-01-12")!, ["2027-01-08"])), "2027-01-06");
});

test("somar dias úteis para frente", () => {
  assert.equal(ymd(somarDiasUteis(parseData("2026-12-24")!, 1)), "2026-12-28");
});

test("score ponderado e recomendação", () => {
  const s = calcularScore({
    objeto: { n: 85, porque: "" }, habilitacao: { n: 70, porque: "" }, financeiro: { n: 72, porque: "" },
    prazos: { n: 80, porque: "" }, riscos: { n: 60, porque: "" }, competitividade: { n: 65, porque: "" },
  });
  assert.equal(s, 74);
  assert.equal(recomendacao(74).texto, "Participar com condições");
  assert.equal(recomendacao(75).texto, "Participar");
  assert.equal(recomendacao(49).texto, "Descartar");
  assert.equal(recomendacao(null).nivel, "na");
});

test("valor em reais", () => assert.equal(valorBRL("R$ 1.284.500,00"), 1284500));

test("contexto, busca e leitura", () => {
  const pags = [{ n: 1, file: "a.pdf", text: "Visita técnica obrigatória." }, { n: 2, file: "a.pdf", text: "Garantia de 5%." }];
  assert.equal(montarContexto(pags).parcial, false);
  assert.match(buscar(pags, "VISITA TECNICA"), /^p\.1:/);
  assert.match(lerPaginas(pags, 2), /Garantia/);
  assert.equal(paginaDaFonte("p. 4, item 8.5"), 4);
  const longas = Array.from({ length: 80 }, (_, i) => ({ n: i + 1, file: "b.pdf", text: "x".repeat(2000) }));
  assert.equal(montarContexto(longas).parcial, true);
});

test("JSON com cercas", () => assert.deepEqual(extrairJSON('```json\n{"a":1}\n```'), { a: 1 }));
