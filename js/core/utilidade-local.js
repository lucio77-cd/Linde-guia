/**
 * utilidade-local.js — js/core/utilidade-local.js
 * Campos de utilidade por local (passo 4): o que ajuda a decidir na rua —
 * acessibilidade, banheiro, estacionamento, pet, criança, restrição
 * alimentar e sombra/descanso. Valor: true = tem, false = não tem,
 * ausente/null = ninguém confirmou ainda (não mostrar como "não tem").
 */
const CAMPOS_UTILIDADE = [
  { chave: "acessibilidade", rotulo: "Acessível para cadeira de rodas" },
  { chave: "banheiro", rotulo: "Tem banheiro" },
  { chave: "estacionamento", rotulo: "Tem estacionamento" },
  { chave: "pet", rotulo: "Aceita pet" },
  { chave: "crianca", rotulo: "Bom para crianças" },
  { chave: "restricaoAlimentar", rotulo: "Opções para restrição alimentar" },
  { chave: "sombraDescanso", rotulo: "Sombra e lugar para descansar" },
];

function normalizarUtilidade(bruto) {
  if (!bruto || typeof bruto !== "object") return null;
  const utilidade = {};
  for (const { chave } of CAMPOS_UTILIDADE) {
    if (typeof bruto[chave] === "boolean") utilidade[chave] = bruto[chave];
  }
  return Object.keys(utilidade).length > 0 ? utilidade : null;
}

/** Rótulos do que o local TEM (confirmado). Não confirmado não aparece. */
function rotulosUtilidade(poi) {
  const utilidade = normalizarUtilidade(poi?.utilidade);
  if (!utilidade) return [];
  return CAMPOS_UTILIDADE.filter(({ chave }) => utilidade[chave] === true)
    .map(({ rotulo }) => rotulo);
}

/**
 * Link wa.me pra reportar erro de informação do local, usando o número
 * configurado no admin (configuracoes.whatsappNumero). Sem número
 * configurado retorna null — o botão fica escondido, nunca inventamos número.
 */
function linkReportarErro(whatsappNumero, nomeLocal) {
  const numero = String(whatsappNumero || "").replace(/\D/g, "");
  if (!numero) return null;
  const comPais = numero.startsWith("55") ? numero : `55${numero}`;
  const mensagem = encodeURIComponent(
    `Olá! Acho que uma informação do local "${nomeLocal}" no Linde Guia está errada: `
  );
  return `https://wa.me/${comPais}?text=${mensagem}`;
}

export { CAMPOS_UTILIDADE, normalizarUtilidade, rotulosUtilidade, linkReportarErro };
