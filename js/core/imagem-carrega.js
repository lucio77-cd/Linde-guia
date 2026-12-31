/**
 * imagem-carrega.js — js/core/imagem-carrega.js
 * Pré-carrega uma imagem e resolve true só se ela carregar de verdade.
 * Usado pelos banners de patrocínio: imagem quebrada (404) não aparece.
 */
function imagemCarrega(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(true);
    img.onerror = () => resolve(false);
    img.src = url;
  });
}

export { imagemCarrega };
