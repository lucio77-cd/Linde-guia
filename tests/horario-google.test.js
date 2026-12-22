import test from "node:test";
import assert from "node:assert/strict";
import { resumir } from "../api/horario-google.js";

test("fechado temporariamente vence o openNow", () => {
  const r = resumir({ businessStatus: "CLOSED_TEMPORARILY", currentOpeningHours: { openNow: true } });
  assert.equal(r.abertoAgora, false);
});

test("sem horário no Google, mantém o manual", () => {
  assert.equal(resumir({ businessStatus: "OPERATIONAL" }).disponivel, false);
});

test("repassa aberto agora e a semana", () => {
  const r = resumir({ currentOpeningHours: { openNow: false, weekdayDescriptions: ["segunda-feira: Fechado"] } });
  assert.equal(r.abertoAgora, false);
  assert.deepEqual(r.semana, ["segunda-feira: Fechado"]);
});
