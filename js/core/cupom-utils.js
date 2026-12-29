/**
 * cupom-utils.js — js/core/cupom-utils.js
 * Código de resgate do cupom do parceiro: curto, legível e de uso único.
 * O QR aponta para o portal do parceiro com o código; quem não lê QR
 * digita o código. Validade conferida aqui e nas regras do Firestore.
 */
const ALFABETO = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // sem I, L, O, 0, 1

function gerarCodigoResgate(aleatorio = Math.random) {
  let codigo = "";
  for (let i = 0; i < 8; i++) {
    codigo += ALFABETO[Math.floor(aleatorio() * ALFABETO.length) % ALFABETO.length];
  }
  return codigo;
}

function codigoValido(codigo) {
  return typeof codigo === "string" && /^[A-HJ-KM-NP-Z2-9]{8}$/.test(codigo);
}

function linkResgate(origem, codigo) {
  return `${origem}/pages/parceiro.html?resgate=${encodeURIComponent(codigo)}`;
}

/** Cupom utilizável hoje? status aprovado e validade (AAAA-MM-DD) não vencida. */
function cupomUtilizavel(cupom, hojeChave) {
  if (!cupom || cupom.status !== "aprovado") return false;
  if (cupom.validade && hojeChave && cupom.validade < hojeChave) return false;
  return true;
}

export { gerarCodigoResgate, codigoValido, linkResgate, cupomUtilizavel };
