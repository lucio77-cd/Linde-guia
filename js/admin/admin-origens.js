/**
 * admin-origens.js — js/admin/admin-origens.js
 * Linde Guia — Treze Tílias
 *
 * Card "Acessos por QR code / link" do Resumo: quantos aparelhos entraram
 * por links com "?origem=nome" (ex.: o QR do cartaz da parede), no período
 * escolhido nos chips do Resumo.
 */
import { db } from "../core/firebase-config.js";
import {
  collection, getDocs, query, where,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { somarPorOrigem } from "../core/origem-utils.js";

const CHAVE_PERIODO = "linde-guia:admin-periodo"; // mesma do Resumo
const COLECAO = "acessos_origem";

function dataChave(data) {
  return [
    data.getFullYear(),
    String(data.getMonth() + 1).padStart(2, "0"),
    String(data.getDate()).padStart(2, "0"),
  ].join("-");
}

function periodoEscolhido() {
  try {
    const salvo = localStorage.getItem(CHAVE_PERIODO);
    if (salvo === "tudo") return "tudo";
    const n = Number(salvo);
    return Number.isFinite(n) && n > 0 ? n : 30;
  } catch {
    return 30;
  }
}

async function carregarOrigens() {
  const container = document.getElementById("origens-acessos");
  if (!container) return;
  container.innerHTML = '<p class="dash-vazio">Carregando…</p>';

  try {
    const periodo = periodoEscolhido();
    let consulta = collection(db, COLECAO);
    if (periodo !== "tudo") {
      const desde = new Date();
      desde.setDate(desde.getDate() - (periodo - 1));
      consulta = query(consulta, where("data", ">=", dataChave(desde)));
    }
    const snapshot = await getDocs(consulta);
    const origens = somarPorOrigem(snapshot.docs.map((d) => d.data()));

    if (origens.length === 0) {
      container.innerHTML = '<p class="dash-vazio">Nenhum acesso por link de origem neste período.</p>';
      return;
    }

    const tabela = document.createElement("table");
    tabela.style.cssText = "width:100%;border-collapse:collapse;font-size:0.875rem;";
    tabela.innerHTML = `
      <thead><tr style="text-align:left;border-bottom:1px solid var(--creme-escuro);">
        <th style="padding:0.4rem 0.25rem;">Origem</th>
        <th style="padding:0.4rem 0.25rem;text-align:right;">Acessos</th>
        <th style="padding:0.4rem 0.25rem;text-align:right;">Último dia</th>
      </tr></thead>`;
    const corpo = document.createElement("tbody");
    origens.forEach((o) => {
      const linha = document.createElement("tr");
      linha.style.borderBottom = "1px solid var(--creme-escuro)";
      const [ano, mes, dia] = (o.ultimoDia || "").split("-");
      [o.origem, String(o.total), ano ? `${dia}/${mes}/${ano}` : "—"].forEach((texto, i) => {
        const td = document.createElement("td");
        td.style.cssText = `padding:0.4rem 0.25rem;${i > 0 ? "text-align:right;" : ""}`;
        td.textContent = texto; // textContent: a origem vem da URL
        linha.appendChild(td);
      });
      corpo.appendChild(linha);
    });
    tabela.appendChild(corpo);
    container.innerHTML = "";
    container.appendChild(tabela);
  } catch (erro) {
    console.warn("[admin-origens] Não consegui carregar:", erro);
    container.innerHTML = '<p class="dash-vazio">Não consegui carregar os acessos por origem agora.</p>';
  }
}

document.addEventListener("linde-guia:admin-autenticado", carregarOrigens);
document.getElementById("periodo-chips")?.addEventListener("click", () => setTimeout(carregarOrigens, 0));
document.getElementById("btn-atualizar-dashboard")?.addEventListener("click", carregarOrigens);
