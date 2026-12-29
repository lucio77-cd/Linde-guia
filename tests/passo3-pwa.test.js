import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

import { montarSnapshotOffline, rotuloIdadeDados } from "../js/core/roteiro-offline.js";

test("snapshot offline guarda só informações das paradas", () => {
  const snap = montarSnapshotOffline({
    paradas: [{ id: "a", nome: "Praça", endereco: "Centro", descricaoCurta: "x", localizacao: { lat: 1, lng: 2 }, segredo: 1 }],
  }, new Date("2026-12-29T15:00:00Z"));
  assert.equal(snap.guardadoEm, "2026-12-29T15:00:00.000Z");
  assert.equal(snap.paradas[0].nome, "Praça");
  assert.equal("segredo" in snap.paradas[0], false);
  assert.equal(montarSnapshotOffline({ paradas: [] }), null);
});

test("idade dos dados em linguagem simples", () => {
  const agora = new Date("2026-12-29T15:00:00Z");
  assert.equal(rotuloIdadeDados("2026-12-29T14:55:00Z", agora), "há 5 min");
  assert.equal(rotuloIdadeDados("2026-12-29T13:00:00Z", agora), "há 2 h");
});

test("manifest tem ícones PNG 192/512 e os arquivos existem", () => {
  const manifest = JSON.parse(readFileSync(new URL("../manifest.webmanifest", import.meta.url), "utf8"));
  const tamanhos = manifest.icons.map((i) => i.sizes);
  assert.ok(tamanhos.includes("192x192") && tamanhos.includes("512x512"));
  for (const icone of manifest.icons.filter((i) => i.type === "image/png")) {
    assert.ok(existsSync(new URL(`..${icone.src}`, import.meta.url)), icone.src);
  }
});

test("service worker não cacheia mapa nem API", () => {
  const sw = readFileSync(new URL("../sw.js", import.meta.url), "utf8");
  assert.match(sw, /url\.origin !== self\.location\.origin/);
  assert.match(sw, /\/api\//);
  assert.doesNotMatch(sw, /tile\.openstreetmap|basemaps/);
});
