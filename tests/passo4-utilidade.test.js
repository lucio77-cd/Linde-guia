import { test } from "node:test";
import assert from "node:assert/strict";

import { normalizarUtilidade, rotulosUtilidade, linkReportarErro } from "../js/core/utilidade-local.js";

test("utilidade: só booleanos conhecidos sobrevivem", () => {
  assert.deepEqual(
    normalizarUtilidade({ banheiro: true, pet: false, inventado: true, crianca: "sim" }),
    { banheiro: true, pet: false }
  );
  assert.equal(normalizarUtilidade(null), null);
  assert.equal(normalizarUtilidade({}), null);
});

test("rótulos mostram só o confirmado como presente", () => {
  const rotulos = rotulosUtilidade({ utilidade: { banheiro: true, pet: false } });
  assert.deepEqual(rotulos, ["Tem banheiro"]);
  assert.deepEqual(rotulosUtilidade({}), []);
});

test("reportar erro: sem número configurado não há link", () => {
  assert.equal(linkReportarErro("", "Praça"), null);
  assert.equal(linkReportarErro(null, "Praça"), null);
  const link = linkReportarErro("47999999999", "Praça Central");
  assert.ok(link.startsWith("https://wa.me/5547999999999?text="));
  assert.ok(decodeURIComponent(link).includes("Praça Central"));
});
