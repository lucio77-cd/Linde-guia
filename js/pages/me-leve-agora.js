/**
 * me-leve-agora.js — js/pages/me-leve-agora.js
 * Linde Guia — Treze Tílias
 *
 * Botão "Me leve agora" da Home: um toque, sem formulário.
 *
 *   1. Lê o GPS (uma vez; se falhar ou negar, parte do centro da cidade).
 *   2. Monta o perfil com padrões sensatos (ver engine/perfil-rapido.js).
 *   3. Gera o capítulo pelo MESMO pipeline do formulário "Criar roteiro"
 *      (engine/gerar-passeio.js): IA e tempo real opcionais, com fallback.
 *   4. Guarda o resultado e abre a tela da rota.
 *
 * Quem quiser ajustar refeições, interesses ou tempo usa "Personalizar
 * meu roteiro" (ou "Ajustar preferências" na tela da rota).
 */

import { gerarCapituloCompleto }     from "../engine/gerar-passeio.js";
import { montarPerfilRapido }        from "../engine/perfil-rapido.js";
import { buscarPoisAtivos }          from "../data/pois-data.js";
import { buscarEventosAtivosNaData } from "../data/eventos-data.js";
import { registrarRotaCriada }       from "../data/registro-data.js";
import { lerSelosDeHoje }            from "../core/selos-local.js";
import { passeioStorage }            from "../core/passeio-storage.js";

const CHAVE_CAPITULO = "linde-guia:capitulo-atual";
const DESTINO = "pages/minha-rota.html";

// GPS uma vez, precisão normal (mais rápido e gasta menos bateria). Nunca
// rejeita: qualquer falha vira null e o passeio parte do centro.
function lerPosicaoUmaVez() {
  return new Promise((resolve) => {
    if (!navigator.geolocation) { resolve(null); return; }
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => resolve(null),
      { timeout: 8000, maximumAge: 60000, enableHighAccuracy: false }
    );
  });
}

function definirStatus(el, texto, estado) {
  el.textContent = texto;
  el.hidden = !texto;
  if (estado) el.dataset.estado = estado; else delete el.dataset.estado;
}

async function levarAgora(botao, statusEl) {
  botao.disabled = true;
  definirStatus(statusEl, "Buscando sua localização...");

  try {
    const posicao = await lerPosicaoUmaVez();
    const agoraIso = new Date().toISOString();

    const { perfil, usouGps } = montarPerfilRapido({
      posicao,
      agoraIso,
      idsJaVisitados: lerSelosDeHoje().map((selo) => selo.poiId),
    });

    definirStatus(
      statusEl,
      usouGps
        ? "Montando seu passeio..."
        : "Não consegui sua localização, então vamos partir do centro de Treze Tílias. Montando seu passeio..."
    );

    const [pois, eventos] = await Promise.all([
      buscarPoisAtivos(),
      buscarEventosAtivosNaData(perfil.data),
    ]);

    const capitulo = await gerarCapituloCompleto(pois, eventos, perfil);
    passeioStorage.setItem(CHAVE_CAPITULO, JSON.stringify(capitulo));

    // Espera a gravação do analytics antes de sair da página (limite de 2 s),
    // pelo mesmo motivo do formulário: o redirect podia cancelar o addDoc.
    await Promise.race([
      registrarRotaCriada(perfil, capitulo),
      new Promise((resolve) => setTimeout(resolve, 2000)),
    ]);

    window.location.href = DESTINO;
  } catch (erro) {
    console.error("[me-leve-agora] Erro ao montar o passeio:", erro);
    definirStatus(statusEl, "Algo deu errado ao montar seu passeio. Tenta de novo?", "erro");
    botao.disabled = false;
  }
}

function iniciar() {
  const botao = document.getElementById("btn-me-leve-agora");
  const statusEl = document.getElementById("me-leve-status");
  if (!botao || !statusEl) return;
  botao.addEventListener("click", () => levarAgora(botao, statusEl));
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", iniciar);
} else {
  iniciar();
}
