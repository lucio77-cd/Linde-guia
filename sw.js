/**
 * sw.js — service worker do Linde Guia (PWA/offline)
 *
 * Promete offline das INFORMAÇÕES (páginas, textos, roteiro guardado),
 * NÃO do mapa: os tiles do OpenStreetMap não podem ser pré-baixados e
 * nunca entram neste cache. Também ficam fora: /api/, Firebase, Google
 * e qualquer origem externa — dado ao vivo continua ao vivo.
 *
 * Atualização: troque VERSAO a cada mudança importante do shell; o cache
 * antigo é apagado na ativação e a página nova assume sem prender versão
 * velha (navegação é network-first).
 */
const VERSAO = "linde-guia-v6";
const CACHE = VERSAO;

const SHELL = [
  "/",
  "/index.html",
  "/manifest.webmanifest",
  "/favicon.svg",
  "/icone-192.png",
  "/icone-512.png",
  "/pages/explorar.html",
  "/pages/eventos.html",
  "/pages/mapa.html",
  "/pages/minha-rota.html",
  "/pages/perfil.html",
  "/pages/ponto.html",
  "/pages/roteiro.html",
  "/pages/roteiro-manual.html",
  "/pages/privacidade.html",
  // Estilos e módulos das páginas acima (tests/passo3-pwa.test.js confere).
  "/js/core/anuncios-proximidade.js",
  "/js/core/anuncios-utils.js",
  "/js/core/audioguia.js",
  "/js/core/banner-evento.js",
  "/js/core/banner-patrocinado.js",
  "/js/core/barra-abas.js",
  "/js/core/cache-persistente.js",
  "/js/core/carrossel-patrocinio.js",
  "/js/core/certificado.js",
  "/js/core/contato-whatsapp.js",
  "/js/core/cupom-utils.js",
  "/js/core/curiosidade.js",
  "/js/core/data-brasilia.js",
  "/js/core/espaco-aberto.js",
  "/js/core/exportar-roteiro.js",
  "/js/core/favoritos-local.js",
  "/js/core/firebase-config.js",
  "/js/core/html-utils.js",
  "/js/core/i18n.js",
  "/js/core/imagem-carrega.js",
  "/js/core/link-parada.js",
  "/js/core/menu-mobile.js",
  "/js/core/origem-utils.js",
  "/js/core/passeio-storage.js",
  "/js/core/polyline-utils.js",
  "/js/core/progresso-selos.js",
  "/js/core/recompensa-selos.js",
  "/js/core/registrar-acesso.js",
  "/js/core/rotas-manuais-local.js",
  "/js/core/roteiro-offline.js",
  "/js/core/selos-local.js",
  "/js/core/utilidade-local.js",
  "/js/data/anuncios-metricas-data.js",
  "/js/data/configuracoes-data.js",
  "/js/data/eventos-data.js",
  "/js/data/historico-data.js",
  "/js/data/metricas-patrocinio-data.js",
  "/js/data/parceiros-data.js",
  "/js/data/patrocinadores-data.js",
  "/js/data/pois-data.js",
  "/js/data/registro-data.js",
  "/js/engine/caminhada-real.js",
  "/js/engine/curador-ia.js",
  "/js/engine/gerar-passeio.js",
  "/js/engine/motor-rota.js",
  "/js/engine/perfil-rapido.js",
  "/js/pages/anuncio-proximo.js",
  "/js/pages/eventos.js",
  "/js/pages/explorar.js",
  "/js/pages/formulario-roteiro.js",
  "/js/pages/mapa-rota.js",
  "/js/pages/mapa.js",
  "/js/pages/me-leve-agora.js",
  "/js/pages/modo-em-rota.js",
  "/js/pages/perfil.js",
  "/js/pages/ponto.js",
  "/js/pages/render-rota.js",
  "/js/pages/roteiro-manual.js",
  "/styles/barra-abas.css",
  "/styles/impressao.css",
  "/styles/responsivo.css",
];

// Bibliotecas de CDN com versão fixa na URL (o conteúdo não muda). Sem o
// Firebase aqui, nenhum módulo que o importa roda offline.
const BIBLIOTECAS = [
  "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js",
  "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js",
  "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js",
  "https://www.gstatic.com/firebasejs/10.12.2/firebase-analytics.js",
  "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js",
  "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css",
];

self.addEventListener("install", (evento) => {
  evento.waitUntil(
    caches.open(CACHE)
      .then(async (cache) => {
        // cache: "reload" ignora o cache HTTP, pra não instalar arquivo velho.
        await cache.addAll(SHELL.map((url) => new Request(url, { cache: "reload" })));
        // CDN fora do ar não impede a instalação.
        await Promise.allSettled(BIBLIOTECAS.map((url) => cache.add(url)));
      })
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (evento) => {
  evento.waitUntil(
    caches.keys()
      .then((chaves) => Promise.all(
        chaves.filter((c) => c !== CACHE).map((c) => caches.delete(c))
      ))
      .then(() => self.clients.claim())
  );
});

function ehEstaticoDoApp(url) {
  return /\.(?:js|css|png|jpe?g|svg|webp|webmanifest)$/.test(url.pathname);
}

async function guardar(chave, resposta) {
  const cache = await caches.open(CACHE);
  await cache.put(chave, resposta);
}

// Rede primeiro: com sinal, sempre a versão publicada (HTML e JS juntos);
// sem sinal, a última cópia.
function redePrimeiro(evento, reserva) {
  const { request } = evento;
  return fetch(request)
    .then((resposta) => {
      if (resposta.ok) evento.waitUntil(guardar(request, resposta.clone()));
      return resposta;
    })
    .catch(reserva);
}

self.addEventListener("fetch", (evento) => {
  const { request } = evento;
  if (request.method !== "GET") return;

  if (BIBLIOTECAS.includes(request.url)) {
    evento.respondWith(caches.match(request.url).then((c) => c || fetch(request)));
    return;
  }

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // tiles, dados do Firebase, Google: fora
  if (url.pathname.startsWith("/api/")) return;

  if (request.mode === "navigate") {
    evento.respondWith(redePrimeiro(evento, async () =>
      (await caches.match(request, { ignoreSearch: true })) ||
      // URL limpa (/explorar) -> arquivo pré-guardado.
      (await caches.match(`/pages${url.pathname.replace(/\/$/, "")}.html`)) ||
      (await caches.match("/index.html"))
    ));
    return;
  }

  if (ehEstaticoDoApp(url)) {
    evento.respondWith(redePrimeiro(evento, async () =>
      (await caches.match(request)) || Response.error()
    ));
  }
});
