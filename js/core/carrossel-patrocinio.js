/**
 * carrossel-patrocinio.js — js/core/carrossel-patrocinio.js
 * Linde Guia — Treze Tílias
 *
 * Carrossel de banners patrocinados, reaproveitável em qualquer página.
 * Cada tela chama iniciarCarrosselPatrocinio() com o NÍVEL e a QUANTIDADE
 * de slots dela — o mesmo módulo serve pra Home (ouro, 2), segunda tela
 * (prata, 3) e terceira tela (bronze, 4), sem duplicar código.
 *
 * DUAS FONTES DE CANDIDATOS, MESMA DISPUTA POR NÍVEL:
 *  - Locais já cadastrados no app, com patrocinio.nivel definido no
 *    cadastro do Local (admin-locais.js) — clique leva pra ponto.html
 *    daquele local.
 *  - Anúncios avulsos, sem precisar ser um Local (admin-patrocinadores.js)
 *    — destino conforme tipoDestino escolhido no admin: nenhum (só
 *    imagem, sem clique), local (leva pro ponto.html de um Local já
 *    cadastrado), externo (link de fora) ou whatsapp (usa o número
 *    configurado na aba Configurações do admin).
 * As duas fontes competem pelos mesmos slots do mesmo nível, embaralhadas
 * juntas — nenhuma tem prioridade sobre a outra.
 *
 * HTML esperado na página que for usar:
 *   <div id="carrossel-patrocinio-ouro" class="carrossel-patrocinio" hidden>
 *     <div class="carrossel-patrocinio__trilha"></div>
 *     <div class="carrossel-patrocinio__pontos"></div>
 *   </div>
 * (troque "ouro" no id pelo nível daquela tela — passe o mesmo id como
 * primeiro argumento da função)
 *
 * Se não houver NENHUM candidato ativo daquele nível com imagem, o
 * container continua oculto — nunca mostra um carrossel vazio.
 */
import { buscarPoisAtivos } from "../data/pois-data.js";
import { buscarPatrocinadoresAtivos } from "../data/patrocinadores-data.js";
import { buscarConfiguracoes } from "../data/configuracoes-data.js";
import { observarVisualizacao, observarClique } from "../data/anuncios-metricas-data.js";
import { filtrarComImagemCarregada } from "./anuncios-utils.js";
import { imagemCarrega } from "./imagem-carrega.js";

const INTERVALO_ROTACAO_MS = 6000;

// caminhoParaPonto: ajuste conforme a página que chama esta função esteja
// dentro de pages/ (usar "ponto.html?id=") ou na raiz do site
// (usar "pages/ponto.html?id="). Default assume que a página chamadora
// está em pages/, igual ao resto do app.
async function iniciarCarrosselPatrocinio(idContainer, nivel, quantidade, caminhoParaPonto = "ponto.html?id=") {
  const container = document.getElementById(idContainer);
  if (!container) return; // página não tem esse carrossel — não faz nada

  // Imagem quebrada (404) não entra: só candidato com imagem carregada.
  const candidatos = await filtrarComImagemCarregada(
    await coletarCandidatos(nivel, caminhoParaPonto),
    imagemCarrega
  );
  if (candidatos.length === 0) return; // mantém hidden

  // Embaralha pra não ser sempre a mesma ordem/os mesmos primeiros quando
  // há mais candidatos do que slots — dá exposição igual entre quem está
  // no mesmo nível, não só "quem foi cadastrado primeiro".
  const embaralhados = embaralhar(candidatos);
  const grupos = agruparEmSlots(embaralhados, quantidade);

  montarCarrossel(container, grupos);
  container.hidden = false;
}

// Busca as duas fontes em paralelo e devolve uma lista única, já no
// formato que o carrossel entende: { nome, imagemBannerUrl, href, externo }
// href = null quando o banner não deve ser clicável (anúncio avulso sem
// linkDestino).
async function coletarCandidatos(nivel, caminhoParaPonto) {
  const [pois, patrocinadores] = await Promise.all([
    buscarPoisAtivos().catch((erro) => {
      console.warn("[carrossel-patrocinio] Não consegui carregar POIs:", erro);
      return [];
    }),
    buscarPatrocinadoresAtivos().catch((erro) => {
      console.warn("[carrossel-patrocinio] Não consegui carregar Patrocinadores:", erro);
      return [];
    }),
  ]);

  const candidatosDeLocais = pois
    .filter(
      (poi) =>
        poi.patrocinio?.ativo === true &&
        poi.patrocinio?.nivel === nivel &&
        !!poi.patrocinio?.imagemBannerUrl
    )
    .map((poi) => ({
      id: poi.id,
      origem: "local",
      nivel,
      nome: poi.nome,
      imagemBannerUrl: poi.patrocinio.imagemBannerUrl,
      href: `${caminhoParaPonto}${poi.id}`,
      externo: false,
    }));

  const candidatosAvulsos = await Promise.all(
    patrocinadores
      .filter((p) => p.nivel === nivel && !!p.imagemBannerUrl)
      .map(async (p) => ({
        id: p.id,
        origem: "patrocinador",
        nivel,
        nome: p.nome,
        imagemBannerUrl: p.imagemBannerUrl,
        href: await resolverDestinoAvulso(p, caminhoParaPonto),
        // "externo" decide se abre em nova aba (target=_blank) — link de
        // fora e WhatsApp sim, Local não (mesma navegação interna que já
        // usamos pro resto do site).
        externo: p.tipoDestino === "externo" || p.tipoDestino === "whatsapp",
      }))
  );

  return [...candidatosDeLocais, ...candidatosAvulsos];
}

// Mesma lógica de banner-patrocinado.js (resolverDestino) — mantida
// separada porque os dois arquivos têm formatos de candidato ligeiramente
// diferentes (banner único vs lista pro carrossel), mas a regra de
// negócio é idêntica: nenhum/local/externo/whatsapp.
async function resolverDestinoAvulso(patrocinador, caminhoParaPonto) {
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
        console.warn("[carrossel-patrocinio] Não consegui montar link do WhatsApp:", erro);
        return null;
      }
    }

    default: // "nenhum"
      return null;
  }
}

function embaralhar(lista) {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

// Divide a lista embaralhada em grupos do tamanho "quantidade" — cada
// grupo é uma "página" do carrossel. Se sobrar menos que "quantidade" no
// último grupo, ele fica menor mesmo (não repete candidato só pra
// preencher slot vazio).
function agruparEmSlots(lista, quantidade) {
  const grupos = [];
  for (let i = 0; i < lista.length; i += quantidade) {
    grupos.push(lista.slice(i, i + quantidade));
  }
  return grupos;
}

function montarCarrossel(container, grupos) {
  const trilha = container.querySelector(".carrossel-patrocinio__trilha");
  const pontosContainer = container.querySelector(".carrossel-patrocinio__pontos");
  trilha.innerHTML = "";
  pontosContainer.innerHTML = "";

  grupos.forEach((grupo, indiceGrupo) => {
    const paginaEl = document.createElement("div");
    paginaEl.className = "carrossel-patrocinio__pagina";
    paginaEl.hidden = indiceGrupo !== 0;

    grupo.forEach((candidato) => {
      paginaEl.appendChild(criarBannerEl(candidato));
    });

    trilha.appendChild(paginaEl);
  });

  // Só mostra os pontinhos de navegação se houver mais de 1 página —
  // com só 1 grupo, não existe "próxima" pra rotacionar.
  if (grupos.length <= 1) return;

  const paginas = Array.from(trilha.children);
  let paginaAtual = 0;

  grupos.forEach((_, indice) => {
    const ponto = document.createElement("button");
    ponto.type = "button";
    ponto.className = "carrossel-patrocinio__ponto";
    ponto.setAttribute("aria-label", `Ver grupo ${indice + 1} de patrocinadores`);
    ponto.setAttribute("aria-current", indice === 0 ? "true" : "false");
    ponto.addEventListener("click", () => irParaPagina(indice));
    pontosContainer.appendChild(ponto);
  });

  const pontos = Array.from(pontosContainer.children);

  function irParaPagina(indice) {
    paginas[paginaAtual].hidden = true;
    pontos[paginaAtual].setAttribute("aria-current", "false");
    paginaAtual = indice;
    paginas[paginaAtual].hidden = false;
    pontos[paginaAtual].setAttribute("aria-current", "true");
  }

  // Não gira com "reduzir movimento" ligado; os pontinhos continuam servindo.
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

  // Pausa só com o MOUSE em cima do carrossel (quem usa mouse está lendo ou
  // vai clicar) e com a aba escondida. No celular nunca pausa por toque, e
  // ao tirar o mouse volta a girar (antes, passar o mouse nos pontinhos
  // parava a rotação para sempre).
  let pausado = false;
  const raiz = trilha.closest(".carrossel-patrocinio") || trilha;
  raiz.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") pausado = true; });
  raiz.addEventListener("pointerleave", () => { pausado = false; });

  setInterval(() => {
    if (pausado || document.hidden) return;
    irParaPagina((paginaAtual + 1) % grupos.length);
  }, INTERVALO_ROTACAO_MS);
}

// candidato.href null = anúncio avulso sem link, banner só imagem, sem
// clique — renderiza como <div> em vez de <a>, igual ao mesmo caso em
// banner-patrocinado.js.
function criarBannerEl(candidato) {
  const clicavel = !!candidato.href;
  const wrapper = document.createElement(clicavel ? "a" : "div");
  wrapper.className = "carrossel-patrocinio__banner";

  if (clicavel) {
    wrapper.href = candidato.href;
    if (candidato.externo) {
      wrapper.target = "_blank";
      wrapper.rel = "noopener sponsored";
    }
  }

  const imagem = document.createElement("img");
  imagem.src = candidato.imagemBannerUrl;
  imagem.alt = candidato.nome;
  imagem.loading = "lazy";

  const selo = document.createElement("span");
  selo.className = "carrossel-patrocinio__selo";
  selo.textContent = "Publicidade";

  wrapper.appendChild(imagem);
  wrapper.appendChild(selo);

  // Páginas do carrossel que não estão à mostra ficam com hidden: o
  // observador só dispara quando a página aparece de fato na tela.
  observarVisualizacao(wrapper, candidato, "carrossel");
  if (clicavel) observarClique(wrapper, candidato, "carrossel");
  return wrapper;
}

export { iniciarCarrosselPatrocinio };
