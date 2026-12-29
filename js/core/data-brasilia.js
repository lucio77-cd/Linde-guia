/**
 * data-brasilia.js — js/core/data-brasilia.js
 * Dia/hora sempre no fuso America/Sao_Paulo, não no fuso do aparelho do
 * turista: o painel da Secretaria compara dias de Treze Tílias, e um
 * visitante com o relógio em outro fuso não pode deslocar a contagem.
 */
const FORMATADOR = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Sao_Paulo",
  year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", hourCycle: "h23",
});

function partesEmBrasilia(data = new Date()) {
  const partes = {};
  for (const p of FORMATADOR.formatToParts(data)) partes[p.type] = p.value;
  return partes;
}

/** "AAAA-MM-DD" do dia em Brasília. */
function chaveDiaBrasilia(data = new Date()) {
  const p = partesEmBrasilia(data);
  return `${p.year}-${p.month}-${p.day}`;
}

/** Hora (0–23, como string sem zero à esquerda) em Brasília. */
function horaBrasilia(data = new Date()) {
  return String(Number(partesEmBrasilia(data).hour) % 24);
}

export { chaveDiaBrasilia, horaBrasilia };
