// api/horario-google.js
// Horário de funcionamento ao vivo, via Google Places API (New).
//
// Os termos do Google não permitem guardar esse conteúdo (só o place_id),
// então nada aqui é salvo no Firestore nem cacheado: cada visita consulta de novo.
//
// Recebe o id do LOCAL (não o place_id): o place_id é lido do Firestore, para
// ninguém usar esta rota pública para consultar lugares quaisquer com a sua chave.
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
    const placeId = await lerPlaceId(id);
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
    res.status(200).json(resumir(await resposta.json()));
  } catch (erro) {
    console.error("[horario-google] Erro:", erro.name);
    res.status(200).json({ disponivel: false });
  }
}

async function lerPlaceId(id) {
  const resposta = await fetch(
    `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/pois/${id}`,
    { signal: AbortSignal.timeout(TIMEOUT_MS) }
  );
  if (!resposta.ok) return null;
  const valor = (await resposta.json()).fields?.google_place_id?.stringValue || "";
  return /^[A-Za-z0-9_-]{10,300}$/.test(valor) ? valor : null;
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
