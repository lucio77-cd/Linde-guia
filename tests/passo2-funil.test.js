import { test } from "node:test";
import assert from "node:assert/strict";

import { chaveDiaBrasilia, horaBrasilia } from "../js/core/data-brasilia.js";
import { agregarFunilPatrocinio, ehCriacaoRota, chaveDia, intervaloDoPeriodo } from "../js/admin/admin-analise.js";

test("data em Brasília não desloca o dia à noite", () => {
  // 2026-12-30T01:30Z = 2026-12-29 22:30 em Brasília
  const d = new Date("2026-12-30T01:30:00Z");
  assert.equal(chaveDiaBrasilia(d), "2026-12-29");
  assert.equal(horaBrasilia(d), "22");
  assert.equal(chaveDia(d), "2026-12-29");
});

test("intervalo do período soma dias sem depender do fuso", () => {
  const j = intervaloDoPeriodo(7, new Date("2026-12-29T15:00:00Z"));
  assert.equal(j.fim, "2026-12-29");
  assert.equal(j.inicio, "2026-12-23");
});

test("capítulo adicional não conta como rota criada", () => {
  assert.equal(ehCriacaoRota({}), true);
  assert.equal(ehCriacaoRota({ tipoEvento: "criacao" }), true);
  assert.equal(ehCriacaoRota({ tipoEvento: "capitulo" }), false);
  assert.equal(ehCriacaoRota({ tipoEvento: "finalizacao" }), false);
});

test("funil agrega por local com contatos e taxa de clique", () => {
  const eventos = [
    { poiId: "a", tipoEvento: "impressao" }, { poiId: "a", tipoEvento: "impressao" },
    { poiId: "a", tipoEvento: "clique" }, { poiId: "a", tipoEvento: "whatsapp" },
    { poiId: "a", tipoEvento: "checkin" }, { patrocinadorId: "b", tipoEvento: "impressao" },
    { poiId: "a", tipoEvento: "invalido" }, { tipoEvento: "clique" },
  ];
  const funil = agregarFunilPatrocinio(eventos, { a: "Local A" });
  assert.equal(funil[0].nome, "Local A");
  assert.equal(funil[0].impressao, 2);
  assert.equal(funil[0].taxaCliquePct, 50);
  assert.equal(funil[0].contatos, 1);
  assert.equal(funil.length, 2);
});
