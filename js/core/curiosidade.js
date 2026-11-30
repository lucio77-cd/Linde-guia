/**
 * curiosidade.js — js/core/curiosidade.js
 * Linde Guia — Treze Tílias
 *
 * Decide o texto do "Você sabia?" que aparece no card da parada atual.
 *
 * 1) Se o local tem o campo `curiosidade` (preenchido no painel admin), usa ele.
 * 2) Senão, tenta aproveitar o começo de `descricaoLonga` ("Sobre este local"),
 *    para o recurso já aparecer em locais antigos sem ninguém precisar
 *    preencher nada. Frases que parecem NOTA INTERNA de curadoria (ex.:
 *    "Aguardando confirmação…", "Confirmar status antes de recomendar")
 *    são descartadas: o turista nunca deve ler isso.
 * 3) Sem texto aproveitável, devolve null e o card simplesmente não mostra
 *    o bloco.
 *
 * Função pura (sem DOM, sem rede) para poder ser testada no Node.
 */

const MAX_CARACTERES = 220;

// Sinais de que a frase foi escrita para a equipe, não para o visitante.
const PADRAO_NOTA_INTERNA =
  /aguardando|confirm|recomend|curadoria|cadastr|admin|revis[ãa]o|manuten[çc][ãa]o|reviews?\b|avalia[çc][õo]es?|tr[áa]fego/i;

function dividirEmFrases(texto) {
  return String(texto)
    .replace(/\s+/g, " ")
    .trim()
    .split(/(?<=[.!?])\s+/)
    .map((f) => f.trim())
    .filter(Boolean);
}

function limitar(texto) {
  if (texto.length <= MAX_CARACTERES) return texto;
  const corte = texto.slice(0, MAX_CARACTERES - 1);
  const ultimoEspaco = corte.lastIndexOf(" ");
  return `${corte.slice(0, ultimoEspaco > 60 ? ultimoEspaco : corte.length)}…`;
}

function curiosidadeDeDescricaoLonga(poi) {
  const longa = (poi?.descricaoLonga || "").trim();
  if (!longa) return null;

  const curta = (poi?.descricaoCurta || "").trim();
  if (longa === curta) return null;

  const frases = dividirEmFrases(longa).filter((f) => !PADRAO_NOTA_INTERNA.test(f));
  if (frases.length === 0) return null;

  // Primeiras frases aproveitáveis, no máximo duas, dentro do limite.
  let texto = frases[0];
  if (frases[1] && `${texto} ${frases[1]}`.length <= MAX_CARACTERES) {
    texto = `${texto} ${frases[1]}`;
  }
  if (texto.length < 25) return null; // curto demais para ser uma curiosidade
  return limitar(texto);
}

function obterCuriosidade(poi) {
  if (!poi) return null;

  const propria = (poi.curiosidade || "").trim();
  if (propria) return limitar(propria);

  return curiosidadeDeDescricaoLonga(poi);
}

export { obterCuriosidade, MAX_CARACTERES };
