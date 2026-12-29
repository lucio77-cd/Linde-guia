import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { TEXTOS, IDIOMAS, detectarIdioma, t } from "../js/core/i18n.js";

test("todos os idiomas têm as mesmas chaves da interface", () => {
  const chavesPt = Object.keys(TEXTOS.pt).sort();
  for (const idioma of IDIOMAS) {
    assert.deepEqual(Object.keys(TEXTOS[idioma]).sort(), chavesPt, idioma);
  }
});

test("detecção: URL manda, depois guardado, depois navegador, senão pt", () => {
  assert.equal(detectarIdioma({ busca: "?lang=de", guardado: "en" }), "de");
  assert.equal(detectarIdioma({ guardado: "es" }), "es");
  assert.equal(detectarIdioma({ navegador: "de-DE" }), "de");
  assert.equal(detectarIdioma({ navegador: "fr-FR" }), "pt");
  assert.equal(detectarIdioma({ busca: "?lang=xx" }), "pt");
});

test("tradução cai para português se faltar chave", () => {
  assert.equal(t("aba.mapa", "de"), "Karte");
  assert.equal(t("chave.inexistente", "de"), "chave.inexistente");
});

test("sem hreflang enquanto a tradução é parcial e feita no navegador", () => {
  // O canonical aponta para a versão em português: alternativas ?lang= seriam
  // ignoradas pelo Google e prometeriam páginas traduzidas que não existem.
  for (const pagina of ["index.html", "pages/explorar.html", "pages/ponto.html", "pages/privacidade.html"]) {
    const html = readFileSync(new URL(`../${pagina}`, import.meta.url), "utf8");
    assert.ok(!html.includes("hreflang="), pagina);
  }
});
