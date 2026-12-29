/**
 * registrar-acesso.js — js/core/registrar-acesso.js
 * Linde Guia — Treze Tílias
 *
 * Registra uma visita aproximada por aparelho por dia, sem criar um
 * documento por carregamento. Não identifica pessoas: localStorage pode
 * ser apagado, navegação anônima e aparelhos diferentes contam novamente.
 *
 * Os dados anteriores à implantação desta regra continuam representando
 * carregamentos de página e não são diretamente comparáveis aos novos.
 *
 * Falhas de gravação não interrompem a navegação. A coleção e os campos
 * Firestore permanecem os mesmos: acessos_diarios/{AAAA-MM-DD}, total e
 * porHora. Nenhum registro histórico é alterado.
 */
import { db } from "./firebase-config.js";
import {
  doc, setDoc, increment,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

import { origemDaUrl, idAcessoOrigem } from "./origem-utils.js";
import { chaveDiaBrasilia, horaBrasilia } from "./data-brasilia.js";

const COLECAO_ACESSOS = "acessos_diarios";
const COLECAO_ORIGEM = "acessos_origem";
const CHAVE_ORIGEM = "linde-guia:origem-contada";
const CHAVE_LOCAL = "linde-guia:acesso-contado-em";

function jaContouHoje(dataChave) {
  try {
    return localStorage.getItem(CHAVE_LOCAL) === dataChave;
  } catch {
    return false;
  }
}

function marcarContado(dataChave) {
  try {
    localStorage.setItem(CHAVE_LOCAL, dataChave);
  } catch {
    // Sem armazenamento local, a contagem continua funcionando por carga.
  }
}

function desmarcarContado() {
  try {
    localStorage.removeItem(CHAVE_LOCAL);
  } catch {
    // Nada a desfazer.
  }
}

async function registrarAcesso() {
  let dataChave = null;
  try {
    const agora = new Date();
    dataChave = chaveDiaBrasilia(agora);
    const hora = horaBrasilia(agora);

    if (jaContouHoje(dataChave)) return;
    marcarContado(dataChave);

    const ref = doc(db, COLECAO_ACESSOS, dataChave);
    await setDoc(
      ref,
      {
        total: increment(1),
        porHora: { [hora]: increment(1) },
      },
      { merge: true }
    );
  } catch (erro) {
    if (dataChave) desmarcarContado();
    console.warn("[registrar-acesso] Falha ao registrar acesso (não afeta o usuário):", erro);
  }
}

/**
 * Conta o acesso vindo de um link com "?origem=nome" (QR code de cartaz,
 * por exemplo): 1 por aparelho, por origem, por dia. Só grava se o link
 * trouxer uma origem válida. Guarda só o contador; nada pessoal.
 */
async function registrarOrigem() {
  const origem = origemDaUrl(window.location.search);
  if (!origem) return;

  let dataChave = null;
  try {
    dataChave = chaveDiaBrasilia();

    let contadas = {};
    try { contadas = JSON.parse(localStorage.getItem(CHAVE_ORIGEM) || "{}") || {}; } catch { contadas = {}; }
    if (contadas[origem] === dataChave) return;

    await setDoc(
      doc(db, COLECAO_ORIGEM, idAcessoOrigem(origem, dataChave)),
      { origem, data: dataChave, total: increment(1) },
      { merge: true }
    );
    // Só marca como contado depois de gravar: se falhar, a próxima visita tenta de novo.
    contadas[origem] = dataChave;
    try { localStorage.setItem(CHAVE_ORIGEM, JSON.stringify(contadas)); } catch { /* ok */ }
  } catch (erro) {
    console.warn("[registrar-acesso] Falha ao registrar origem (não afeta o usuário):", erro);
  }
}

function registrarServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  // Offline das informações (não do mapa) — ver sw.js.
  navigator.serviceWorker.register("/sw.js").catch((erro) => {
    console.warn("[pwa] Service worker não registrado:", erro);
  });
}

function iniciar() {
  registrarAcesso();
  registrarOrigem();
  registrarServiceWorker();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", iniciar, { once: true });
} else {
  iniciar();
}

export { registrarAcesso, registrarOrigem };
