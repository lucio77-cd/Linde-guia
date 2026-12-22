// api/buscar-lugar.js
// Só para o painel admin: procura o local no Google para vincular o place_id.
// Variável Vercel: GOOGLE_MAPS_API_KEY (habilitar "Places API (New)").

import { exigirAdmin } from "./_auth-admin.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.status(405).json({ erro: "Método não permitido" });
    return;
  }
  if (!(await exigirAdmin(req, res))) return;

  const { nome } = req.body || {};
  if (typeof nome !== "string" || !nome.trim() || nome.length > 200) {
    res.status(400).json({ erro: "Nome é obrigatório" });
    return;
  }

  try {
    const resposta = await fetch("https://places.googleapis.com/v1/places:searchText", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": process.env.GOOGLE_MAPS_API_KEY || "",
        "X-Goog-FieldMask": "places.id,places.displayName,places.formattedAddress",
      },
      body: JSON.stringify({
        textQuery: `${nome.trim()}, Treze Tílias, SC`,
        languageCode: "pt-BR",
        regionCode: "BR",
        pageSize: 5,
        locationBias: { circle: { center: { latitude: -27.0026, longitude: -51.4084 }, radius: 15000 } },
      }),
      signal: AbortSignal.timeout(6000),
    });
    const dados = await resposta.json();
    if (!resposta.ok) {
      console.error("[buscar-lugar]", resposta.status, dados.error?.message);
      res.status(502).json({ erro: `Google recusou (${dados.error?.status || resposta.status}). A Places API (New) está habilitada?` });
      return;
    }
    res.status(200).json({
      lugares: (dados.places || []).map((p) => ({
        id: p.id,
        nome: p.displayName?.text || "",
        endereco: p.formattedAddress || "",
      })),
    });
  } catch (erro) {
    console.error("[buscar-lugar] Erro:", erro.name);
    res.status(502).json({ erro: "Não consegui falar com o Google agora." });
  }
}
