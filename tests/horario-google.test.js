import test from "node:test";
import assert from "node:assert/strict";
import { resumir, escolherLugar } from "../api/horario-google.js";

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

const lugar = (id, text) => ({ id, displayName: { text } });

test("aceita o mesmo nome com acento ou palavra genérica a mais", () => {
  assert.equal(escolherLugar("Restaurante Edelweiss", [lugar("a", "Restaurante Edelweiss")]), "a");
  assert.equal(escolherLugar("Eiskaffee Trudi", [lugar("b", "Café Eiskaffee Trudi")]), "b");
});

test("não confunde lugares parecidos", () => {
  assert.equal(escolherLugar("Museu Municipal Andreas Thaler", [lugar("p", "Praça Andreas Thaler")]), null);
  assert.equal(escolherLugar("Chocolates Treze Tílias", [lugar("x", "Chocolates Alpes")]), null);
  assert.equal(escolherLugar("Biergarten", [lugar("1", "Biergarten"), lugar("2", "Biergarten")]), null);
});
