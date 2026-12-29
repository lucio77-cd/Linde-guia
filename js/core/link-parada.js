/**
 * link-parada.js — js/core/link-parada.js
 * Linde Guia — Treze Tílias
 *
 * Link "Ver detalhes" de uma parada do roteiro. Paradas de evento têm id
 * "evento-<idDoEvento>" (injetadas pelo motor-rota) e NÃO existem como POI:
 * apontar para ponto.html?id=evento-... cai numa página sem local. O destino
 * certo é a página de eventos, que lê ?id= e rola até o card do evento.
 */
function linkDetalhesParada(parada) {
  const id = String(parada?.id || "");
  if (id.startsWith("evento-")) {
    return {
      href: `eventos.html?id=${encodeURIComponent(id.slice("evento-".length))}`,
      texto: "Ver evento",
    };
  }
  return { href: `ponto.html?id=${encodeURIComponent(id)}`, texto: "Ver detalhes" };
}

export { linkDetalhesParada };
