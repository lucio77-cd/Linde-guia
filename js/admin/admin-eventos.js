/**
 * admin-eventos.js — js/admin/admin-eventos.js
 * Linde Guia — Treze Tílias
 *
 * Aba "Eventos" do painel: cadastrar, editar e apagar os eventos que
 * aparecem na página Eventos do turista e entram nos passeios (motor de
 * rotas) enquanto estiverem no ar. Grava na coleção "eventos".
 *
 * A validação e a montagem do documento estão em eventos-form.js (puras).
 */
import {
  buscarTodosEventos, criarEvento, atualizarEvento, removerEvento,
} from "../data/eventos-data.js";
import { buscarTodosPois } from "../data/pois-data.js";
import { escaparHtml } from "../core/html-utils.js";
import {
  montarDocumentoEvento, paraInputDatetime, situacaoDoEvento, TAGS_DE_INTERESSE,
} from "./eventos-form.js";

let eventosCache = [];
let poisCache = [];
let salvando = false;

const ROTULO_TAG = {
  cultura: "Cultura", gastronomia: "Gastronomia", familia: "Família",
  historia: "História", compras: "Compras", natureza: "Natureza", lazer: "Lazer",
};
const ROTULO_SITUACAO = { em_andamento: "No ar", proximo: "Próximo", encerrado: "Encerrado" };

const $ = (id) => document.getElementById(id);

function iniciar() {
  document.addEventListener("linde-guia:admin-autenticado", carregar);

  $("btn-novo-evento")?.addEventListener("click", () => abrirModal(null));
  $("btn-cancelar-evento")?.addEventListener("click", fecharModal);
  $("btn-fechar-modal-evento")?.addEventListener("click", fecharModal);
  $("form-evento")?.addEventListener("submit", salvar);
  $("btn-excluir-evento")?.addEventListener("click", excluirAtual);
  $("campo-evento-poi")?.addEventListener("change", aoMudarLocal);
  $("modal-evento")?.addEventListener("click", (e) => { if (e.target === e.currentTarget) fecharModal(); });

  const tags = $("campo-evento-tags");
  if (tags) {
    TAGS_DE_INTERESSE.forEach((tag) => {
      const rotulo = document.createElement("label");
      rotulo.className = "refeicao-check";
      const caixa = document.createElement("input");
      caixa.type = "checkbox";
      caixa.value = tag;
      rotulo.append(caixa, ` ${ROTULO_TAG[tag] || tag}`);
      tags.appendChild(rotulo);
    });
  }
}
document.addEventListener("DOMContentLoaded", iniciar);

async function carregar() {
  const lista = $("lista-eventos-admin");
  if (!lista) return;
  lista.innerHTML = '<p class="lista-vazia">Carregando...</p>';
  try {
    const [eventos, pois] = await Promise.all([
      buscarTodosEventos({ forcarAtualizacao: true }),
      buscarTodosPois({ forcarAtualizacao: false }).catch(() => []),
    ]);
    eventosCache = eventos;
    poisCache = pois;
    preencherSelectDeLocais();
    renderizarLista();
  } catch (erro) {
    console.error("[admin-eventos] Erro ao carregar:", erro);
    lista.innerHTML = '<p class="lista-vazia">Não consegui carregar os eventos agora.</p>';
  }
}

function preencherSelectDeLocais() {
  const select = $("campo-evento-poi");
  const atual = select.value;
  select.innerHTML = '<option value="">Outro lugar (informar latitude e longitude)</option>';
  [...poisCache]
    .sort((a, b) => (a.nome || "").localeCompare(b.nome || ""))
    .forEach((poi) => {
      const opcao = document.createElement("option");
      opcao.value = poi.id;
      opcao.textContent = poi.nome;
      select.appendChild(opcao);
    });
  select.value = atual;
}

function renderizarLista() {
  const lista = $("lista-eventos-admin");
  lista.innerHTML = "";

  if (eventosCache.length === 0) {
    lista.innerHTML = '<p class="lista-vazia">Nenhum evento cadastrado ainda. Toque em "Novo evento".</p>';
    return;
  }

  const agora = new Date();
  const ordem = { em_andamento: 0, proximo: 1, encerrado: 2 };
  [...eventosCache]
    .map((e) => ({ e, situacao: situacaoDoEvento(e.dataInicio, e.dataFim, agora) }))
    .sort((a, b) => ordem[a.situacao] - ordem[b.situacao] || (a.e.dataInicio?.getTime() ?? 0) - (b.e.dataInicio?.getTime() ?? 0))
    .forEach(({ e, situacao }) => lista.appendChild(criarCard(e, situacao)));
}

function formatarPeriodo(e) {
  const fmt = (d) => d.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
  if (!e.dataInicio) return "Sem data de início";
  return e.dataFim ? `${fmt(e.dataInicio)} até ${fmt(e.dataFim)}` : `A partir de ${fmt(e.dataInicio)}`;
}

function criarCard(e, situacao) {
  const card = document.createElement("article");
  card.className = "local-admin-card";
  card.dataset.id = e.id;
  const poi = poisCache.find((p) => p.id === e.poiRelacionado);

  card.innerHTML = `
    <div class="local-admin-card__topo">
      <h3 class="local-admin-card__nome">${escaparHtml(e.nome)}</h3>
      <span class="local-admin-card__status status--${situacao === "encerrado" ? "fechado_temporariamente" : "ativo"}">
        ${escaparHtml(ROTULO_SITUACAO[situacao])}
      </span>
    </div>
    <p class="local-admin-card__detalhe">${escaparHtml(formatarPeriodo(e))}${poi ? ` · ${escaparHtml(poi.nome)}` : ""}</p>
  `;
  card.addEventListener("click", () => abrirModal(e));
  return card;
}

function aoMudarLocal() {
  $("grupo-evento-coordenadas").hidden = Boolean($("campo-evento-poi").value);
}

function abrirModal(e) {
  $("erro-form-evento").hidden = true;
  $("form-evento").reset();
  preencherSelectDeLocais();

  if (e) {
    $("modal-evento__titulo").textContent = "Editar evento";
    $("campo-evento-id").value = e.id;
    $("campo-evento-nome").value = e.nome;
    $("campo-evento-descricao").value = e.descricao || "";
    $("campo-evento-inicio").value = paraInputDatetime(e.dataInicio);
    $("campo-evento-fim").value = paraInputDatetime(e.dataFim);
    $("campo-evento-poi").value = poisCache.some((p) => p.id === e.poiRelacionado) ? e.poiRelacionado : "";
    $("campo-evento-lat").value = e.localizacao ? String(e.localizacao.lat) : "";
    $("campo-evento-lng").value = e.localizacao ? String(e.localizacao.lng) : "";
    $("campo-evento-preco").value = String(e.precoEstimado ?? 0);
    $("campo-evento-duracao").value = String(e.duracaoMediaVisitaMin ?? 60);
    $("campo-evento-tags").querySelectorAll("input").forEach((c) => { c.checked = (e.tagsDeInteresse || []).includes(c.value); });
    $("btn-excluir-evento").hidden = false;
  } else {
    $("modal-evento__titulo").textContent = "Novo evento";
    $("campo-evento-id").value = "";
    $("btn-excluir-evento").hidden = true;
  }

  aoMudarLocal();
  $("modal-evento").hidden = false;
}

function fecharModal() {
  $("modal-evento").hidden = true;
}

async function salvar(evento) {
  evento.preventDefault();
  if (salvando) return;

  const erroEl = $("erro-form-evento");
  erroEl.hidden = true;

  const poiId = $("campo-evento-poi").value || null;
  const poi = poisCache.find((p) => p.id === poiId);

  const resultado = montarDocumentoEvento({
    nome: $("campo-evento-nome").value,
    descricao: $("campo-evento-descricao").value,
    inicio: $("campo-evento-inicio").value,
    fim: $("campo-evento-fim").value,
    poiId,
    poiLocalizacao: poi?.localizacao || null,
    lat: $("campo-evento-lat").value,
    lng: $("campo-evento-lng").value,
    preco: $("campo-evento-preco").value,
    duracaoMin: $("campo-evento-duracao").value,
    tags: [...$("campo-evento-tags").querySelectorAll("input:checked")].map((c) => c.value),
  });

  if (resultado.erro) {
    erroEl.textContent = resultado.erro;
    erroEl.hidden = false;
    return;
  }

  salvando = true;
  const botao = $("form-evento").querySelector('button[type="submit"]');
  botao.disabled = true;
  try {
    const id = $("campo-evento-id").value;
    if (id) await atualizarEvento(id, resultado.documento);
    else await criarEvento(resultado.documento);
    fecharModal();
    await carregar();
  } catch (erro) {
    console.error("[admin-eventos] Erro ao salvar:", erro);
    erroEl.textContent = "Não consegui salvar o evento. Confira sua conexão e se você está logado como administrador.";
    erroEl.hidden = false;
  } finally {
    salvando = false;
    botao.disabled = false;
  }
}

async function excluirAtual() {
  const id = $("campo-evento-id").value;
  if (!id) return;
  if (!window.confirm("Apagar este evento? Isso não pode ser desfeito.")) return;
  try {
    await removerEvento(id);
    fecharModal();
    await carregar();
  } catch (erro) {
    console.error("[admin-eventos] Erro ao apagar:", erro);
    const erroEl = $("erro-form-evento");
    erroEl.textContent = "Não consegui apagar o evento agora.";
    erroEl.hidden = false;
  }
}
