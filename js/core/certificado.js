/**
 * certificado.js — js/core/certificado.js
 * Certificado digital ao completar os selos (passo 9): gerado no próprio
 * aparelho em canvas, compartilhável/imprimível como imagem. O passaporte
 * físico com brinde depende de patrocinador e NÃO entra aqui.
 */

function completouSelos(progresso) {
  return Boolean(
    progresso && progresso.totalLocais > 0 &&
    progresso.locaisVisitados >= progresso.totalLocais
  );
}

function textoCertificado({ nome, totalLocais, data }) {
  const dataTexto = data.toLocaleDateString("pt-BR", {
    day: "numeric", month: "long", year: "numeric",
  });
  return {
    titulo: "Certificado de explorador",
    corpo: nome
      ? `${nome} visitou todos os ${totalLocais} lugares do Linde Guia em Treze Tílias.`
      : `Visitou todos os ${totalLocais} lugares do Linde Guia em Treze Tílias.`,
    rodape: `Treze Tílias (SC), ${dataTexto} · Linde Guia`,
  };
}

/** Desenha o certificado num canvas 1200x850 e devolve o canvas. */
function desenharCertificado({ nome = "", totalLocais, data = new Date() } = {}) {
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 850;
  const ctx = canvas.getContext("2d");
  const texto = textoCertificado({ nome: nome.trim(), totalLocais, data });

  ctx.fillStyle = "#F5F0E8";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = "#8B1A1A";
  ctx.lineWidth = 10;
  ctx.strokeRect(36, 36, canvas.width - 72, canvas.height - 72);
  ctx.strokeStyle = "#C8943A";
  ctx.lineWidth = 3;
  ctx.strokeRect(58, 58, canvas.width - 116, canvas.height - 116);

  ctx.textAlign = "center";
  ctx.fillStyle = "#8B1A1A";
  ctx.font = "600 34px Georgia, serif";
  ctx.fillText("LINDE GUIA · TREZE TÍLIAS", 600, 170);

  ctx.fillStyle = "#1C1714";
  ctx.font = "700 72px Georgia, serif";
  ctx.fillText(texto.titulo, 600, 300);

  ctx.font = "400 36px Georgia, serif";
  const palavras = texto.corpo.split(" ");
  const linhas = [];
  let linha = "";
  for (const palavra of palavras) {
    if ((linha + " " + palavra).trim().length > 52) { linhas.push(linha.trim()); linha = palavra; }
    else linha += " " + palavra;
  }
  if (linha.trim()) linhas.push(linha.trim());
  linhas.forEach((l, i) => ctx.fillText(l, 600, 420 + i * 52));

  ctx.fillStyle = "#4A3F38";
  ctx.font = "400 30px Georgia, serif";
  ctx.fillText(texto.rodape, 600, 720);
  return canvas;
}

export { completouSelos, textoCertificado, desenharCertificado };
