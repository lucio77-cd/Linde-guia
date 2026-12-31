/**
 * banner-patrocinado.js
 * Linde Guia — Treze Tílias
 *
 * Banner de patrocínio pago — mesmo espírito de banner-evento.js, mas
 * pensado pra aparecer em TODAS as páginas voltadas pro turista.
 *
 * HTML esperado:
 *   <div id="banner-patrocinado" class="banner-patrocinado" hidden>
 *     <a id="banner-patrocinado__link" href="#" target="_blank" rel="noopener sponsored">
 *       <img id="banner-patrocinado__imagem" alt="" />
 *       <span class="banner-patrocinado__selo">Publicidade</span>
 *     </a>
 *   </div>
 *
 * CHAMADA (mesmo padrão de carrossel-patrocinio.js — recebe o caminho
 * certo até ponto.html, que muda conforme a página estar na raiz do site
 * ou dentro de pages/):
 *   <script type="module">
 *     import { iniciarBannerPatrocinado } from "../js/core/banner-patrocinado.js";
 *     iniciarBannerPatrocinado("ponto.html?id="); // ou "pages/ponto.html?id=" na raiz
 *   </script>
 *
 * Resolve o link de destino conforme patrocinador.tipoDestino:
 *   "nenhum"   -> sem link, só imagem
 *   "local"    -> {caminhoParaPonto}{poiIdDestino}
 *   "externo"  -> linkDestino (link de fora)
 *   "whatsapp" -> número configurado no admin (Configurações)
 *
 * Se não houver patrocinador ativo, o banner continua oculto.
 */
import { buscarPatrocinadoresAtivos } from "../data/patrocinadores-data.js";
import { ordemPonderada, filtrarComImagemCarregada } from "./anuncios-utils.js";
import { imagemCarrega } from "./imagem-carrega.js";
import { buscarConfiguracoes } from "../data/configuracoes-data.js";
import { observarVisualizacao, observarClique } from "../data/anuncios-metricas-data.js";

const INTERVALO_ROTACAO_MS = 6000;

async function iniciarBannerPatrocinado(caminhoParaPonto = "ponto.html?id=") {
  const banner = document.getElementById("banner-patrocinado");
  if (!banner) return;

  let ativos;
  try {
    ativos = (await buscarPatrocinadoresAtivos()).filter((p) => !!p.imagemBannerUrl);
  } catch (erro) {
    console.warn("[banner-patrocinado] Não consegui carregar patrocinador:", erro);
    return;
  }
  if (ativos.length === 0) return;

  // Todos os anunciantes ativos entram na rotação; ouro tende a vir antes.
  // Quem tiver imagem quebrada (404) é pulado: o banner só aparece com
  // imagem carregada de verdade; se nenhum carregar, continua oculto.
  const ordem = await filtrarComImagemCarregada(ordemPonderada(ativos), imagemCarrega);
  if (ordem.length === 0) return;

  const linkEl = document.getElementById("banner-patrocinado__link");
  const imagemEl = document.getElementById("banner-patrocinado__imagem");
  // Não definir width/height aqui: o atributo "height" vira altura fixa em CSS e
  // anula o aspect-ratio 3:1 das páginas (o banner ficava quase quadrado no celular).
  imagemEl.decoding = "async";
  imagemEl.addEventListener("error", () => { banner.hidden = true; });

  let anuncioAtual = null;
  let indice = 0;
  let pausado = false;
  let trocando = false;

  async function mostrar(patrocinador) {
    const href = await resolverDestino(patrocinador, caminhoParaPonto);

    imagemEl.src = patrocinador.imagemBannerUrl;
    imagemEl.alt = patrocinador.nome;

    if (href) {
      linkEl.href = href;
      linkEl.style.cursor = "";
      linkEl.style.pointerEvents = "";
    } else {
      linkEl.removeAttribute("href");
      linkEl.style.cursor = "default";
      linkEl.style.pointerEvents = "none";
    }

    anuncioAtual = { id: patrocinador.id, origem: "patrocinador", nome: patrocinador.nome, nivel: patrocinador.nivel };
    const primeiraVez = banner.hidden;
    banner.hidden = false;
    observarVisualizacao(banner, anuncioAtual);
    return primeiraVez;
  }

  await mostrar(ordem[0]);
  observarClique(linkEl, () => anuncioAtual); // uma vez só: lê o anúncio que está na tela

  if (ordem.length < 2) return; // um só anunciante: nada para girar
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

  // Pausa com o mouse em cima (para clicar com calma) e com a aba escondida.
  banner.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") pausado = true; });
  banner.addEventListener("pointerleave", () => { pausado = false; });

  setInterval(async () => {
    if (pausado || document.hidden || trocando) return;
    trocando = true;
    try {
      indice = (indice + 1) % ordem.length;
      await mostrar(ordem[indice]);
    } finally {
      trocando = false;
    }
  }, INTERVALO_ROTACAO_MS);
}

async function resolverDestino(patrocinador, caminhoParaPonto) {
  switch (patrocinador.tipoDestino) {
    case "local":
      return patrocinador.poiIdDestino
        ? `${caminhoParaPonto}${encodeURIComponent(patrocinador.poiIdDestino)}`
        : null;

    case "externo":
      return patrocinador.linkDestino || null;

    case "whatsapp": {
      try {
        const config = await buscarConfiguracoes();
        if (!config.whatsappNumero) return null;
        const mensagem = encodeURIComponent(
          `Olá! Vi o anúncio "${patrocinador.nome}" no Linde Guia e quero saber mais sobre patrocínio.`
        );
        return `https://wa.me/55${config.whatsappNumero}?text=${mensagem}`;
      } catch (erro) {
        console.warn("[banner-patrocinado] Não consegui montar link do WhatsApp:", erro);
        return null;
      }
    }

    default: // "nenhum"
      return null;
  }
}

export { iniciarBannerPatrocinado };
