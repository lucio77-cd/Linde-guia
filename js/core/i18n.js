/**
 * i18n.js — js/core/i18n.js
 * Idiomas da INTERFACE: português (padrão), alemão, inglês e espanhol.
 * O conteúdo cadastrado (nomes/descrições dos locais no Firestore)
 * continua em português por enquanto — traduzir conteúdo é decisão
 * posterior; a estrutura aqui já deixa a interface pronta.
 *
 * Uso: elementos com data-i18n="chave" são traduzidos ao carregar;
 * código JS usa t("chave"). Escolha por ?lang=de|en|es|pt, guardada
 * no aparelho; sem escolha, vale o idioma do navegador se for um dos
 * quatro, senão português.
 */
const IDIOMAS = ["pt", "de", "en", "es"];
const CHAVE_IDIOMA = "linde-guia:idioma";

const TEXTOS = {
  pt: {
    "aba.inicio": "Início", "aba.explorar": "Explorar", "aba.rota": "Rota",
    "aba.mapa": "Mapa", "aba.selos": "Selos",
    "hero.eyebrow": "Roteiro personalizado · Treze Tílias, SC",
    "hero.titulo": "Uma cidade tirolesa, do jeito que dá tempo de ver.",
    "hero.subtitulo": "Um toque e a gente monta o passeio a partir de onde você está. Ou personalize do seu jeito, escolhendo refeições e interesses.",
    "hero.meLeve": "Me leve agora",
    "hero.personalizar": "Personalizar meu roteiro",
    "hero.verTudo": "Ver tudo o que tem na cidade",
    "hero.manual": "Prefere escolher os lugares você mesmo? Monte manualmente",
    "categorias.titulo": "Descubra o que te espera",
    "categorias.subtitulo": "História, cultura e sabores da nossa Áustria brasileira.",
    "explorar.titulo": "Tudo o que tem na cidade",
    "eventos.titulo": "Eventos em Treze Tílias",
    "perfil.titulo": "Meus selos",
    "idioma.rotulo": "Idioma",
    "conteudo.portugues": "Os nomes e descrições dos locais estão em português por enquanto.",
  },
  de: {
    "aba.inicio": "Start", "aba.explorar": "Entdecken", "aba.rota": "Route",
    "aba.mapa": "Karte", "aba.selos": "Stempel",
    "hero.eyebrow": "Persönliche Route · Treze Tílias, SC",
    "hero.titulo": "Eine Tiroler Stadt, so wie die Zeit es erlaubt.",
    "hero.subtitulo": "Ein Tipp und wir stellen den Rundgang ab Ihrem Standort zusammen. Oder passen Sie ihn an, mit Mahlzeiten und Interessen Ihrer Wahl.",
    "hero.meLeve": "Bring mich jetzt hin",
    "hero.personalizar": "Meine Route anpassen",
    "hero.verTudo": "Alles in der Stadt ansehen",
    "hero.manual": "Lieber selbst die Orte wählen? Manuell zusammenstellen",
    "categorias.titulo": "Entdecken Sie, was Sie erwartet",
    "categorias.subtitulo": "Geschichte, Kultur und Aromen unseres brasilianischen Österreichs.",
    "explorar.titulo": "Alles, was die Stadt bietet",
    "eventos.titulo": "Veranstaltungen in Treze Tílias",
    "perfil.titulo": "Meine Stempel",
    "idioma.rotulo": "Sprache",
    "conteudo.portugues": "Namen und Beschreibungen der Orte sind vorerst auf Portugiesisch.",
  },
  en: {
    "aba.inicio": "Home", "aba.explorar": "Explore", "aba.rota": "Route",
    "aba.mapa": "Map", "aba.selos": "Stamps",
    "hero.eyebrow": "Personalised route · Treze Tílias, SC",
    "hero.titulo": "A Tyrolean town, at whatever pace your time allows.",
    "hero.subtitulo": "One tap and we build your walk from where you are. Or personalise it your way, choosing meals and interests.",
    "hero.meLeve": "Take me now",
    "hero.personalizar": "Personalise my route",
    "hero.verTudo": "See everything in town",
    "hero.manual": "Prefer to pick the places yourself? Build it manually",
    "categorias.titulo": "Discover what awaits you",
    "categorias.subtitulo": "History, culture and flavours of our Brazilian Austria.",
    "explorar.titulo": "Everything in town",
    "eventos.titulo": "Events in Treze Tílias",
    "perfil.titulo": "My stamps",
    "idioma.rotulo": "Language",
    "conteudo.portugues": "Place names and descriptions are in Portuguese for now.",
  },
  es: {
    "aba.inicio": "Inicio", "aba.explorar": "Explorar", "aba.rota": "Ruta",
    "aba.mapa": "Mapa", "aba.selos": "Sellos",
    "hero.eyebrow": "Ruta personalizada · Treze Tílias, SC",
    "hero.titulo": "Una ciudad tirolesa, al ritmo que tu tiempo permita.",
    "hero.subtitulo": "Un toque y armamos el paseo desde donde estás. O personalízalo a tu manera, eligiendo comidas e intereses.",
    "hero.meLeve": "Llévame ahora",
    "hero.personalizar": "Personalizar mi ruta",
    "hero.verTudo": "Ver todo lo que hay en la ciudad",
    "hero.manual": "¿Prefieres elegir los lugares tú mismo? Ármala manualmente",
    "categorias.titulo": "Descubre lo que te espera",
    "categorias.subtitulo": "Historia, cultura y sabores de nuestra Austria brasileña.",
    "explorar.titulo": "Todo lo que hay en la ciudad",
    "eventos.titulo": "Eventos en Treze Tílias",
    "perfil.titulo": "Mis sellos",
    "idioma.rotulo": "Idioma",
    "conteudo.portugues": "Los nombres y descripciones de los lugares están en portugués por ahora.",
  },
};

function idiomaValido(valor) {
  const codigo = String(valor || "").toLowerCase().slice(0, 2);
  return IDIOMAS.includes(codigo) ? codigo : null;
}

function detectarIdioma({ busca = "", guardado = null, navegador = "" } = {}) {
  const daUrl = idiomaValido(new URLSearchParams(busca).get("lang"));
  return daUrl || idiomaValido(guardado) || idiomaValido(navegador) || "pt";
}

let idiomaAtualCache = null;
function idiomaAtual() {
  if (idiomaAtualCache) return idiomaAtualCache;
  let guardado = null;
  try { guardado = localStorage.getItem(CHAVE_IDIOMA); } catch { /* ok */ }
  idiomaAtualCache = detectarIdioma({
    busca: typeof location !== "undefined" ? location.search : "",
    guardado,
    navegador: typeof navigator !== "undefined" ? navigator.language : "",
  });
  // Quem chega por ?lang= continua no mesmo idioma nas próximas páginas.
  try {
    const daUrl = idiomaValido(new URLSearchParams(location.search).get("lang"));
    if (daUrl) localStorage.setItem(CHAVE_IDIOMA, daUrl);
  } catch { /* sem storage ou fora do navegador */ }
  return idiomaAtualCache;
}

function t(chave, idioma = idiomaAtual()) {
  return TEXTOS[idioma]?.[chave] || TEXTOS.pt[chave] || chave;
}

function definirIdioma(idioma) {
  const valido = idiomaValido(idioma) || "pt";
  try { localStorage.setItem(CHAVE_IDIOMA, valido); } catch { /* ok */ }
  idiomaAtualCache = valido;
  const url = new URL(location.href);
  if (valido === "pt") url.searchParams.delete("lang");
  else url.searchParams.set("lang", valido);
  location.href = url.toString();
}

function traduzirPagina() {
  const idioma = idiomaAtual();
  document.documentElement.lang = idioma === "pt" ? "pt-BR" : idioma;
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    el.textContent = t(el.dataset.i18n, idioma);
  });
  // Aviso honesto quando a interface não é português: o conteúdo ainda é.
  if (idioma !== "pt" && !document.getElementById("aviso-idioma-conteudo")) {
    const aviso = document.createElement("p");
    aviso.id = "aviso-idioma-conteudo";
    aviso.textContent = t("conteudo.portugues", idioma);
    aviso.style.cssText = "text-align:center;font-size:0.8125rem;padding:0.5rem 1rem;color:var(--tinta-suave,#4A3F38)";
    document.body.prepend(aviso);
  }
}

function montarSeletorIdioma() {
  if (document.getElementById("seletor-idioma")) return;
  const rotulos = { pt: "PT", de: "DE", en: "EN", es: "ES" };
  const caixa = document.createElement("nav");
  caixa.id = "seletor-idioma";
  caixa.setAttribute("aria-label", t("idioma.rotulo"));
  caixa.style.cssText = "display:flex;gap:0.25rem;justify-content:flex-end;padding:0.5rem 1rem 0";
  for (const idioma of IDIOMAS) {
    const botao = document.createElement("button");
    botao.type = "button";
    botao.textContent = rotulos[idioma];
    botao.setAttribute("aria-pressed", String(idioma === idiomaAtual()));
    botao.style.cssText = `border:1px solid var(--creme-escuro,#DDD4C0);background:${idioma === idiomaAtual() ? "var(--borde,#8B1A1A)" : "transparent"};color:${idioma === idiomaAtual() ? "#fff" : "inherit"};border-radius:999px;padding:0.2rem 0.6rem;font-size:0.75rem;font-weight:600;cursor:pointer`;
    botao.addEventListener("click", () => definirIdioma(idioma));
    caixa.appendChild(botao);
  }
  document.body.prepend(caixa);
}

function iniciarI18n() {
  traduzirPagina();
  montarSeletorIdioma();
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciarI18n, { once: true });
  } else {
    iniciarI18n();
  }
}

export { IDIOMAS, TEXTOS, detectarIdioma, idiomaAtual, t, definirIdioma };
