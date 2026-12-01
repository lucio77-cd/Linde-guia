import { test } from "node:test";
import assert from "node:assert/strict";

import { obterCuriosidade, MAX_CARACTERES } from "../js/core/curiosidade.js";
import { calcularProgresso } from "../js/core/progresso-selos.js";
import { montarPerfilRapido, CENTRO_TREZE_TILIAS } from "../js/engine/perfil-rapido.js";

// ---------- curiosidade ----------
test("curiosidade: usa o campo próprio e respeita o limite", () => {
  assert.equal(obterCuriosidade({ curiosidade: "  Fundada em 1933.  " }), "Fundada em 1933.");
  const longa = obterCuriosidade({ curiosidade: "palavra ".repeat(100) });
  assert.ok(longa.length <= MAX_CARACTERES);
});

test("curiosidade: fallback não vaza nota interna do curador", () => {
  const poi = {
    descricaoCurta: "Praça central.",
    descricaoLonga:
      "A praça guarda a fonte original trazida pelos imigrantes austríacos. Aguardando confirmação do horário. Confirmar status antes de recomendar.",
  };
  const c = obterCuriosidade(poi);
  assert.ok(c && !/aguardando|confirmar/i.test(c));
});

test("curiosidade: retorna null quando não há nada útil", () => {
  assert.equal(obterCuriosidade({}), null);
  assert.equal(obterCuriosidade(null), null);
  assert.equal(
    obterCuriosidade({ descricaoCurta: "Igual.", descricaoLonga: "Igual." }),
    null
  );
});

// ---------- progresso ----------
test("progresso: conta lugares únicos por categoria", () => {
  const pois = [
    { id: "a", categoria: "historico" },
    { id: "b", categoria: "historico" },
    { id: "c", categoria: "gastronomia" },
  ];
  const p = calcularProgresso([{ poiId: "a" }, { poiId: "a" }, { poiId: "c" }], pois);
  assert.equal(p.totalLocais, 3);
  assert.equal(p.locaisVisitados, 2);
  const hist = p.porCategoria.find((x) => x.categoria === "historico");
  assert.deepEqual([hist.visitados, hist.total], [1, 2]);
});

test("progresso: entradas inválidas não quebram", () => {
  const p = calcularProgresso(null, undefined);
  assert.equal(p.totalSelos, 0);
  assert.equal(p.totalLocais, 0);
});

// ---------- perfil rápido ----------
const local = (h, m = 0) => new Date(2026, 5, 10, h, m).toISOString();

test("perfil rápido: sem GPS parte do centro", () => {
  const { perfil, usouGps } = montarPerfilRapido({ posicao: null, agoraIso: local(10) });
  assert.equal(usouGps, false);
  assert.deepEqual(perfil.localizacaoPartida, CENTRO_TREZE_TILIAS);
  assert.deepEqual(perfil.refeicoesDesejadas, []);
});

test("perfil rápido: GPS distante é ignorado, próximo é usado", () => {
  const longe = montarPerfilRapido({ posicao: { lat: -23.5, lng: -46.6 }, agoraIso: local(10) });
  assert.equal(longe.usouGps, false);
  const perto = { lat: -27.004, lng: -51.41 };
  const r = montarPerfilRapido({ posicao: perto, agoraIso: local(10) });
  assert.equal(r.usouGps, true);
  assert.deepEqual(r.perfil.localizacaoPartida, perto);
});

test("perfil rápido: infere almoço e exclui já visitados", () => {
  const { perfil } = montarPerfilRapido({
    posicao: null,
    agoraIso: local(12, 30),
    idsJaVisitados: ["x", null, "y"],
  });
  assert.deepEqual(perfil.refeicoesDesejadas, ["almoco"]);
  assert.deepEqual(perfil.idsExcluidos, ["x", "y"]);
});

// ---------- barra de abas (importa só a função pura) ----------
test("barra de abas: aba ativa e destino da aba Rota", async () => {
  globalThis.document = undefined; // módulo checa typeof document
  const { montarAbas } = await import("../js/core/barra-abas.js");
  const sem = montarAbas({ raiz: "/", caminho: "/pages/mapa.html", temRota: false });
  assert.equal(sem.filter((a) => a.ativa).map((a) => a.id).join(), "mapa");
  assert.equal(sem.find((a) => a.id === "rota").href, "/pages/roteiro.html");
  const com = montarAbas({ raiz: "/", caminho: "/", temRota: true });
  assert.equal(com.find((a) => a.ativa).id, "inicio");
  assert.equal(com.find((a) => a.id === "rota").href, "/pages/minha-rota.html");
});

// ---------- anúncios ----------
import { escolherPonderado, idDocumentoMetrica, calcularCtr, mesDe } from "../js/core/anuncios-utils.js";

test("anúncios: sorteio ponderado respeita os pesos (ouro 3, prata 2, bronze 1)", () => {
  const lista = [{ id: "o", nivel: "ouro" }, { id: "p", nivel: "prata" }, { id: "b", nivel: "bronze" }];
  assert.equal(escolherPonderado(lista, () => 0).id, "o");
  assert.equal(escolherPonderado(lista, () => 0.49).id, "o"); // 0.49*6 = 2.94 < 3
  assert.equal(escolherPonderado(lista, () => 0.5).id, "p");  // 3.0
  assert.equal(escolherPonderado(lista, () => 0.99).id, "b");
  assert.equal(escolherPonderado([], () => 0), null);
  assert.equal(escolherPonderado([{ id: "x" }], () => 0.9).id, "x"); // sem nível ainda aparece
});

test("anúncios: id mensal e taxa de cliques", () => {
  assert.equal(idDocumentoMetrica("patrocinador", "ab/12", "2026-11"), "patrocinador_ab12_2026-11");
  assert.equal(mesDe(new Date(2026, 10, 30)), "2026-11");
  assert.equal(calcularCtr(200, 5), 2.5);
  assert.equal(calcularCtr(0, 0), null);
});
