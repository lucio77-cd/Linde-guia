/**
 * anuncios-proximidade.js — js/core/anuncios-proximidade.js
 * Linde Guia — Treze Tílias
 *
 * "Perto de você": quando o turista está caminhando e passa perto de um
 * anunciante (a ≤ 200 m), a tela da rota mostra um cartão discreto,
 * marcado como Publicidade, com o lugar, a distância e como chegar.
 *
 * Funções PURAS (sem DOM, sem Firebase), testadas no Node. A posição do
 * turista nunca sai do aparelho: é comparada aqui, localmente.
 *
 * Quem pode aparecer: Local patrocinado (patrocinio.ativo) ou anúncio
 * avulso com destino "local", só dos níveis OURO e PRATA (vantagem do
 * nível — ver NIVEIS_ELEGIVEIS), e só se o lugar estiver aberto agora.
 */
import { estaAbertoNoHorario } from "../engine/motor-rota.js";

const NIVEIS_ELEGIVEIS = ["ouro", "prata"];
const RAIO_PADRAO_KM = 0.2; // 200 m
const ORDEM_NIVEL = { ouro: 0, prata: 1 };

function distanciaKm(a, b) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLon = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const s1 = Math.sin(dLat / 2);
  const s2 = Math.sin(dLon / 2);
  const h = s1 * s1 + Math.cos(lat1) * Math.cos(lat2) * s2 * s2;
  return R * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function posicaoValida(p) {
  return p && Number.isFinite(p.lat) && Number.isFinite(p.lng);
}

/**
 * Monta a lista de anunciantes com endereço físico.
 * @returns {Array<{id:string, origem:"local"|"patrocinador", nivel:string, nome:string, poi:object}>}
 *   um item por lugar (se o mesmo lugar tem duas fontes, fica a de nível mais alto)
 */
function montarCandidatosProximidade({ pois = [], patrocinadores = [] }) {
  const porId = new Map(pois.map((p) => [p.id, p]));
  const porLugar = new Map();

  function adicionar(candidato) {
    if (!NIVEIS_ELEGIVEIS.includes(candidato.nivel)) return;
    if (!posicaoValida(candidato.poi?.localizacao)) return;
    const existente = porLugar.get(candidato.poi.id);
    if (!existente || ORDEM_NIVEL[candidato.nivel] < ORDEM_NIVEL[existente.nivel]) {
      porLugar.set(candidato.poi.id, candidato);
    }
  }

  for (const poi of pois) {
    if (poi.patrocinio?.ativo === true) {
      adicionar({ id: poi.id, origem: "local", nivel: poi.patrocinio.nivel, nome: poi.nome, poi });
    }
  }
  for (const p of patrocinadores) {
    if (p.tipoDestino === "local" && p.poiIdDestino && porId.has(p.poiIdDestino)) {
      adicionar({ id: p.id, origem: "patrocinador", nivel: p.nivel, nome: p.nome, poi: porId.get(p.poiIdDestino) });
    }
  }
  return [...porLugar.values()];
}

/**
 * Escolhe o anunciante mais perto que vale mostrar agora, ou null.
 * Descarta: fora do raio, fechado agora, já dispensado nesta sessão, ou
 * que já é uma parada do passeio (aí o próprio card da parada já cobre).
 */
function escolherAnuncioProximo({
  candidatos = [], posicao, agoraIso, idsDispensados = [], idsDaRota = [], raioKm = RAIO_PADRAO_KM,
}) {
  if (!posicaoValida(posicao)) return null;

  const escolhidos = candidatos
    .filter((c) => !idsDispensados.includes(c.id) && !idsDaRota.includes(c.poi.id))
    .map((c) => ({ candidato: c, distanciaKm: distanciaKm(posicao, c.poi.localizacao) }))
    .filter((x) => x.distanciaKm <= raioKm)
    .filter((x) => estaAbertoNoHorario(x.candidato.poi, agoraIso, agoraIso))
    .sort((a, b) => a.distanciaKm - b.distanciaKm || ORDEM_NIVEL[a.candidato.nivel] - ORDEM_NIVEL[b.candidato.nivel]);

  return escolhidos[0] || null;
}

/** "80 m" (arredonda de 10 em 10, mínimo 10). */
function formatarDistanciaCurta(km) {
  return `${Math.max(10, Math.round(km * 100) * 10)} m`;
}

export {
  montarCandidatosProximidade, escolherAnuncioProximo, formatarDistanciaCurta,
  distanciaKm, NIVEIS_ELEGIVEIS, RAIO_PADRAO_KM,
};
