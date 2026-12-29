/**
 * ponto.js
 * Linde Guia — Treze Tílias
 *
 * Lógica da página de detalhe de um local (pages/ponto.html?id=...).
 * Lê o POI pelo id na URL e desenha: horário (com "aberto agora" calculado
 * na hora), endereço + botão pro Google Maps, sobre, Instagram e WhatsApp
 * (se o local tiver), e o botão de favoritar.
 */
import { buscarPoiPorId } from "../data/pois-data.js";
import { alternarFavorito, ehFavorito } from "../core/favoritos-local.js";
import { estaAbertoNoHorario } from "../engine/motor-rota.js";
import { registrarEventoPatrocinio } from "../data/metricas-patrocinio-data.js";
import { rotulosUtilidade, linkReportarErro } from "../core/utilidade-local.js";
import { buscarConfiguracoes } from "../data/configuracoes-data.js";
import { buscarCupons, gerarResgate } from "../data/parceiros-data.js";
import { cupomUtilizavel, linkResgate } from "../core/cupom-utils.js";
import { chaveDiaBrasilia } from "../core/data-brasilia.js";
import { textoDoAudioguia, audioguiaDisponivel, criarAudioguia } from "../core/audioguia.js";

const NOMES_DIAS = {
  domingo: "Domingo", segunda: "Segunda", terca: "Terça", quarta: "Quarta",
  quinta: "Quinta", sexta: "Sexta", sabado: "Sábado",
};
const ORDEM_DIAS = ["domingo", "segunda", "terca", "quarta", "quinta", "sexta", "sabado"];

const CATEGORIAS_LABEL = {
  gastronomia: "Gastronomia", historico: "História", natureza: "Natureza",
  compras: "Compras", lazer: "Lazer", cultura: "Cultura",
};

async function iniciarPagina() {
  const id = new URLSearchParams(window.location.search).get("id");

  if (!id) {
    mostrarNaoEncontrado();
    return;
  }

  const poi = await buscarPoiPorId(id);

  if (!poi) {
    mostrarNaoEncontrado();
    return;
  }

  desenharLocal(poi);
}

document.addEventListener("DOMContentLoaded", iniciarPagina);

function mostrarNaoEncontrado() {
  document.getElementById("estado-carregando").hidden = true;
  document.getElementById("estado-nao-encontrado").hidden = false;
}

function atualizarMetaSeo(poi) {
  document.title = `${poi.nome} em Treze Tílias (SC): horário e como chegar | Linde Guia`;
  const descricao = (poi.descricaoCurta || poi.descricaoLonga ||
    `Horário de funcionamento, endereço e contato de ${poi.nome}, em Treze Tílias (SC).`).slice(0, 160);
  const definir = (seletor, atributo, valor) => {
    const el = document.querySelector(seletor);
    if (el) el.setAttribute(atributo, valor);
  };
  definir('meta[name="description"]', "content", descricao);
  definir('meta[property="og:title"]', "content", document.title);
  definir('meta[property="og:description"]', "content", descricao);
  definir('link[rel="canonical"]', "href", `${location.origin}/pages/ponto.html?id=${encodeURIComponent(poi.id)}`);

  const dados = {
    "@context": "https://schema.org",
    "@type": "TouristAttraction",
    name: poi.nome,
    description: descricao,
    url: `${location.origin}/pages/ponto.html?id=${encodeURIComponent(poi.id)}`,
    address: {
      "@type": "PostalAddress",
      ...(poi.endereco ? { streetAddress: poi.endereco } : {}),
      addressLocality: "Treze Tílias", addressRegion: "SC", addressCountry: "BR",
    },
    ...(poi.localizacao ? { geo: { "@type": "GeoCoordinates", latitude: poi.localizacao.lat, longitude: poi.localizacao.lng } } : {}),
  };
  const script = document.createElement("script");
  script.type = "application/ld+json";
  script.textContent = JSON.stringify(dados);
  document.head.appendChild(script);
}

function desenharLocal(poi) {
  atualizarMetaSeo(poi);
  document.getElementById("estado-carregando").hidden = true;
  document.getElementById("conteudo-local").hidden = false;

  document.getElementById("local-tag").textContent = CATEGORIAS_LABEL[poi.categoria] || poi.categoria || "";
  document.getElementById("local-nome").textContent = poi.nome;
  document.getElementById("local-sobre").textContent =
    poi.descricaoLonga || poi.descricaoCurta || "Sem descrição cadastrada ainda.";
  document.getElementById("local-endereco").textContent = poi.endereco || "Endereço não cadastrado ainda.";

  desenharStatusAgora(poi);
  desenharHorarios(poi);
  desenharBotaoMapa(poi);
  desenharContato(poi);
  desenharUtilidade(poi);
  desenharCupom(poi);
  desenharAudioguia(poi);
  desenharBotaoFavoritar(poi);
  atualizarComGoogle(poi);
}

// ============================================================
// "ABERTO AGORA" — mesma lógica de estaAbertoNoHorario em motor-rota.js,
// mas calculada aqui pra exibição (essa página não fala com o motor).
// ============================================================
function desenharStatusAgora(poi) {
  const el = document.getElementById("status-agora");
  const textoEl = document.getElementById("status-agora-texto");

  if (poi.statusOperacional === "em_reforma") {
    el.dataset.aberto = "false";
    textoEl.textContent = "Em reforma";
    return;
  }
  if (poi.statusOperacional === "fechado_temporariamente") {
    el.dataset.aberto = "false";
    textoEl.textContent = "Fechado temporariamente";
    return;
  }

  if (!poi.horarioFuncionamento) {
    delete el.dataset.aberto;
    textoEl.textContent = "Horário não informado";
    return;
  }

  // Mesma regra do motor de rotas (respeita pausa de almoço e virada de meia-noite).
  const agora = new Date();
  const aberto = estaAbertoNoHorario(poi, agora, agora);
  el.dataset.aberto = String(aberto);
  textoEl.textContent = aberto ? "Aberto agora" : "Fechado agora";
}

// ============================================================
// HORÁRIO AO VIVO DO GOOGLE — substitui o manual quando o local está
// encontrado no Google. Se falhar, o horário manual continua na tela.
// Status definido no admin (em reforma / fechado) sempre tem prioridade.
// ============================================================
async function atualizarComGoogle(poi) {
  if (poi.statusOperacional === "em_reforma" || poi.statusOperacional === "fechado_temporariamente") return;

  try {
    const resposta = await fetch(`/api/horario-google?id=${encodeURIComponent(poi.id)}`);
    if (!resposta.ok) return;
    const dados = await resposta.json();
    // "Como chegar" abre o cadastro do local no Google quando ele foi encontrado.
    const btn = document.getElementById("btn-como-chegar");
    if (dados.placeId && !poi.googlePlaceId) {
      btn.href += `&destination_place_id=${encodeURIComponent(dados.placeId)}`;
    }
    if (!dados.disponivel) return;
    desenharGoogle(dados);
  } catch (erro) {
    console.warn("[ponto] Horário do Google indisponível:", erro);
  }
}

function desenharGoogle(dados) {
  const el = document.getElementById("status-agora");
  const textoEl = document.getElementById("status-agora-texto");
  const fechados = { CLOSED_TEMPORARILY: "Fechado temporariamente", CLOSED_PERMANENTLY: "Fechado permanentemente" };

  if (dados.abertoAgora === null) {
    delete el.dataset.aberto;
    textoEl.textContent = "Horário não informado";
  } else {
    el.dataset.aberto = String(dados.abertoAgora);
    textoEl.textContent = fechados[dados.situacao] || (dados.abertoAgora ? "Aberto agora" : "Fechado agora");
  }

  // Sem semana no Google, mantém a lista manual.
  const container = document.getElementById("lista-horarios");
  if (dados.semana.length > 0) {
    container.innerHTML = "";
    dados.semana.forEach((texto) => container.appendChild(criarTexto("linha-horario", texto)));
  }
  const fonte = ["Fonte: Google Maps", ...dados.atribuicoes].join(" · ");
  const credito = criarTexto("linha-horario", fonte);
  credito.setAttribute("translate", "no");
  container.appendChild(credito);
}

function criarTexto(classe, texto) {
  const div = document.createElement("div");
  div.className = classe;
  div.textContent = texto;
  return div;
}

function desenharHorarios(poi) {
  const container = document.getElementById("lista-horarios");
  container.innerHTML = "";

  if (!poi.horarioFuncionamento) {
    container.innerHTML = `<p style="color:var(--tinta-suave); font-size:0.875rem;">Horário não cadastrado ainda.</p>`;
    return;
  }

  const hoje = ORDEM_DIAS[new Date().getDay()];

  ORDEM_DIAS.forEach((dia) => {
    const janela = poi.horarioFuncionamento[dia];
    const linha = document.createElement("div");
    linha.className = "linha-horario" + (dia === hoje ? " linha-horario--hoje" : "");
    const texto = !janela || janela.fechado ? "Fechado" : `${janela.abre} – ${janela.fecha}`;
    linha.innerHTML = `<span class="linha-horario__dia">${NOMES_DIAS[dia]}</span><span>${texto}</span>`;
    container.appendChild(linha);
  });
}

function registrarContatoPatrocinado(poi, tipoEvento) {
  if (!poi.patrocinio || poi.patrocinio.ativo === false) return;
  registrarEventoPatrocinio({
    tipoEvento, origem: "pagina-local", poiId: poi.id,
    nivel: poi.patrocinio.nivel || null,
  });
}

function desenharBotaoMapa(poi) {
  const btn = document.getElementById("btn-como-chegar");
  if (!poi.localizacao) {
    btn.style.display = "none";
    return;
  }
  btn.href = `https://www.google.com/maps/dir/?api=1&destination=${poi.localizacao.lat},${poi.localizacao.lng}&travelmode=walking`;
  if (poi.googlePlaceId) btn.href += `&destination_place_id=${encodeURIComponent(poi.googlePlaceId)}`;
  btn.addEventListener("click", () => registrarContatoPatrocinado(poi, "direcoes"));
}

// ============================================================
// CONTATO — WhatsApp com mensagem pronta ("vim pelo aplicativo") e
// Instagram. IMPORTANTE: o Instagram não tem um link público que já abra
// o chat com uma mensagem preenchida (diferente do WhatsApp, que tem esse
// recurso oficial via wa.me) — o botão de Instagram abre o perfil, não uma
// mensagem automática.
// ============================================================
function desenharContato(poi) {
  const secao = document.getElementById("secao-contato");
  const btnWhats = document.getElementById("btn-whatsapp");
  const btnInsta = document.getElementById("btn-instagram");

  let temAlgum = false;

  if (poi.whatsapp) {
    const numero = poi.whatsapp.replace(/\D/g, "");
    const numeroComPais = numero.startsWith("55") ? numero : `55${numero}`;
    const mensagem = encodeURIComponent(`Olá! Vim pelo aplicativo Linde Guia e queria saber mais sobre o ${poi.nome}.`);
    btnWhats.href = `https://wa.me/${numeroComPais}?text=${mensagem}`;
    btnWhats.hidden = false;
    btnWhats.addEventListener("click", () => registrarContatoPatrocinado(poi, "whatsapp"));
    temAlgum = true;
  }

  if (poi.instagram) {
    const usuario = poi.instagram.replace(/^@/, "").trim();
    btnInsta.href = `https://instagram.com/${usuario}`;
    btnInsta.hidden = false;
    btnInsta.addEventListener("click", () => registrarContatoPatrocinado(poi, "instagram"));
    temAlgum = true;
  }

  secao.hidden = !temAlgum;
}

// ============================================================
// FAVORITAR
// ============================================================
function desenharBotaoFavoritar(poi) {
  const btn = document.getElementById("btn-favoritar");
  atualizarVisualFavorito(btn, ehFavorito(poi.id));

  btn.addEventListener("click", () => {
    const agoraEhFavorito = alternarFavorito(poi);
    atualizarVisualFavorito(btn, agoraEhFavorito);
  });
}

function atualizarVisualFavorito(btn, favoritado) {
  btn.dataset.favorito = String(favoritado);
  btn.textContent = favoritado ? "♥" : "♡";
  btn.setAttribute("aria-label", favoritado ? "Remover dos salvos" : "Salvar para conhecer depois");
}

// ============================================================
// UTILIDADE + "atualizado em" + reportar erro (WhatsApp do admin)
// ============================================================
async function desenharUtilidade(poi) {
  const secao = document.getElementById("secao-utilidade");
  if (!secao) return;
  const rotulos = rotulosUtilidade(poi);
  const lista = document.getElementById("lista-utilidade");
  lista.innerHTML = "";
  for (const rotulo of rotulos) {
    const li = document.createElement("li");
    li.textContent = `✓ ${rotulo}`;
    lista.appendChild(li);
  }

  const atualizadoEl = document.getElementById("local-atualizado-em");
  if (poi.atualizadoEm) {
    const data = new Date(poi.atualizadoEm);
    if (!Number.isNaN(data.getTime())) {
      atualizadoEl.textContent = `Informações atualizadas em ${data.toLocaleDateString("pt-BR")}.`;
    }
  }

  let link = null;
  try {
    const config = await buscarConfiguracoes();
    link = linkReportarErro(config.whatsappNumero, poi.nome);
  } catch {
    link = null;
  }
  const btn = document.getElementById("btn-reportar-erro");
  if (link) {
    btn.href = link;
    btn.hidden = false;
  }

  secao.hidden = rotulos.length === 0 && !atualizadoEl.textContent && !link;
}

// ============================================================
// CUPOM DO PARCEIRO — aprovado no admin; código de uso único
// ============================================================
async function desenharCupom(poi) {
  const secao = document.getElementById("secao-cupom");
  if (!secao) return;
  let cupom = null;
  try {
    const cupons = await buscarCupons({ poiId: poi.id, status: "aprovado" });
    cupom = cupons.find((c) => cupomUtilizavel(c, chaveDiaBrasilia())) || null;
  } catch {
    cupom = null; // regras novas ainda não publicadas: seção fica escondida
  }
  if (!cupom) return;

  document.getElementById("cupom-beneficio").textContent =
    cupom.beneficio + (cupom.validade ? ` (válido até ${cupom.validade.split("-").reverse().join("/")})` : "");
  secao.hidden = false;

  document.getElementById("btn-gerar-cupom").addEventListener("click", async (evento) => {
    // currentTarget vira null depois do primeiro await: guardar antes.
    const botao = evento.currentTarget;
    botao.disabled = true;
    try {
      const codigo = await gerarResgate(cupom);
      document.getElementById("cupom-codigo").textContent = codigo;
      // QR gerado por serviço externo só com o link do código; o código
      // escrito acima funciona sem ele. Trocar por biblioteca local é
      // melhoria registrada para revisão.
      const link = linkResgate(location.origin, codigo);
      document.getElementById("cupom-qr").src =
        `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(link)}`;
      document.getElementById("cupom-resgate").hidden = false;
    } catch (erro) {
      console.warn("[ponto] Falha ao gerar cupom:", erro);
      botao.disabled = false;
      alert("Não consegui gerar o cupom agora. Tente de novo em instantes.");
    }
  });
}

// ============================================================
// AUDIOGUIA — voz do aparelho lendo a descrição cadastrada
// ============================================================
function desenharAudioguia(poi) {
  const bloco = document.getElementById("audioguia");
  const texto = textoDoAudioguia(poi);
  if (!bloco || !texto || !audioguiaDisponivel()) return;

  document.getElementById("audioguia-transcricao").textContent = texto;
  bloco.hidden = false;

  const btnOuvir = document.getElementById("btn-audioguia-ouvir");
  const btnPausar = document.getElementById("btn-audioguia-pausar");
  const btnParar = document.getElementById("btn-audioguia-parar");

  const audioguia = criarAudioguia({
    texto,
    // O conteúdo está em português; a voz acompanha o texto, não a interface.
    idioma: "pt-BR",
    aoMudarEstado(estado) {
      btnOuvir.textContent = estado === "pausado" ? "▶ Continuar" : "▶ Ouvir a descrição";
      btnOuvir.hidden = estado === "falando";
      btnPausar.hidden = estado !== "falando";
      btnParar.hidden = estado === "parado";
    },
  });

  btnOuvir.addEventListener("click", () => audioguia.ouvir());
  btnPausar.addEventListener("click", () => audioguia.pausar());
  btnParar.addEventListener("click", () => audioguia.parar());
  window.addEventListener("pagehide", () => audioguia.parar(), { once: true });
}
