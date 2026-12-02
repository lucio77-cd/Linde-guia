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
import { escolherPonderado, ordemPonderada, idDocumentoMetrica, calcularCtr, mesDe } from "../js/core/anuncios-utils.js";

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

// ---------- origem do acesso (QR code) ----------
import { sanitizarOrigem, origemDaUrl, idAcessoOrigem, somarPorOrigem } from "../js/core/origem-utils.js";

test("origem: aceita só valor seguro", () => {
  assert.equal(sanitizarOrigem(" Parede "), "parede");
  assert.equal(sanitizarOrigem("<script>"), null);
  assert.equal(sanitizarOrigem("a".repeat(31)), null);
  assert.equal(sanitizarOrigem(null), null);
  assert.equal(origemDaUrl("?origem=parede&x=1"), "parede");
  assert.equal(origemDaUrl("?foo=1"), null);
  assert.equal(idAcessoOrigem("parede", "2026-12-01"), "parede_2026-12-01");
});

test("origem: soma por origem e ordena", () => {
  const r = somarPorOrigem([
    { origem: "parede", data: "2026-12-01", total: 3 },
    { origem: "parede", data: "2026-12-03", total: 2 },
    { origem: "balcao", data: "2026-12-02", total: 9 },
  ]);
  assert.deepEqual(r.map((x) => [x.origem, x.total, x.ultimoDia]), [
    ["balcao", 9, "2026-12-02"], ["parede", 5, "2026-12-03"],
  ]);
});

test("anúncios: ordem de rotação inclui todos, sem repetir, e ouro tende a vir antes", () => {
  const lista = [{ id: "b", nivel: "bronze" }, { id: "o", nivel: "ouro" }, { id: "p", nivel: "prata" }];
  const ordem = ordemPonderada(lista, () => 0.5);
  assert.equal(ordem.length, 3);
  assert.deepEqual(ordem.map((x) => x.id).sort(), ["b", "o", "p"]);
  assert.equal(ordem[0].id, "o"); // mesmo sorteio para todos: o maior peso fica na frente
  assert.deepEqual(ordemPonderada(null), []);
});

// ---------- anúncio por proximidade ----------
import {
  montarCandidatosProximidade, escolherAnuncioProximo, formatarDistanciaCurta,
} from "../js/core/anuncios-proximidade.js";

const AQUI = { lat: -27.0026, lng: -51.4084 };
const aoLado = (metros) => ({ lat: AQUI.lat + metros / 111320, lng: AQUI.lng });
const poi = (id, metros, extra = {}) => ({
  id, nome: `Loja ${id}`, localizacao: aoLado(metros), ...extra,
});
// quarta-feira 2026-12-02, 15:00 (hora local do teste)
const AGORA = new Date(2026, 11, 2, 15, 0).toISOString();

test("proximidade: só ouro e prata, só lugares com patrocínio ativo", () => {
  const pois = [
    poi("a", 50, { patrocinio: { ativo: true, nivel: "ouro" } }),
    poi("b", 50, { patrocinio: { ativo: true, nivel: "bronze" } }),
    poi("c", 50, { patrocinio: { ativo: false, nivel: "ouro" } }),
    poi("d", 50),
  ];
  assert.deepEqual(montarCandidatosProximidade({ pois }).map((c) => c.id), ["a"]);
});

test("proximidade: anúncio avulso com destino local entra, e o nível mais alto vence no mesmo lugar", () => {
  const pois = [poi("sorv", 50, { patrocinio: { ativo: true, nivel: "prata" } })];
  const patrocinadores = [
    { id: "p1", nome: "Sorveteria", nivel: "ouro", tipoDestino: "local", poiIdDestino: "sorv" },
    { id: "p2", nome: "Sem destino", nivel: "ouro", tipoDestino: "externo", linkDestino: "https://x.com" },
  ];
  const lista = montarCandidatosProximidade({ pois, patrocinadores });
  assert.equal(lista.length, 1);
  assert.equal(lista[0].nivel, "ouro");
  assert.equal(lista[0].origem, "patrocinador");
});

test("proximidade: escolhe o mais perto dentro de 200 m e ignora longe, dispensado e parada da rota", () => {
  const cands = montarCandidatosProximidade({
    pois: [
      poi("perto", 80, { patrocinio: { ativo: true, nivel: "prata" } }),
      poi("pertinho", 30, { patrocinio: { ativo: true, nivel: "prata" } }),
      poi("longe", 500, { patrocinio: { ativo: true, nivel: "ouro" } }),
    ],
  });
  const base = { candidatos: cands, posicao: AQUI, agoraIso: AGORA };
  assert.equal(escolherAnuncioProximo(base).candidato.id, "pertinho");
  assert.equal(escolherAnuncioProximo({ ...base, idsDispensados: ["pertinho"] }).candidato.id, "perto");
  assert.equal(escolherAnuncioProximo({ ...base, idsDaRota: ["pertinho", "perto"] }), null);
  assert.equal(escolherAnuncioProximo({ ...base, posicao: null }), null);
});

test("proximidade: não mostra lugar fechado agora", () => {
  const fechadoHoje = poi("f", 50, {
    patrocinio: { ativo: true, nivel: "ouro" },
    horarioFuncionamento: { quarta: { fechado: true } },
  });
  const abertoHoje = poi("o", 60, {
    patrocinio: { ativo: true, nivel: "ouro" },
    horarioFuncionamento: { quarta: { abre: "09:00", fecha: "18:00" } },
  });
  const r = escolherAnuncioProximo({
    candidatos: montarCandidatosProximidade({ pois: [fechadoHoje, abertoHoje] }),
    posicao: AQUI, agoraIso: AGORA,
  });
  assert.equal(r.candidato.id, "o");
});

test("proximidade: distância arredondada de 10 em 10 m", () => {
  assert.equal(formatarDistanciaCurta(0.084), "80 m");
  assert.equal(formatarDistanciaCurta(0.001), "10 m");
});

// ---------- eventos (formulário do admin) ----------
import { montarDocumentoEvento, paraInputDatetime, situacaoDoEvento } from "../js/admin/eventos-form.js";

const base = { nome: " Tirolerfest ", inicio: "2026-12-20T18:00", poiId: null, lat: "-27,0026", lng: "-51.4084" };

test("eventos: monta o documento no formato da coleção", () => {
  const r = montarDocumentoEvento({ ...base, fim: "2026-12-22T23:00", preco: "15,50", tags: ["cultura", "invalida"] });
  assert.equal(r.erro, undefined);
  const d = r.documento;
  assert.equal(d.nome, "Tirolerfest");
  assert.deepEqual(d.localizacao, { lat: -27.0026, lng: -51.4084 });
  assert.equal(d.preco_estimado, 15.5);
  assert.equal(d.duracao_media_visita_min, 60);
  assert.deepEqual(d.tags_de_interesse, ["cultura"]);
  assert.ok(d.data_inicio instanceof Date && d.data_fim instanceof Date);
});

test("eventos: usa as coordenadas do local escolhido", () => {
  const r = montarDocumentoEvento({ ...base, poiId: "praca", poiLocalizacao: { lat: -27.1, lng: -51.5 }, lat: "", lng: "" });
  assert.deepEqual(r.documento.localizacao, { lat: -27.1, lng: -51.5 });
  assert.equal(r.documento.poi_relacionado, "praca");
  assert.equal(r.documento.data_fim, null);
});

test("eventos: recusa dados inválidos com mensagem", () => {
  assert.match(montarDocumentoEvento({ ...base, nome: " " }).erro, /nome/i);
  assert.match(montarDocumentoEvento({ ...base, inicio: "" }).erro, /começa/i);
  assert.match(montarDocumentoEvento({ ...base, fim: "2026-12-19T10:00" }).erro, /antes do início/i);
  assert.match(montarDocumentoEvento({ ...base, lat: "", lng: "" }).erro, /local/i);
  assert.match(montarDocumentoEvento({ ...base, lat: "200" }).erro, /limite/i);
  assert.match(montarDocumentoEvento({ ...base, preco: "-1" }).erro, /preço/i);
  assert.match(montarDocumentoEvento({ ...base, poiId: "x", poiLocalizacao: null }).erro, /coordenadas/i);
});

test("eventos: datetime-local e situação", () => {
  assert.equal(paraInputDatetime(new Date(2026, 11, 20, 18, 5)), "2026-12-20T18:05");
  assert.equal(paraInputDatetime(null), "");
  const agora = new Date(2026, 11, 21, 12, 0);
  assert.equal(situacaoDoEvento(new Date(2026, 11, 20), new Date(2026, 11, 22), agora), "em_andamento");
  assert.equal(situacaoDoEvento(new Date(2026, 11, 25), null, agora), "proximo");
  assert.equal(situacaoDoEvento(new Date(2026, 11, 1), new Date(2026, 11, 2), agora), "encerrado");
  assert.equal(situacaoDoEvento(new Date(2026, 11, 1), null, agora), "em_andamento");
});
