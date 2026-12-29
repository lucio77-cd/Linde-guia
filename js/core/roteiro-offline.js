/**
 * roteiro-offline.js — js/core/roteiro-offline.js
 * Guarda neste aparelho uma cópia das INFORMAÇÕES do roteiro atual
 * (nome, endereço, descrição curta, horário previsto de cada parada),
 * pra consultar sem sinal. Não guarda mapa nem dado ao vivo: horário de
 * funcionamento e "aberto agora" podem ter mudado — por isso a cópia
 * sempre mostra quando foi guardada (idade dos dados).
 */
const CHAVE = "linde-guia:roteiro-offline";

function resumirParada(parada) {
  return {
    id: parada.id || null,
    nome: parada.nome || "",
    endereco: parada.endereco || "",
    descricaoCurta: parada.descricaoCurta || "",
    horarioChegada: parada.horarioChegada || null,
    duracaoMediaVisitaMin: Number(parada.duracaoMediaVisitaMin) || null,
    localizacao: parada.localizacao
      ? { lat: parada.localizacao.lat, lng: parada.localizacao.lng }
      : null,
  };
}

function montarSnapshotOffline(capitulo, agora = new Date()) {
  const paradas = (capitulo?.paradas || []).map(resumirParada).filter((p) => p.nome);
  if (paradas.length === 0) return null;
  return { guardadoEm: agora.toISOString(), paradas };
}

function guardarRoteiroOffline(capitulo) {
  const snapshot = montarSnapshotOffline(capitulo);
  if (!snapshot) return null;
  try {
    localStorage.setItem(CHAVE, JSON.stringify(snapshot));
  } catch {
    return null;
  }
  return snapshot;
}

function lerRoteiroOffline() {
  try {
    const bruto = localStorage.getItem(CHAVE);
    if (!bruto) return null;
    const snapshot = JSON.parse(bruto);
    if (!snapshot?.guardadoEm || !Array.isArray(snapshot.paradas)) return null;
    return snapshot;
  } catch {
    return null;
  }
}

/** "há 5 min", "há 2 h", "ontem às 14:30" — idade dos dados guardados. */
function rotuloIdadeDados(guardadoEm, agora = new Date()) {
  const quando = new Date(guardadoEm);
  if (Number.isNaN(quando.getTime())) return "";
  const minutos = Math.max(0, Math.round((agora - quando) / 60000));
  if (minutos < 1) return "agora mesmo";
  if (minutos < 60) return `há ${minutos} min`;
  const horas = Math.round(minutos / 60);
  if (horas < 24) return `há ${horas} h`;
  return quando.toLocaleString("pt-BR", {
    day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit",
  });
}

export { montarSnapshotOffline, guardarRoteiroOffline, lerRoteiroOffline, rotuloIdadeDados };
