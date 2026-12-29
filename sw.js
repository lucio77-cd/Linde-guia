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
const VERSAO = "linde-guia-v4";
const CACHE_SHELL = `${VERSAO}-shell`;
const CACHE_RUNTIME = `${VERSAO}-runtime`;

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
  "/styles/tokens.css",
  "/styles/global.css",
  "/styles/barra-abas.css",
  "/styles/responsivo.css",
];

self.addEventListener("install", (evento) => {
  evento.waitUntil(
    caches.open(CACHE_SHELL)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (evento) => {
  evento.waitUntil(
    caches.keys()
      .then((chaves) => Promise.all(
        chaves.filter((c) => !c.startsWith(VERSAO)).map((c) => caches.delete(c))
      ))
      .then(() => self.clients.claim())
  );
});

function ehEstaticoDoApp(url) {
  return /\.(?:js|css|png|jpe?g|svg|webp|webmanifest)$/.test(url.pathname);
}

self.addEventListener("fetch", (evento) => {
  const { request } = evento;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // tiles, Firebase, Google: fora
  if (url.pathname.startsWith("/api/")) return;

  // Navegação: rede primeiro (versão nova sempre que houver sinal),
  // cache como reserva offline.
  if (request.mode === "navigate") {
    evento.respondWith(
      fetch(request)
        .then((resposta) => {
          const copia = resposta.clone();
          caches.open(CACHE_RUNTIME).then((cache) => cache.put(request, copia));
          return resposta;
        })
        .catch(async () =>
          (await caches.match(request, { ignoreSearch: true })) ||
          (await caches.match("/index.html"))
        )
    );
    return;
  }

  // Estáticos do app: cache primeiro, rede atualiza por trás.
  if (ehEstaticoDoApp(url)) {
    evento.respondWith(
      caches.match(request).then((emCache) => {
        const daRede = fetch(request)
          .then((resposta) => {
            if (resposta.ok) {
              const copia = resposta.clone();
              caches.open(CACHE_RUNTIME).then((cache) => cache.put(request, copia));
            }
            return resposta;
          })
          .catch(() => emCache);
        return emCache || daRede;
      })
    );
  }
});
