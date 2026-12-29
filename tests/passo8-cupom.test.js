import { test } from "node:test";
import assert from "node:assert/strict";

import { gerarCodigoResgate, codigoValido, linkResgate, cupomUtilizavel } from "../js/core/cupom-utils.js";

test("código de resgate tem 8 caracteres legíveis e é válido", () => {
  let i = 0;
  const codigo = gerarCodigoResgate(() => (i += 0.13) % 1);
  assert.equal(codigo.length, 8);
  assert.ok(codigoValido(codigo));
  assert.equal(codigoValido("ABC0O1IL"), false);
  assert.equal(codigoValido("curto"), false);
});

test("link de resgate aponta para o portal com o código", () => {
  assert.equal(
    linkResgate("https://linde-guia.vercel.app", "ABCD2345"),
    "https://linde-guia.vercel.app/pages/parceiro.html?resgate=ABCD2345"
  );
});

test("cupom só é utilizável aprovado e dentro da validade", () => {
  assert.equal(cupomUtilizavel({ status: "aprovado", validade: "2026-12-31" }, "2026-12-29"), true);
  assert.equal(cupomUtilizavel({ status: "aprovado", validade: "2026-12-01" }, "2026-12-29"), false);
  assert.equal(cupomUtilizavel({ status: "pendente" }, "2026-12-29"), false);
});
