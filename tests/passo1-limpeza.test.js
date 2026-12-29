import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { linkDetalhesParada } from "../js/core/link-parada.js";
import * as rotasManuais from "../js/core/rotas-manuais-local.js";

test("link da parada: local vai para ponto.html", () => {
  assert.deepEqual(linkDetalhesParada({ id: "praca" }), {
    href: "ponto.html?id=praca",
    texto: "Ver detalhes",
  });
});

test("link da parada: evento vai para eventos.html sem o prefixo", () => {
  assert.deepEqual(linkDetalhesParada({ id: "evento-festa-1" }), {
    href: "eventos.html?id=festa-1",
    texto: "Ver evento",
  });
});

test("historico-data chama lerRotasSalvas, que existe de verdade", () => {
  assert.equal(typeof rotasManuais.lerRotasSalvas, "function");
  const fonte = readFileSync(new URL("../js/data/historico-data.js", import.meta.url), "utf8");
  assert.match(fonte, /lerRotasSalvas/);
  assert.doesNotMatch(fonte, /lerRotasManuais/);
});

test("admin-auth confere usuarios_admin antes de liberar a tela", () => {
  const fonte = readFileSync(new URL("../js/admin/admin-auth.js", import.meta.url), "utf8");
  assert.match(fonte, /usuarios_admin/);
  assert.match(fonte, /getDoc/);
});
