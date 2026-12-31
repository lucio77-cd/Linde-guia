/**
 * anuncios-utils.js — js/core/anuncios-utils.js
 * Linde Guia — Treze Tílias
 *
 * Funções puras dos anúncios (sem DOM, sem Firebase): sorteio ponderado
 * por nível, chave do contador mensal e taxa de cliques. Ficam separadas
 * para poderem ser testadas no Node.
 */

// Quanto mais alto o nível contratado, maior a chance de aparecer no
// banner único do topo. Anúncio sem nível ainda aparece (peso mínimo).
const PESO_POR_NIVEL = { ouro: 3, prata: 2, bronze: 1 };
const PESO_SEM_NIVEL = 1;

function pesoDoNivel(nivel) {
  return PESO_POR_NIVEL[nivel] ?? PESO_SEM_NIVEL;
}

/**
 * Sorteio ponderado. `aleatorio` (0 <= x < 1) é injetável para teste.
 * @template T
 * @param {T[]} lista itens com campo `nivel`
 * @param {() => number} [aleatorio]
 * @returns {T|null}
 */
function escolherPonderado(lista, aleatorio = Math.random) {
  if (!Array.isArray(lista) || lista.length === 0) return null;
  const total = lista.reduce((soma, item) => soma + pesoDoNivel(item?.nivel), 0);
  let ponto = aleatorio() * total;
  for (const item of lista) {
    ponto -= pesoDoNivel(item?.nivel);
    if (ponto < 0) return item;
  }
  return lista[lista.length - 1];
}

/**
 * Ordem de rotação: todos os itens, sem repetir, com os de nível mais alto
 * tendendo a vir primeiro (sorteio ponderado sem reposição). `aleatorio`
 * é injetável para teste.
 */
function ordemPonderada(lista, aleatorio = Math.random) {
  if (!Array.isArray(lista)) return [];
  return lista
    .map((item) => ({ item, chave: Math.pow(Math.max(aleatorio(), 1e-9), 1 / pesoDoNivel(item?.nivel)) }))
    .sort((a, b) => b.chave - a.chave)
    .map((x) => x.item);
}

/** "2026-11" a partir de uma data (usa o fuso local do aparelho). */
function mesDe(data = new Date()) {
  const m = String(data.getMonth() + 1).padStart(2, "0");
  return `${data.getFullYear()}-${m}`;
}

/**
 * ID do documento do contador mensal de um anúncio.
 * origem: "patrocinador" (anúncio avulso) ou "local" (Local patrocinado).
 */
function idDocumentoMetrica(origem, anuncioId, mes) {
  const limpo = String(anuncioId).replace(/[^A-Za-z0-9_-]/g, "");
  return `${origem}_${limpo}_${mes}`;
}

/** Taxa de cliques em %, com 1 casa. Sem impressões → null (não "0%"). */
function calcularCtr(impressoes, cliques) {
  if (!impressoes || impressoes <= 0) return null;
  return Math.round((cliques / impressoes) * 1000) / 10;
}

/**
 * Mantém só os itens cuja imagem carrega de verdade, na ordem original.
 * `carregar(url)` é injetável (no navegador, pré-carrega com Image());
 * item sem URL, com erro ou com rejeição é pulado — banner com imagem
 * quebrada nunca aparece nem trava os outros.
 */
async function filtrarComImagemCarregada(itens, carregar) {
  if (!Array.isArray(itens)) return [];
  const resultados = await Promise.all(
    itens.map(async (item) => {
      if (!item?.imagemBannerUrl) return null;
      try {
        return (await carregar(item.imagemBannerUrl)) ? item : null;
      } catch {
        return null;
      }
    })
  );
  return resultados.filter(Boolean);
}

export { escolherPonderado, ordemPonderada, pesoDoNivel, mesDe, idDocumentoMetrica, calcularCtr, filtrarComImagemCarregada, PESO_POR_NIVEL };
