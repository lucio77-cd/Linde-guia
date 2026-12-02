/**
 * eventos-form.js — js/admin/eventos-form.js
 * Linde Guia — Treze Tílias
 *
 * Funções PURAS do formulário de eventos do painel admin (testadas no
 * Node): valida o que foi digitado e monta o documento no formato que a
 * coleção "eventos" usa (snake_case, igual ao que eventos-data.js lê).
 */

const TAGS_DE_INTERESSE = ["cultura", "gastronomia", "familia", "historia", "compras", "natureza", "lazer"];

function numeroOuNulo(valor) {
  if (valor === "" || valor == null) return null;
  const n = Number(String(valor).replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

/**
 * @param {{
 *   nome:string, descricao?:string, inicio:string, fim?:string,
 *   poiId?:string|null, poiLocalizacao?:{lat:number,lng:number}|null,
 *   lat?:string, lng?:string, preco?:string, duracaoMin?:string, tags?:string[]
 * }} e  inicio/fim = valor de <input type="datetime-local"> ("2026-12-20T18:00")
 * @returns {{ erro: string } | { documento: object }}
 */
function montarDocumentoEvento(e) {
  const nome = (e.nome || "").trim();
  if (!nome) return { erro: "Informe o nome do evento." };

  if (!e.inicio) return { erro: "Informe quando o evento começa." };
  const inicio = new Date(e.inicio);
  if (Number.isNaN(inicio.getTime())) return { erro: "A data de início não é válida." };

  let fim = null;
  if (e.fim) {
    fim = new Date(e.fim);
    if (Number.isNaN(fim.getTime())) return { erro: "A data de término não é válida." };
    if (fim < inicio) return { erro: "O término não pode ser antes do início." };
  }

  let localizacao = null;
  let poiRelacionado = null;
  if (e.poiId) {
    const l = e.poiLocalizacao;
    if (!l || !Number.isFinite(l.lat) || !Number.isFinite(l.lng)) {
      return { erro: "Esse local não tem coordenadas cadastradas. Escolha outro ou informe latitude e longitude." };
    }
    localizacao = { lat: l.lat, lng: l.lng };
    poiRelacionado = e.poiId;
  } else {
    const lat = numeroOuNulo(e.lat);
    const lng = numeroOuNulo(e.lng);
    if (lat === null || lng === null) return { erro: "Escolha o local do evento ou informe latitude e longitude." };
    if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return { erro: "Latitude ou longitude fora do limite válido." };
    localizacao = { lat, lng };
  }

  const preco = numeroOuNulo(e.preco) ?? 0;
  if (preco < 0) return { erro: "O preço não pode ser negativo." };
  const duracao = numeroOuNulo(e.duracaoMin) ?? 60;
  if (duracao <= 0 || duracao > 1440) return { erro: "A duração da visita deve ser entre 1 e 1440 minutos." };

  const tags = (e.tags || []).filter((t) => TAGS_DE_INTERESSE.includes(t));

  const documento = {
    nome,
    descricao: (e.descricao || "").trim(),
    data_inicio: inicio,
    data_fim: fim, // null = sem data final
    localizacao,
    poi_relacionado: poiRelacionado,
    preco_estimado: preco,
    duracao_media_visita_min: duracao,
    tags_de_interesse: tags.length > 0 ? tags : ["cultura"],
    peso_institucional: 1,
  };
  return { documento };
}

/** Date -> valor de <input type="datetime-local"> na hora local ("2026-12-20T18:00"). */
function paraInputDatetime(data) {
  if (!(data instanceof Date) || Number.isNaN(data.getTime())) return "";
  const p = (n) => String(n).padStart(2, "0");
  return `${data.getFullYear()}-${p(data.getMonth() + 1)}-${p(data.getDate())}T${p(data.getHours())}:${p(data.getMinutes())}`;
}

/** "Em andamento", "Próximo", "Encerrado" para a lista. */
function situacaoDoEvento(dataInicio, dataFim, agora = new Date()) {
  const fim = dataFim ?? null;
  if (fim && fim < agora) return "encerrado";
  if (dataInicio && dataInicio > agora) return "proximo";
  return "em_andamento";
}

export { montarDocumentoEvento, paraInputDatetime, situacaoDoEvento, TAGS_DE_INTERESSE };
