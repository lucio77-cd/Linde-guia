/**
 * registro-data.js
 * Linde Guia — Treze Tílias
 *
 * Camada de ESCRITA de dados analíticos — registra eventos que depois
 * alimentam o painel admin (gráficos de rotas criadas, check-ins de
 * chegada por local, etc). Separado de pois-data.js porque é um tipo de
 * dado diferente (eventos de uso, não conteúdo turístico).
 *
 * Nunca lança erro para quem chama: se o registro falhar (rede instável,
 * etc), isso NUNCA deve impedir o turista de usar o app normalmente.
 * Falha aqui é só log no console, silenciosa para a experiência do usuário.
 */

import { db } from "../core/firebase-config.js";
import {
  collection,
  addDoc,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

import {
  iniciarNovaRotaAnalytics, obterRotaIdAtual, finalizarRotaAnalytics,
  registrarEventoPatrocinio,
} from "./metricas-patrocinio-data.js";

const COLECAO_ROTAS_CRIADAS = "rotas_criadas";
const COLECAO_CHECKINS = "checkins";

/**
 * Grava com os campos novos (rotaId/paradasIds/tipoEvento capitulo) e, se as
 * regras publicadas ainda forem as antigas (que recusam campo desconhecido),
 * tenta de novo só com os campos legados — assim o registro não se perde
 * enquanto as regras novas não forem publicadas.
 */
async function gravarComFallback(colecao, documento, camposNovos) {
  try {
    await addDoc(collection(db, colecao), documento);
  } catch (erro) {
    const legado = { ...documento };
    for (const campo of camposNovos) delete legado[campo];
    if (Object.keys(legado).length === Object.keys(documento).length) throw erro;
    await addDoc(collection(db, colecao), legado);
  }
}

// ============================================================
// REGISTRAR ROTA CRIADA — chamado quando o formulário gera uma rota
// ============================================================
async function registrarRotaCriada(perfilBusca, capitulo) {
  try {
    const rotaId = iniciarNovaRotaAnalytics();
    await gravarComFallback(COLECAO_ROTAS_CRIADAS, {
      criadoEm: serverTimestamp(),
      rotaId,
      paradasIds: capitulo.paradas.map((p) => String(p.id).slice(0, 100)).slice(0, 12),
      horarioInicioEscolhido: perfilBusca.horarioInicio,
      refeicoesDesejadas: perfilBusca.refeicoesDesejadas || [],
      interesses: perfilBusca.interesses || [],
      quantidadeParadas: capitulo.paradas.length,
      paradasNomes: capitulo.paradas.map((p) => p.nome),
      capituloVazio: !!capitulo.vazio,
    }, ["rotaId", "paradasIds"]);
  } catch (erro) {
    console.warn("[registro-data] Falha ao registrar rota criada (não afeta o usuário):", erro);
  }
}

// ============================================================
// REGISTRAR CHECK-IN — chamado quando o usuário chega de fato num local
// ============================================================
async function registrarCheckin(poi, origemDeteccao) {
  try {
    const rotaId = obterRotaIdAtual(false);
    await gravarComFallback(COLECAO_CHECKINS, {
      ...(rotaId ? { rotaId } : {}),
      poiId: poi.id || null,
      poiNome: poi.nome,
      poiCategoria: poi.categoria || null,
      checkinEm: serverTimestamp(),
      origemDeteccao, // "gps" ou "manual" — útil pra saber a confiabilidade do dado
    }, ["rotaId"]);
    if (poi.patrocinio?.ativo !== false && poi.patrocinio) {
      registrarEventoPatrocinio({ tipoEvento: "checkin", origem: "modo-rota", poiId: poi.id, nivel: poi.patrocinio.nivel || null });
    }
  } catch (erro) {
    console.warn("[registro-data] Falha ao registrar check-in (não afeta o usuário):", erro);
  }
}

// ============================================================
// REGISTRAR ROTEIRO FINALIZADO — quanto da rota foi de fato concluída
// ============================================================
async function registrarRoteiroFinalizado(rota, quantidadeParadasVisitadas) {
  try {
    const rotaId = obterRotaIdAtual(false);
    await gravarComFallback(COLECAO_ROTAS_CRIADAS, {
      criadoEm: serverTimestamp(),
      ...(rotaId ? { rotaId } : {}),
      tipoEvento: "finalizacao",
      quantidadeParadasTotal: rota.paradas.length,
      quantidadeParadasVisitadas,
    }, ["rotaId"]);
  } catch (erro) {
    console.warn("[registro-data] Falha ao registrar finalização (não afeta o usuário):", erro);
  }
}

// ============================================================
// PARADA PULADA e CAPÍTULO ADICIONAL — funil do passeio
// ============================================================
async function registrarParadaPulada(poi) {
  // O relatório é de patrocinadores: local sem patrocínio não entra.
  if (!poi?.id || !poi.patrocinio || poi.patrocinio.ativo === false) return;
  registrarEventoPatrocinio({
    tipoEvento: "parada_pulada", origem: "modo-rota", poiId: poi.id,
    nivel: poi.patrocinio?.nivel || null,
  });
}

async function registrarCapituloAdicional(capitulo) {
  try {
    const rotaId = obterRotaIdAtual(true);
    await gravarComFallback(COLECAO_ROTAS_CRIADAS, {
      criadoEm: serverTimestamp(),
      tipoEvento: "capitulo",
      rotaId,
      quantidadeParadas: capitulo?.paradas?.length || 0,
      paradasIds: (capitulo?.paradas || []).map((p) => String(p.id).slice(0, 100)).slice(0, 12),
      paradasNomes: (capitulo?.paradas || []).map((p) => p.nome),
    }, ["rotaId", "paradasIds"]);
  } catch (erro) {
    console.warn("[registro-data] Falha ao registrar capítulo:", erro);
  }
}

export {
  registrarRotaCriada, registrarCheckin, registrarRoteiroFinalizado,
  registrarParadaPulada, registrarCapituloAdicional, finalizarRotaAnalytics,
};
