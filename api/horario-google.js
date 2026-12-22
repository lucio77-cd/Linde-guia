// api/horario-google.js
// Horário de funcionamento ao vivo, via Google Places API (New).
//
// Os termos do Google não permitem guardar esse conteúdo (só o place_id),
// então nada aqui é salvo no Firestore nem cacheado: cada visita consulta de novo.
//
// Recebe o id do LOCAL (não o place_id): nome e place_id são lidos do Firestore,
// para ninguém usar esta rota pública para consultar lugares quaisquer com a sua chave.
//
// Sem place_id cadastrado, o local é procurado pelo nome dentro de Treze Tílias
// e só é aceito se o nome bater (ver escolherLugar). Cadastrar "manual" no campo
// do admin desliga o Google para aquele local.
//
// Variável Vercel: GOOGLE_MAPS_API_KEY (habilitar "Places API (New)").

import { dentroDoLimite } from "./_limites.js";

const PROJECT_ID = process.env.FIREBASE_PROJECT_ID || "linde-guia";
const TIMEOUT_MS = 6000;
const LIMITE = { nome: "horario", maximo: 20, janelaMs: 10 * 60 * 1000 };
const CAMPOS = "businessStatus,currentOpeningHours,regularOpeningHours,attributions";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") {
    res.status(405).json({ erro: "Método não permitido" });
    return;
  }
  if (!dentroDoLimite(req, res, LIMITE)) return;

  const id = req.query?.id;
  if (typeof id !== "string" || !/^[A-Za-z0-9_-]{1,100}$/.test(id)) {
    res.status(400).json({ erro: "id inválido" });
    return;
  }
  const chave = process.env.GOOGLE_MAPS_API_KEY;
  if (!chave) {
    res.status(200).json({ disponivel: false });
    return;
  }

  try {
    const local = await lerLocal(id);
    const placeId = local && (await resolverPlaceId(local, chave));
    if (!placeId) {
      res.status(200).json({ disponivel: false });
      return;
    }

    const resposta = await fetch(
      `https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}?languageCode=pt-BR`,
      {
        headers: { "X-Goog-Api-Key": chave, "X-Goog-FieldMask": CAMPOS },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      }
    );
    if (!resposta.ok) {
      console.error("[horario-google] Places respondeu", resposta.status);
      res.status(200).json({ disponivel: false });
      return;
    }
    const resumo = resumir(await resposta.json());
    res.status(200).json({ ...resumo, placeId });
  } catch (erro) {
    console.error("[horario-google] Erro:", erro.name);
    res.status(200).json({ disponivel: false });
  }
}

async function lerLocal(id) {
  const resposta = await fetch(
    `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/pois/${id}`,
    { signal: AbortSignal.timeout(TIMEOUT_MS) }
  );
  if (!resposta.ok) return null;
  const campos = (await resposta.json()).fields || {};
  return { nome: campos.nome?.stringValue || "", placeId: (campos.google_place_id?.stringValue || "").trim() };
}

// O place_id é a única informação que os termos do Google permitem guardar.
const encontrados = new Map();

async function resolverPlaceId({ nome, placeId }, chave) {
  if (placeId) return /^[A-Za-z0-9_-]{10,300}$/.test(placeId) ? placeId : null; // "manual" cai aqui
  if (!nome) return null;
  if (encontrados.has(nome)) return encontrados.get(nome);

  const resposta = await fetch("https://places.googleapis.com/v1/places:searchText", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": chave,
      "X-Goog-FieldMask": "places.id,places.displayName",
    },
    body: JSON.stringify({
      textQuery: `${nome}, Treze Tílias, SC`,
      languageCode: "pt-BR",
      regionCode: "BR",
      pageSize: 5,
      locationRestriction: {
        rectangle: {
          low: { latitude: -27.04, longitude: -51.54 },
          high: { latitude: -26.84, longitude: -51.33 },
        },
      },
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!resposta.ok) {
    console.error("[horario-google] Busca respondeu", resposta.status);
    return null;
  }
  const achado = escolherLugar(nome, (await resposta.json()).places || []);
  if (encontrados.size > 500) encontrados.clear();
  encontrados.set(nome, achado);
  return achado;
}

const IGNORADAS = new Set(["de", "da", "do", "das", "dos", "e", "n", "sra", "nossa", "senhora", "treze", "tilias"]);
const EXTRAS_ACEITAS = new Set(["restaurante", "cafe", "cervejaria", "loja", "bar", "ltda"]);

function palavras(nome) {
  return new Set(
    nome.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase()
      .split(/[^a-z0-9]+/).filter((p) => p && !IGNORADAS.has(p))
  );
}

// Na dúvida não escolhe: horário de outro lugar é pior que o horário manual.
export function escolherLugar(nome, lugares) {
  const buscado = palavras(nome);
  if (buscado.size === 0) return null;
  const iguais = lugares.filter((lugar) => {
    const achado = palavras(lugar.displayName?.text || "");
    return [...buscado].every((p) => achado.has(p)) &&
      [...achado].every((p) => buscado.has(p) || EXTRAS_ACEITAS.has(p));
  });
  return iguais.length === 1 ? iguais[0].id : null;
}

export function resumir(lugar) {
  // currentOpeningHours cobre os próximos 7 dias (inclui feriados);
  // regularOpeningHours é a semana padrão.
  const atual = lugar.currentOpeningHours || lugar.regularOpeningHours;
  const situacao = lugar.businessStatus || null;
  const fechadoDeVez = situacao === "CLOSED_TEMPORARILY" || situacao === "CLOSED_PERMANENTLY";
  const abertoAgora = fechadoDeVez ? false : lugar.currentOpeningHours?.openNow ?? null;
  const semana = atual?.weekdayDescriptions || [];
  if (!fechadoDeVez && abertoAgora === null && semana.length === 0) return { disponivel: false };
  return {
    disponivel: true,
    situacao,
    abertoAgora,
    semana,
    atribuicoes: (lugar.attributions || []).map((a) => a.provider).filter(Boolean),
  };
}
