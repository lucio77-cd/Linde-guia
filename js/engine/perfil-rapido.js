/**
 * perfil-rapido.js — js/engine/perfil-rapido.js
 * Linde Guia — Treze Tílias
 *
 * Monta o PerfilBusca do botão "Me leve agora" (Home): um toque, sem
 * formulário. Usa o GPS e o horário do instante do clique e escolhe
 * padrões sensatos para o resto:
 *
 *   - Sem GPS, ou GPS a mais de RAIO_MAXIMO_RAZOAVEL_KM da cidade (quem
 *     abre o app de casa, por exemplo): parte do centro de Treze Tílias.
 *     Mesma regra do formulário "Criar roteiro".
 *   - Refeição: se o horário cai na janela de almoço ou de janta, pede essa
 *     refeição, para o passeio não sugerir um restaurante que não serve
 *     naquele horário. Fora dessas janelas, não pede nenhuma.
 *   - Sem interesses marcados e sem limite de tempo (capítulo curto de
 *     sempre). A pessoa ajusta depois em "Ajustar preferências".
 *   - Exclui só o que já foi carimbado HOJE (mesma regra do formulário).
 *
 * Função pura (sem DOM, sem GPS, sem rede) para poder ser testada no Node.
 */

import { REFEICAO_JANELAS } from "./motor-rota.js";

const CENTRO_TREZE_TILIAS = { lat: -27.0026, lng: -51.4084 };
const RAIO_MAXIMO_RAZOAVEL_KM = 15;

// Só almoço e janta são inferidos pelo horário. Café da manhã e lanche da
// tarde ficam de fora de propósito: a pessoa pode estar só passeando.
const REFEICOES_INFERIDAS = ["almoco", "janta"];

function distanciaKm(a, b) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLon = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const sinDLat = Math.sin(dLat / 2);
  const sinDLon = Math.sin(dLon / 2);
  const aH = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLon * sinDLon;
  return R * 2 * Math.atan2(Math.sqrt(aH), Math.sqrt(1 - aH));
}

function minutosDoDia(horarioIso) {
  const d = new Date(horarioIso);
  return d.getHours() * 60 + d.getMinutes();
}

function textoParaMinutos(hhmm) {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

function refeicoesDoMomento(horarioIso) {
  const agora = minutosDoDia(horarioIso);
  return REFEICOES_INFERIDAS.filter((refeicao) => {
    const janela = REFEICAO_JANELAS[refeicao];
    return janela && agora >= textoParaMinutos(janela.inicio) && agora <= textoParaMinutos(janela.fim);
  });
}

/**
 * @param {{ posicao?: {lat:number,lng:number}|null, agoraIso: string, idsJaVisitados?: string[] }} entrada
 * @returns {{ perfil: object, usouGps: boolean }}
 */
function montarPerfilRapido({ posicao, agoraIso, idsJaVisitados = [] }) {
  const gpsValido =
    posicao &&
    Number.isFinite(posicao.lat) &&
    Number.isFinite(posicao.lng) &&
    distanciaKm(posicao, CENTRO_TREZE_TILIAS) <= RAIO_MAXIMO_RAZOAVEL_KM;

  return {
    usouGps: Boolean(gpsValido),
    perfil: {
      data: agoraIso,
      horarioInicio: agoraIso,
      localizacaoPartida: gpsValido ? { lat: posicao.lat, lng: posicao.lng } : CENTRO_TREZE_TILIAS,
      interesses: [],
      refeicoesDesejadas: refeicoesDoMomento(agoraIso),
      idsExcluidos: idsJaVisitados.filter(Boolean),
      duracaoDisponivelMin: null,
    },
  };
}

export { montarPerfilRapido, refeicoesDoMomento, CENTRO_TREZE_TILIAS, RAIO_MAXIMO_RAZOAVEL_KM };
