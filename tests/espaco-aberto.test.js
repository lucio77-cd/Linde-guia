import test from "node:test";
import assert from "node:assert/strict";
import { ehEspacoAberto } from "../js/core/espaco-aberto.js";

test("praça e pórtico são espaços abertos; museu não", () => {
  assert.ok(ehEspacoAberto({ nome: "Praça Andreas Thaler" }));
  assert.ok(ehEspacoAberto({ nome: "Pórtico Sul (Portal de Entrada)" }));
  assert.ok(!ehEspacoAberto({ nome: "Museu Municipal Andreas Thaler", subcategoria: "museu" }));
});
