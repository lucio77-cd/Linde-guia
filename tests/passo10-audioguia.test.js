import { test } from "node:test";
import assert from "node:assert/strict";

import { textoDoAudioguia } from "../js/core/audioguia.js";

test("audioguia lê a descrição cadastrada, sem nota interna", () => {
  const poi = {
    descricaoLonga: "A praça foi construída pelos imigrantes austríacos e guarda a fonte original da cidade. Aguardando confirmação do horário. Confirmar status antes de recomendar.",
    descricaoCurta: "Praça central.",
  };
  const texto = textoDoAudioguia(poi);
  assert.match(texto, /imigrantes austríacos/);
  assert.doesNotMatch(texto, /aguardando|confirmar/i);
});

test("sem descrição aproveitável não há audioguia", () => {
  assert.equal(textoDoAudioguia({}), null);
  assert.equal(textoDoAudioguia({ descricaoCurta: "Curta." }), null);
  assert.equal(textoDoAudioguia(null), null);
});
