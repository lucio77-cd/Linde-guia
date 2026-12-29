/**
 * barra-abas.js — js/core/barra-abas.js
 * Linde Guia — Treze Tílias
 *
 * Barra de abas fixa no rodapé, só no celular (até 720px), nas páginas
 * públicas. Quem passeia a pé usa o app com uma mão e o polegar: os
 * destinos principais ficam sempre ao alcance, em vez de escondidos num
 * menu hambúrguer (que nem existia em várias páginas).
 *
 * Abas: Início · Explorar · Rota · Mapa · Selos.
 *   - "Rota" abre a rota atual (minha-rota) se existir uma em andamento,
 *     senão abre a criação de roteiro.
 *   - A aba da página atual fica marcada (aria-current="page").
 *
 * Uso: uma linha em cada página pública, no fim do <body>:
 *   <script type="module" src="../js/core/barra-abas.js"></script>
 * e o CSS (styles/barra-abas.css) no <head>. A barra é injetada por aqui,
 * então o menu fica igual em todas as páginas e só existe num lugar.
 *
 * O cálculo das abas (montarAbas) é uma função pura, testada no Node.
 */

import { passeioStorage } from "./passeio-storage.js";
import { t } from "./i18n.js";

const CHAVE_ROTA_ATUAL = "linde-guia:capitulo-atual";

// Ícones de traço (herdam a cor do texto da aba).
const ICONES = {
  inicio: '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
  explorar: '<circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>',
  rota: '<polygon points="3 11 22 2 13 21 11 13 3 11"/>',
  mapa: '<polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"/><line x1="8" y1="2" x2="8" y2="18"/><line x1="16" y1="6" x2="16" y2="22"/>',
  selos: '<circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/>',
};

// Quais caminhos deixam cada aba "ativa". Aceita /pages/mapa.html e também
// as reescritas da Vercel (/mapa), com ou sem barra no fim.
const CASAMENTOS = {
  inicio: /^\/(index\.html)?$/,
  explorar: /(^|\/)(explorar|ponto)(\.html)?\/?$/,
  rota: /(^|\/)(roteiro|roteiro-manual|minha-rota)(\.html)?\/?$/,
  mapa: /(^|\/)mapa(\.html)?\/?$/,
  selos: /(^|\/)perfil(\.html)?\/?$/,
};

/**
 * @param {{ raiz: string, caminho: string, temRota: boolean }} entrada
 *   raiz: caminho da raiz do site terminando em "/" (ex.: "/")
 *   caminho: location.pathname da página atual
 *   temRota: existe uma rota em andamento neste aparelho
 */
function montarAbas({ raiz, caminho, temRota }) {
  const abas = [
    { id: "inicio", rotulo: t("aba.inicio"), href: `${raiz}index.html` },
    { id: "explorar", rotulo: t("aba.explorar"), href: `${raiz}pages/explorar.html` },
    {
      id: "rota",
      rotulo: t("aba.rota"),
      href: temRota ? `${raiz}pages/minha-rota.html` : `${raiz}pages/roteiro.html`,
    },
    { id: "mapa", rotulo: t("aba.mapa"), href: `${raiz}pages/mapa.html` },
    { id: "selos", rotulo: t("aba.selos"), href: `${raiz}pages/perfil.html` },
  ];

  return abas.map((aba) => ({
    ...aba,
    icone: ICONES[aba.id],
    ativa: CASAMENTOS[aba.id].test(caminho),
  }));
}

function lerSeTemRota() {
  try {
    return Boolean(passeioStorage.getItem(CHAVE_ROTA_ATUAL));
  } catch {
    return false;
  }
}

function iniciarBarraAbas() {
  if (document.querySelector(".barra-abas")) return; // já injetada

  // Este arquivo fica em js/core/: dois níveis acima é a raiz do site,
  // qualquer que seja a página que o carregou (index ou pages/*).
  const raiz = new URL("../../", import.meta.url).pathname;

  const abas = montarAbas({
    raiz,
    caminho: window.location.pathname,
    temRota: lerSeTemRota(),
  });

  const nav = document.createElement("nav");
  nav.className = "barra-abas";
  nav.setAttribute("aria-label", "Navegação por abas");
  nav.innerHTML = abas
    .map(
      (aba) => `
      <a class="barra-abas__aba" href="${aba.href}"${aba.ativa ? ' aria-current="page"' : ""}>
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${aba.icone}</svg>
        <span>${aba.rotulo}</span>
      </a>`
    )
    .join("");

  document.body.appendChild(nav);
  document.body.classList.add("tem-barra-abas");
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciarBarraAbas);
  } else {
    iniciarBarraAbas();
  }
}

export { montarAbas };
