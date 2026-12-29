/**
 * anuncio-proximo.js — js/pages/anuncio-proximo.js
 * Linde Guia — Treze Tílias
 *
 * Cartão "Perto de você" da tela de rota (modo em rota). Recebe a posição
 * que a tela já leu (nenhuma leitura extra de GPS), escolhe o anunciante
 * mais perto que está aberto e mostra o cartão, marcado como Publicidade.
 *
 * A posição NÃO é enviada a lugar nenhum. Só se grava, no contador de
 * anúncios, que o cartão foi visto/clicado (sem posição, sem pessoa).
 * "Agora não" esconde o anunciante pelo resto da sessão.
 */
import { buscarPoisAtivos } from "../data/pois-data.js";
import { buscarPatrocinadoresAtivos } from "../data/patrocinadores-data.js";
import { observarVisualizacao, observarClique } from "../data/anuncios-metricas-data.js";
import {
  montarCandidatosProximidade, escolherAnuncioProximo, formatarDistanciaCurta,
} from "../core/anuncios-proximidade.js";

const CHAVE_DISPENSADOS = "linde-guia:anuncios-perto-dispensados";
const MAX_DESCRICAO = 140;

let candidatosPromessa = null;

function carregarCandidatos() {
  if (!candidatosPromessa) {
    candidatosPromessa = Promise.all([buscarPoisAtivos(), buscarPatrocinadoresAtivos()])
      .then(([pois, patrocinadores]) => montarCandidatosProximidade({ pois, patrocinadores }))
      .catch((erro) => {
        console.warn("[anuncio-proximo] Não consegui carregar anunciantes:", erro);
        candidatosPromessa = null; // tenta de novo na próxima leitura de posição
        return [];
      });
  }
  return candidatosPromessa;
}

function lerDispensados() {
  try { return JSON.parse(sessionStorage.getItem(CHAVE_DISPENSADOS) || "[]"); } catch { return []; }
}
function dispensar(id) {
  try { sessionStorage.setItem(CHAVE_DISPENSADOS, JSON.stringify([...lerDispensados(), id])); } catch { /* ok */ }
}

function esconder(el) {
  el.hidden = true;
  el.textContent = "";
  delete el.dataset.anuncioId;
}

function criar(tag, classe, texto) {
  const el = document.createElement(tag);
  if (classe) el.className = classe;
  if (texto != null) el.textContent = texto;
  return el;
}

function desenhar(el, { candidato, distanciaKm }) {
  const poi = candidato.poi;
  el.textContent = "";
  el.dataset.anuncioId = candidato.id;

  el.appendChild(criar("p", "anuncio-perto__selo", "Publicidade · Perto de você"));
  el.appendChild(criar("h3", "anuncio-perto__nome", poi.nome));
  el.appendChild(criar("p", "anuncio-perto__info", `A ${formatarDistanciaCurta(distanciaKm)} de você · Aberto agora`));

  const descricao = (poi.descricaoCurta || "").trim();
  if (descricao) {
    el.appendChild(criar("p", "anuncio-perto__texto",
      descricao.length > MAX_DESCRICAO ? `${descricao.slice(0, MAX_DESCRICAO - 1).trimEnd()}…` : descricao));
  }

  const acoes = criar("div", "anuncio-perto__acoes");

  const ver = criar("a", "botao botao--secundario", "Ver detalhes");
  ver.href = `ponto.html?id=${encodeURIComponent(poi.id)}`;

  const como = criar("a", "botao botao--principal", "Como chegar");
  como.href = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${poi.nome}, Treze Tílias, SC`)}&travelmode=walking`;
  como.target = "_blank";
  como.rel = "noopener sponsored";

  const fechar = criar("button", "anuncio-perto__fechar", "Agora não");
  fechar.type = "button";
  fechar.addEventListener("click", () => { dispensar(candidato.id); esconder(el); });

  acoes.append(ver, como, fechar);
  el.appendChild(acoes);
  el.hidden = false;

  // Conta como outro anúncio ("-perto"): não mistura com o banner do mesmo anunciante.
  const ref = {
    id: `${candidato.id}-perto`,
    origem: candidato.origem,
    nome: `${candidato.nome} (perto de você)`,
    nivel: candidato.nivel,
  };
  observarVisualizacao(el, ref, "anuncio-proximo");
  observarClique(ver, ref, "anuncio-proximo");
  observarClique(como, ref, "anuncio-proximo");
}

/**
 * @param {{lat:number,lng:number}|null} posicao
 * @param {{ idsDaRota?: string[] }} opcoes ids dos lugares que já são paradas
 */
async function atualizarAnuncioProximo(posicao, { idsDaRota = [] } = {}) {
  const el = document.getElementById("card-anuncio-proximo");
  if (!el) return;

  if (!posicao) { esconder(el); return; }

  const candidatos = await carregarCandidatos();
  const escolhido = escolherAnuncioProximo({
    candidatos,
    posicao,
    agoraIso: new Date().toISOString(),
    idsDispensados: lerDispensados(),
    idsDaRota,
  });

  if (!escolhido) { esconder(el); return; }
  if (el.dataset.anuncioId === escolhido.candidato.id && !el.hidden) {
    // Mesmo anunciante: só atualiza a distância, sem redesenhar nem recontar.
    const info = el.querySelector(".anuncio-perto__info");
    if (info) info.textContent = `A ${formatarDistanciaCurta(escolhido.distanciaKm)} de você · Aberto agora`;
    return;
  }
  desenhar(el, escolhido);
}

export { atualizarAnuncioProximo };
