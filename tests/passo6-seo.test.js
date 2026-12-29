import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ler = (caminho) => readFileSync(new URL(`../${caminho}`, import.meta.url), "utf8");

test("páginas públicas têm title, description, canonical e OG", () => {
  for (const pagina of ["index.html", "pages/explorar.html", "pages/eventos.html", "pages/mapa.html", "pages/roteiro.html", "pages/ponto.html"]) {
    const html = ler(pagina);
    assert.match(html, /<title>[^<]*Treze Tílias[^<]*<\/title>/, pagina);
    assert.match(html, /name="description"/, pagina);
    assert.match(html, /rel="canonical"/, pagina);
    assert.match(html, /property="og:title"/, pagina);
  }
});

test("páginas pessoais e admin ficam fora do índice", () => {
  for (const pagina of ["pages/perfil.html", "pages/minha-rota.html", "pages/admin.html"]) {
    assert.match(ler(pagina), /name="robots" content="noindex/, pagina);
  }
});

test("JSON-LD da home é válido e sitemap inclui o mapa", () => {
  const html = ler("index.html");
  const bruto = html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1];
  const dados = JSON.parse(bruto);
  assert.ok(JSON.stringify(dados).includes("TouristDestination"));
  assert.ok(ler("sitemap.xml").includes("https://linde-guia.vercel.app/mapa"));
  assert.ok(ler("robots.txt").includes("Sitemap:"));
});
