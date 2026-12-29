import { test } from "node:test";
import assert from "node:assert/strict";

import { linkGoogleMapsRoteiro, gerarIcsRoteiro } from "../js/core/exportar-roteiro.js";

const paradas = [
  { nome: "Praça", localizacao: { lat: -27.0, lng: -51.4 }, horarioChegada: "2026-12-30T12:00:00Z", duracaoMediaVisitaMin: 30, endereco: "Centro" },
  { nome: "Museu; Casa", localizacao: { lat: -27.01, lng: -51.41 }, horarioChegada: "2026-12-30T13:00:00Z", duracaoMediaVisitaMin: 45 },
];

test("link do Google Maps leva pelas paradas em ordem, a pé", () => {
  const link = linkGoogleMapsRoteiro(paradas);
  assert.ok(link.startsWith("https://www.google.com/maps/dir/?"));
  assert.ok(link.includes("destination=-27.01%2C-51.41"));
  assert.ok(link.includes("waypoints=-27%2C-51.4"));
  assert.ok(link.includes("travelmode=walking"));
  assert.equal(linkGoogleMapsRoteiro([]), null);
  assert.equal(linkGoogleMapsRoteiro([{ nome: "Sem coord" }]), null);
});

test("ics tem um evento por parada com escape e duração", () => {
  const ics = gerarIcsRoteiro(paradas, { agora: new Date("2026-12-29T15:00:00Z") });
  assert.equal((ics.match(/BEGIN:VEVENT/g) || []).length, 2);
  assert.ok(ics.includes("DTSTART:20261230T120000Z"));
  assert.ok(ics.includes("DTEND:20261230T134500Z"));
  assert.ok(ics.includes("SUMMARY:Museu\\; Casa"));
  assert.equal(gerarIcsRoteiro([{ nome: "Sem hora" }]), null);
});
