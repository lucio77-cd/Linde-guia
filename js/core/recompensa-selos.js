/**
 * recompensa-selos.js — js/core/recompensa-selos.js
 * Linde Guia — Treze Tílias
 *
 * Momento de recompensa ao tocar em "Cheguei": um carimbo animado, o
 * progresso do passaporte e (quando já souber) a próxima parada. Antes o
 * selo era gravado em silêncio e o turista não percebia que ganhou algo.
 *
 * Só desenha e devolve um controle; quem decide QUANDO mostrar e QUAIS
 * números passar é modo-em-rota.js. O estilo fica em styles/recompensa.css,
 * carregado por este próprio módulo (a página não precisa de <link>).
 */

import { escaparHtml } from "./html-utils.js";

let cssCarregado = false;

function carregarCss() {
  if (cssCarregado || typeof document === "undefined") return;
  cssCarregado = true;
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = new URL("../../styles/recompensa.css", import.meta.url).href;
  document.head.appendChild(link);
}

function textoSelos(n) {
  return `${n} ${n === 1 ? "selo" : "selos"} no seu passaporte`;
}

function montarProgresso(progresso, categoria) {
  if (!progresso) return "";

  const linhas = [`<p class="recompensa__total">${escaparHtml(textoSelos(progresso.totalSelos))}</p>`];

  const dacategoria = (progresso.porCategoria || []).find((c) => c.categoria === categoria);
  if (dacategoria && dacategoria.total > 0) {
    const pct = Math.min(100, Math.round((dacategoria.visitados / dacategoria.total) * 100));
    linhas.push(`
      <div class="recompensa__categoria">
        <div class="recompensa__categoria-topo">
          <span>${escaparHtml(dacategoria.rotulo)}</span>
          <span>${dacategoria.visitados} de ${dacategoria.total}</span>
        </div>
        <div class="recompensa__barra" role="progressbar" aria-valuemin="0" aria-valuemax="${dacategoria.total}" aria-valuenow="${dacategoria.visitados}" aria-label="Progresso em ${escaparHtml(dacategoria.rotulo)}">
          <div class="recompensa__barra-preenchida" style="width:${pct}%"></div>
        </div>
      </div>`);
  }
  return linhas.join("");
}

/**
 * @param {{ parada: {nome: string, categoria?: string}, novo: boolean, progresso?: object|null }} opcoes
 * @returns {{ definirProxima: (texto: string|null) => void, fechar: () => void }}
 */
function mostrarRecompensa({ parada, novo, progresso }) {
  carregarCss();

  const elementoFocoAnterior = document.activeElement;

  const fundo = document.createElement("div");
  fundo.className = "recompensa";
  fundo.setAttribute("role", "dialog");
  fundo.setAttribute("aria-modal", "true");
  fundo.setAttribute("aria-labelledby", "recompensa-titulo");

  fundo.innerHTML = `
    <div class="recompensa__cartao">
      <div class="recompensa__carimbo" aria-hidden="true">
        <svg viewBox="0 0 120 120" width="112" height="112" fill="none">
          <circle cx="60" cy="60" r="54" stroke="currentColor" stroke-width="3"/>
          <circle cx="60" cy="60" r="46" stroke="currentColor" stroke-width="1.5" stroke-dasharray="3 4"/>
          <g transform="translate(60 52)" fill="currentColor">
            <ellipse cx="0" cy="-14" rx="4" ry="11"/>
            <ellipse cx="0" cy="-14" rx="4" ry="11" transform="rotate(60)"/>
            <ellipse cx="0" cy="-14" rx="4" ry="11" transform="rotate(120)"/>
            <ellipse cx="0" cy="-14" rx="4" ry="11" transform="rotate(180)"/>
            <ellipse cx="0" cy="-14" rx="4" ry="11" transform="rotate(240)"/>
            <ellipse cx="0" cy="-14" rx="4" ry="11" transform="rotate(300)"/>
            <circle r="5" fill="#FDFAF6"/>
          </g>
          <text x="60" y="94" text-anchor="middle" font-size="9" font-weight="700" letter-spacing="2" fill="currentColor" font-family="Inter, system-ui, sans-serif">TREZE TÍLIAS</text>
        </svg>
      </div>
      <h2 id="recompensa-titulo" class="recompensa__titulo">${novo ? "Selo conquistado!" : "Você já tinha este selo hoje"}</h2>
      <p class="recompensa__lugar">${escaparHtml(parada.nome)}</p>
      <div class="recompensa__progresso">${montarProgresso(progresso, parada.categoria)}</div>
      <p class="recompensa__proxima" hidden></p>
      <button type="button" class="botao botao--principal botao--grande recompensa__continuar">Continuar</button>
    </div>
  `;

  document.body.appendChild(fundo);
  document.body.classList.add("recompensa-aberta");

  const botao = fundo.querySelector(".recompensa__continuar");
  const proximaEl = fundo.querySelector(".recompensa__proxima");

  function fechar() {
    if (!fundo.isConnected) return;
    document.removeEventListener("keydown", aoTeclar);
    fundo.remove();
    document.body.classList.remove("recompensa-aberta");
    if (elementoFocoAnterior && typeof elementoFocoAnterior.focus === "function") {
      elementoFocoAnterior.focus();
    }
  }

  function aoTeclar(evento) {
    if (evento.key === "Escape") fechar();
  }

  botao.addEventListener("click", fechar);
  fundo.addEventListener("click", (evento) => {
    if (evento.target === fundo) fechar();
  });
  document.addEventListener("keydown", aoTeclar);

  if (novo && typeof navigator.vibrate === "function") {
    try { navigator.vibrate(30); } catch { /* sem vibração: tudo bem */ }
  }

  botao.focus();

  return {
    // A próxima parada só é conhecida depois que a rota é recalculada
    // (pode levar alguns segundos por causa do GPS); entra aqui quando chegar.
    definirProxima(texto) {
      if (!fundo.isConnected) return;
      proximaEl.textContent = texto || "";
      proximaEl.hidden = !texto;
    },
    fechar,
  };
}

export { mostrarRecompensa };
