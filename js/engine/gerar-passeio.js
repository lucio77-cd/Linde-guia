/**
 * gerar-passeio.js — js/engine/gerar-passeio.js
 * Linde Guia — Treze Tílias
 *
 * Pipeline que transforma um PerfilBusca em um capítulo de rota pronto
 * (IA opcional + tempo real de caminhada opcional, com fallback seguro).
 *
 * Antes vivia dentro de formulario-roteiro.js. Foi movido para cá,
 * SEM mudança de lógica, para que o botão "Me leve agora" da Home use
 * exatamente o mesmo caminho do formulário "Criar roteiro", sem
 * duplicar código.
 */

import {
  gerarCapitulo,
  gerarCapituloDeFavoritos,
  obterCandidatosViaveis,
  aplicarDeslocamentosReais,
  limiteDeParadas,
} from "./motor-rota.js";
import { curarCapituloComIA }         from "./curador-ia.js";
import { obterDeslocamentosReaisMin } from "./caminhada-real.js";
import { montarHistoricoDoUsuario }   from "../data/historico-data.js";

// ============================================================
// PIPELINE DO CAPÍTULO — IA (opcional) + tempo real (opcional), com
// fallback seguro em cada etapa. Nunca deixa o usuário sem roteiro.
// ============================================================
async function gerarCapituloCompleto(pois, eventos, perfilBusca) {
  const candidatosViaveis = obterCandidatosViaveis(pois, eventos, perfilBusca);

  if (candidatosViaveis.length === 0) {
    return gerarCapitulo(pois, eventos, perfilBusca); // devolve o capítulo vazio padrão
  }

  // --- Camada 1: curadoria por IA (opcional) ---
  let curadoria = null;
  try {
    const historico = await montarHistoricoDoUsuario();
    curadoria = await curarCapituloComIA(candidatosViaveis, perfilBusca, historico, limiteDeParadas(perfilBusca));
  } catch (erro) {
    console.warn("[formulario-roteiro] Curadoria por IA indisponível, usando o motor:", erro);
  }

  let capitulo;
  let explicacaoIA = "";

  if (curadoria) {
    capitulo = gerarCapituloDeFavoritos(candidatosViaveis, perfilBusca, curadoria.idsEscolhidos);
    explicacaoIA = curadoria.explicacao || "";
  }

  if (!curadoria || capitulo.vazio) {
    capitulo = gerarCapitulo(pois, eventos, perfilBusca); // fallback: IA indisponível ou escolha não sobreviveu
    explicacaoIA = "";
  }

  if (capitulo.vazio) {
    return capitulo; // nada a fazer, capítulo vazio não precisa de tempo real
  }

  // --- Camada 2: tempo real de caminhada (opcional) — TAMBÉM traz o
  // traçado real da rua (polyline), usado pelo mapa em minha-rota.html
  // pra desenhar o caminho de verdade em vez de linha reta.
  // obterDeslocamentosReaisMin devolve { deslocamentosMin, polyline } (ou
  // null); antes esse objeto inteiro ia pra aplicarDeslocamentosReais, que
  // espera só a lista — então o tempo real e o traçado eram sempre
  // descartados e a chamada à Directions API era paga à toa.
  const resultadoCaminhada = await obterDeslocamentosReaisMin(
    perfilBusca.localizacaoPartida,
    capitulo.paradas
  );
  const capituloFinal = aplicarDeslocamentosReais(
    capitulo.paradas,
    resultadoCaminhada?.deslocamentosMin || null,
    perfilBusca
  );

  // Se o tempo real mudou a ordem de grandeza (ex.: rua em subida) e a lista
  // encolheu por causa do tempo disponível, o traçado deixaria de bater com
  // as paradas — nesse caso fica sem traçado e o mapa usa a linha reta.
  const mesmasParadas = capituloFinal.paradas.length === capitulo.paradas.length;

  return {
    ...capituloFinal,
    explicacaoIA,
    polyline: mesmasParadas ? resultadoCaminhada?.polyline || null : null,
  };
}

export { gerarCapituloCompleto };
