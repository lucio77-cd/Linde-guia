/**
 * anuncios-metricas-data.js — js/data/anuncios-metricas-data.js
 * Linde Guia — Treze Tílias
 *
 * Contagem de visualizações e cliques dos anúncios (banner e carrosséis),
 * para mostrar ao anunciante o resultado do que ele paga.
 *
 * Coleção "anuncios_metricas": um documento por anúncio por mês, ID
 *   {origem}_{anuncioId}_{AAAA-MM}   (ver anuncios-utils.js)
 * com { anuncioId, origem, nome, nivel, mes, impressoes, cliques }.
 * O turista (sem login) só consegue SOMAR 1 por escrita; só o admin lê.
 * Regras em data/firestore.rules.
 *
 * Privacidade: nada pessoal é gravado — só contadores.
 * Nunca atrapalha a página: qualquer erro é ignorado.
 */
import { db } from "../core/firebase-config.js";
import {
  doc, setDoc, increment, collection, getDocs, query, where,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { idDocumentoMetrica, mesDe } from "../core/anuncios-utils.js";
import { registrarEventoPatrocinio } from "./metricas-patrocinio-data.js";

const COLECAO = "anuncios_metricas";
const CHAVE_SESSAO = "linde-guia:anuncios-vistos";
const ESPERA_MAXIMA_CLIQUE_MS = 400;

/**
 * @typedef {{ id: string, origem: "patrocinador"|"local", nome: string, nivel?: string|null }} AnuncioRef
 */

async function somarContador(anuncio, campo) {
  if (!anuncio?.id || !anuncio?.origem) return;
  try {
    const mes = mesDe();
    // Mesmo ID "limpo" no campo e no nome do documento: a regra do Firestore confere os dois.
    const idLimpo = String(anuncio.id).replace(/[^A-Za-z0-9_-]/g, "").slice(0, 100);
    if (!idLimpo) return;
    const ref = doc(db, COLECAO, idDocumentoMetrica(anuncio.origem, idLimpo, mes));
    await setDoc(
      ref,
      {
        anuncioId: idLimpo,
        origem: anuncio.origem,
        nome: String(anuncio.nome || "").slice(0, 200),
        nivel: anuncio.nivel || null,
        mes,
        [campo]: increment(1),
      },
      { merge: true }
    );
  } catch (erro) {
    console.warn("[anuncios-metricas] Não consegui registrar", campo, erro);
  }
}

function jaContouNestaSessao(chave) {
  try {
    const vistos = JSON.parse(sessionStorage.getItem(CHAVE_SESSAO) || "[]");
    if (vistos.includes(chave)) return true;
    vistos.push(chave);
    sessionStorage.setItem(CHAVE_SESSAO, JSON.stringify(vistos.slice(-200)));
  } catch {
    /* sem sessionStorage: conta mesmo assim */
  }
  return false;
}

/** Conta 1 visualização por anúncio por sessão, quando ≥50% dele aparece na tela. */
function emitirEventoGranular(anuncio, tipoEvento, colocacao) {
  registrarEventoPatrocinio({
    tipoEvento,
    origem: colocacao,
    poiId: anuncio.origem === "local" ? anuncio.id : null,
    patrocinadorId: anuncio.origem === "patrocinador" ? anuncio.id : null,
    nivel: anuncio.nivel || null,
  });
}

function observarVisualizacao(elemento, anuncio, colocacao = "banner") {
  if (!elemento || !anuncio?.id) return;
  const contar = () => {
    if (!jaContouNestaSessao(`${anuncio.origem}_${anuncio.id}`)) {
      somarContador(anuncio, "impressoes");
      emitirEventoGranular(anuncio, "impressao", colocacao);
    }
  };
  if (typeof IntersectionObserver === "undefined") { contar(); return; }

  const observador = new IntersectionObserver((entradas) => {
    if (entradas.some((e) => e.isIntersecting && e.intersectionRatio >= 0.5)) {
      observador.disconnect();
      contar();
    }
  }, { threshold: 0.5 });
  observador.observe(elemento);
}

/**
 * Liga a contagem de clique a um <a>. Em link que abre na mesma aba
 * (Local dentro do app), espera até 400 ms a gravação terminar antes de
 * navegar, senão o navegador cancelaria o envio.
 */
function observarClique(link, anuncioOuFuncao, colocacao = "banner") {
  if (!link || !anuncioOuFuncao) return;
  link.addEventListener("click", (evento) => {
    // Função: banner que gira, o anúncio atual muda com o tempo.
    const anuncio = typeof anuncioOuFuncao === "function" ? anuncioOuFuncao() : anuncioOuFuncao;
    if (!anuncio?.id) return;
    const registro = somarContador(anuncio, "cliques");
    emitirEventoGranular(anuncio, "clique", colocacao);
    const novaAba = link.target === "_blank" || evento.ctrlKey || evento.metaKey || evento.shiftKey || evento.button === 1;
    if (novaAba || !link.href) return;

    evento.preventDefault();
    Promise.race([registro, new Promise((r) => setTimeout(r, ESPERA_MAXIMA_CLIQUE_MS))])
      .finally(() => { window.location.href = link.href; });
  });
}

/** Admin: contadores de um mês (padrão: o atual). */
async function buscarMetricasDoMes(mes = mesDe()) {
  const snapshot = await getDocs(query(collection(db, COLECAO), where("mes", "==", mes)));
  return snapshot.docs.map((d) => {
    const dados = d.data();
    return {
      anuncioId: dados.anuncioId,
      origem: dados.origem,
      nome: dados.nome || "",
      nivel: dados.nivel || null,
      impressoes: dados.impressoes || 0,
      cliques: dados.cliques || 0,
    };
  });
}

export { observarVisualizacao, observarClique, buscarMetricasDoMes };
