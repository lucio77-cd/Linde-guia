import { test } from "node:test";
import assert from "node:assert/strict";

import { completouSelos, textoCertificado } from "../js/core/certificado.js";

test("certificado só ao completar todos os lugares", () => {
  assert.equal(completouSelos({ totalLocais: 10, locaisVisitados: 10 }), true);
  assert.equal(completouSelos({ totalLocais: 10, locaisVisitados: 9 }), false);
  assert.equal(completouSelos({ totalLocais: 0, locaisVisitados: 0 }), false);
  assert.equal(completouSelos(null), false);
});

test("texto do certificado com e sem nome", () => {
  const data = new Date(2026, 11, 29);
  assert.match(textoCertificado({ nome: "Ana", totalLocais: 12, data }).corpo, /Ana visitou todos os 12/);
  assert.match(textoCertificado({ nome: "", totalLocais: 12, data }).corpo, /^Visitou todos os 12/);
});
