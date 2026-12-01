/**
 * origem-utils.js — js/core/origem-utils.js
 * Linde Guia — Treze Tílias
 *
 * Funções puras para medir de onde veio o acesso (QR code de cartaz,
 * panfleto etc.): o link impresso leva "?origem=nome".
 */

// Só letras minúsculas, números, "_" e "-", até 30 caracteres. Qualquer
// outra coisa vira null (ignora): o valor vem da barra de endereço, que
// qualquer pessoa pode editar.
const PADRAO_ORIGEM = /^[a-z0-9_-]{1,30}$/;

function sanitizarOrigem(valor) {
  if (typeof valor !== "string") return null;
  const limpo = valor.trim().toLowerCase();
  return PADRAO_ORIGEM.test(limpo) ? limpo : null;
}

/** Lê "?origem=" de uma query string (ex.: location.search). */
function origemDaUrl(search) {
  try {
    return sanitizarOrigem(new URLSearchParams(search).get("origem"));
  } catch {
    return null;
  }
}

/** ID do documento do dia: "parede_2026-12-01". */
function idAcessoOrigem(origem, dataChave) {
  return `${origem}_${dataChave}`;
}

/**
 * Soma os documentos por origem.
 * @param {Array<{origem:string,data:string,total:number}>} registros
 * @returns {Array<{origem:string,total:number,ultimoDia:string}>} maior total primeiro
 */
function somarPorOrigem(registros) {
  const mapa = new Map();
  for (const r of registros || []) {
    if (!r?.origem) continue;
    const atual = mapa.get(r.origem) || { origem: r.origem, total: 0, ultimoDia: "" };
    atual.total += Number(r.total) || 0;
    if ((r.data || "") > atual.ultimoDia) atual.ultimoDia = r.data;
    mapa.set(r.origem, atual);
  }
  return [...mapa.values()].sort((a, b) => b.total - a.total);
}

export { sanitizarOrigem, origemDaUrl, idAcessoOrigem, somarPorOrigem };
