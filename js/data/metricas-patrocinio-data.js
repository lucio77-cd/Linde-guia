/**
 * metricas-patrocinio-data.js — js/data/metricas-patrocinio-data.js
 * Linde Guia — Treze Tílias
 *
 * Eventos granulares e anônimos de patrocínio (coleção eventos_patrocinio):
 * impressão, clique, contato, direções, check-in e parada pulada, por
 * local/patrocinador e origem. Complementa anuncios_metricas (contador
 * mensal agregado): o granular permite funil por período no painel.
 *
 * Privacidade: nenhum dado pessoal. rotaId é aleatório, vive no
 * passeioStorage (12h, sobrevive a reload) e só liga os eventos do mesmo
 * passeio. Registros append-only; regras em data/firestore.rules.
 * Telemetria nunca bloqueia o turista: qualquer falha é só log.
 */
import { db } from "../core/firebase-config.js";
import {
  addDoc, collection, getDocs, limit, orderBy, query, serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { passeioStorage } from "../core/passeio-storage.js";

const COLECAO_EVENTOS = "eventos_patrocinio";
const CHAVE_ROTA = "linde-guia:rota-analytics-id";

const TIPOS_PERMITIDOS = [
  "impressao", "clique", "whatsapp", "instagram",
  "direcoes", "checkin", "parada_pulada",
];
const ORIGENS_PERMITIDAS = [
  "carrossel", "banner", "pagina-local", "modo-rota", "anuncio-proximo",
];
const NIVEIS_PERMITIDOS = ["ouro", "prata", "bronze"];

function criarIdAnonimo() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  const bytes = new Uint8Array(16);
  if (globalThis.crypto?.getRandomValues) globalThis.crypto.getRandomValues(bytes);
  else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function obterRotaIdAtual(criarSeAusente = false) {
  try {
    let rotaId = passeioStorage.getItem(CHAVE_ROTA);
    if (!rotaId && criarSeAusente) {
      rotaId = criarIdAnonimo();
      passeioStorage.setItem(CHAVE_ROTA, rotaId);
    }
    return rotaId || null;
  } catch {
    return null;
  }
}

function iniciarNovaRotaAnalytics() {
  const rotaId = criarIdAnonimo();
  try { passeioStorage.setItem(CHAVE_ROTA, rotaId); } catch { /* ok */ }
  return rotaId;
}

function finalizarRotaAnalytics() {
  try { passeioStorage.removeItem(CHAVE_ROTA); } catch { /* ok */ }
}

/** Valida e monta o documento do evento (sem criadoEm). null se inválido. */
function montarEventoPatrocinio({ tipoEvento, origem, poiId = null, patrocinadorId = null, rotaId = null, nivel = null } = {}) {
  if (!TIPOS_PERMITIDOS.includes(tipoEvento) || !ORIGENS_PERMITIDAS.includes(origem)) return null;
  if (!poiId && !patrocinadorId) return null;
  const evento = { tipoEvento, origem };
  if (poiId) evento.poiId = String(poiId).slice(0, 100);
  if (patrocinadorId) evento.patrocinadorId = String(patrocinadorId).slice(0, 100);
  if (rotaId) evento.rotaId = String(rotaId).slice(0, 36);
  if (nivel && NIVEIS_PERMITIDOS.includes(nivel)) evento.nivel = nivel;
  return evento;
}

async function registrarEventoPatrocinio(entrada = {}) {
  const evento = montarEventoPatrocinio({
    ...entrada,
    rotaId: entrada.rotaId === undefined ? obterRotaIdAtual(false) : entrada.rotaId,
  });
  if (!evento) return;
  try {
    await addDoc(collection(db, COLECAO_EVENTOS), { ...evento, criadoEm: serverTimestamp() });
  } catch (erro) {
    console.warn("[metricas-patrocinio] Falha ao registrar evento:", erro);
  }
}

/** Admin: eventos mais recentes (teto pra não ler a coleção inteira). */
async function buscarEventosPatrocinio(maximo = 2000) {
  const snapshot = await getDocs(
    query(collection(db, COLECAO_EVENTOS), orderBy("criadoEm", "desc"), limit(maximo))
  );
  return snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export {
  TIPOS_PERMITIDOS, ORIGENS_PERMITIDAS,
  obterRotaIdAtual, iniciarNovaRotaAnalytics, finalizarRotaAnalytics,
  montarEventoPatrocinio, registrarEventoPatrocinio, buscarEventosPatrocinio,
};
