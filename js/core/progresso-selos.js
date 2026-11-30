/**
 * progresso-selos.js — js/core/progresso-selos.js
 * Linde Guia — Treze Tílias
 *
 * Calcula o progresso do "passaporte" do visitante: quantos lugares
 * diferentes ele já carimbou, no total e por categoria, comparado com o
 * que existe de visitável na cidade. Usado pela tela de recompensa (ao
 * tocar em "Cheguei"), pela tela final do passeio e pelo Perfil.
 *
 * Função pura (sem DOM, sem localStorage, sem rede): recebe os selos e os
 * locais prontos. Isso permite testar no Node e mostrar a mesma conta em
 * qualquer tela.
 */

// Ordem em que as categorias aparecem no passaporte.
const ORDEM_CATEGORIAS = ["historico", "gastronomia", "natureza", "cultura", "lazer", "compras"];

const ROTULOS_CATEGORIA = {
  historico: "História",
  gastronomia: "Gastronomia",
  natureza: "Natureza",
  cultura: "Cultura",
  lazer: "Lazer",
  compras: "Compras",
};

function rotuloDaCategoria(categoria) {
  return ROTULOS_CATEGORIA[categoria] || categoria || "Outros";
}

/**
 * @param {Array<{poiId?: string|null}>} selos  selos do aparelho (lerSelos)
 * @param {Array<{id: string, categoria?: string}>} pois  locais visitáveis
 * @returns {{
 *   totalSelos: number,        // lugares diferentes já carimbados (inclui eventos)
 *   totalLocais: number,       // locais visitáveis na cidade
 *   locaisVisitados: number,   // dos visitáveis, quantos já foram carimbados
 *   porCategoria: Array<{categoria: string, rotulo: string, visitados: number, total: number}>
 * }}
 */
function calcularProgresso(selos, pois) {
  const listaSelos = Array.isArray(selos) ? selos : [];
  const listaPois = Array.isArray(pois) ? pois : [];

  // Um lugar conta uma vez só, mesmo carimbado em vários dias.
  // Selo sem poiId (dado antigo) não dá para deduplicar: conta um por selo.
  const idsCarimbados = new Set();
  let selosSemId = 0;
  for (const selo of listaSelos) {
    if (!selo) continue;
    if (selo.poiId) idsCarimbados.add(selo.poiId);
    else selosSemId++;
  }

  const totais = new Map();
  const visitados = new Map();
  let locaisVisitados = 0;

  for (const poi of listaPois) {
    if (!poi || !poi.id) continue;
    const categoria = poi.categoria || "outro";
    totais.set(categoria, (totais.get(categoria) || 0) + 1);
    if (idsCarimbados.has(poi.id)) {
      visitados.set(categoria, (visitados.get(categoria) || 0) + 1);
      locaisVisitados++;
    }
  }

  const categorias = [...totais.keys()].sort((a, b) => {
    const ia = ORDEM_CATEGORIAS.indexOf(a);
    const ib = ORDEM_CATEGORIAS.indexOf(b);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  });

  return {
    totalSelos: idsCarimbados.size + selosSemId,
    totalLocais: listaPois.filter((p) => p && p.id).length,
    locaisVisitados,
    porCategoria: categorias.map((categoria) => ({
      categoria,
      rotulo: rotuloDaCategoria(categoria),
      visitados: visitados.get(categoria) || 0,
      total: totais.get(categoria) || 0,
    })),
  };
}

export { calcularProgresso, rotuloDaCategoria, ORDEM_CATEGORIAS };
