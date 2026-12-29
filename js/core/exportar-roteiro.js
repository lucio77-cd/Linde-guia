/**
 * exportar-roteiro.js — js/core/exportar-roteiro.js
 * Exportações do roteiro (passo 5): Google Maps com as paradas em ordem,
 * arquivo de calendário (.ics) e texto simples. Funções puras, testáveis.
 */

function coordenadas(parada) {
  const loc = parada?.localizacao;
  if (!loc || !Number.isFinite(Number(loc.lat)) || !Number.isFinite(Number(loc.lng))) return null;
  return `${Number(loc.lat)},${Number(loc.lng)}`;
}

/**
 * Link de direções a pé no Google Maps passando pelas paradas em ordem.
 * O Google aceita no máximo 9 waypoints intermediários no link; paradas
 * além disso ficam de fora do link (o roteiro no app continua completo).
 */
function linkGoogleMapsRoteiro(paradas) {
  const pontos = (paradas || []).map(coordenadas).filter(Boolean);
  if (pontos.length === 0) return null;
  const destino = pontos[pontos.length - 1];
  const intermediarias = pontos.slice(0, -1).slice(0, 9);
  const params = new URLSearchParams({
    api: "1",
    destination: destino,
    travelmode: "walking",
  });
  if (intermediarias.length > 0) params.set("waypoints", intermediarias.join("|"));
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

function escaparIcs(texto) {
  return String(texto || "")
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

function dataIcs(data) {
  return data.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

/**
 * .ics com um evento por parada (horário previsto de chegada + duração).
 * Paradas sem horário previsto são ignoradas; sem nenhuma, retorna null.
 */
function gerarIcsRoteiro(paradas, { agora = new Date(), uidBase = "linde-guia" } = {}) {
  const eventos = [];
  (paradas || []).forEach((parada, indice) => {
    const inicio = parada.horarioChegada ? new Date(parada.horarioChegada) : null;
    if (!inicio || Number.isNaN(inicio.getTime()) || !parada.nome) return;
    const duracaoMin = Number(parada.duracaoMediaVisitaMin) || 30;
    const fim = new Date(inicio.getTime() + duracaoMin * 60000);
    eventos.push([
      "BEGIN:VEVENT",
      `UID:${uidBase}-${indice}-${inicio.getTime()}@linde-guia`,
      `DTSTAMP:${dataIcs(agora)}`,
      `DTSTART:${dataIcs(inicio)}`,
      `DTEND:${dataIcs(fim)}`,
      `SUMMARY:${escaparIcs(parada.nome)}`,
      ...(parada.endereco ? [`LOCATION:${escaparIcs(parada.endereco)}`] : []),
      ...(parada.descricaoCurta ? [`DESCRIPTION:${escaparIcs(parada.descricaoCurta)}`] : []),
      "END:VEVENT",
    ].join("\r\n"));
  });
  if (eventos.length === 0) return null;
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Linde Guia//Roteiro Treze Tilias//PT-BR",
    ...eventos,
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}

export { linkGoogleMapsRoteiro, gerarIcsRoteiro, escaparIcs };
