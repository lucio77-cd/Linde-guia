/**
 * admin-parceiros.js — aba "Parceiros" do painel.
 * Ativa/suspende o portal de cada local, cria o acesso do parceiro
 * (e-mail + senha temporária definidos pelo admin, via app secundário
 * do Firebase pra não derrubar a sessão do admin) e modera a fila de
 * propostas de edição e cupons. Nada disso funciona antes de publicar
 * as regras novas do Firestore.
 */
import { buscarTodosPois } from "../data/pois-data.js";
import {
  buscarTodosPortaisParceiros, definirAtivacaoPortal, criarVinculoParceiro,
  buscarPropostas, revisarProposta, buscarCupons, revisarCupom,
} from "../data/parceiros-data.js";
import { escaparHtml } from "../core/html-utils.js";
import { app } from "../core/firebase-config.js";
import { initializeApp, deleteApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth, createUserWithEmailAndPassword, signOut,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

let locais = [];
let portaisPorPoi = new Map();
let carregando = false;

function iniciar() {
  document.addEventListener("linde-guia:admin-autenticado", carregar);
  document.querySelector('[data-aba="aba-parceiros"]')?.addEventListener("click", () => {
    if (!carregando && locais.length === 0) carregar();
  });
  document.getElementById("form-acesso-parceiro")?.addEventListener("submit", criarAcesso);
}

function status(texto, erro = false) {
  const el = document.getElementById("status-portais-parceiros");
  if (!el) return;
  el.textContent = texto;
  el.dataset.tipo = erro ? "erro" : "";
}

async function carregar() {
  if (carregando) return;
  carregando = true;
  try {
    const [pois, portais] = await Promise.all([
      buscarTodosPois({ forcarAtualizacao: true }),
      // Sem .catch: falha aqui precisa aparecer, não virar "não ativado".
      buscarTodosPortaisParceiros(),
    ]);
    locais = pois.slice().sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
    portaisPorPoi = new Map(portais.map((portal) => [portal.poiId || portal.id, portal]));
    renderizarLocais();
    preencherSelectAcesso();
    await renderizarFilas();
  } catch (erro) {
    console.error("[admin-parceiros] Falha ao carregar:", erro);
    status("Não foi possível carregar os parceiros. As regras novas do Firestore já foram publicadas?", true);
  } finally {
    carregando = false;
  }
}

function renderizarLocais() {
  const lista = document.getElementById("lista-portais-parceiros");
  if (!lista) return;
  lista.innerHTML = locais.map((poi) => {
    const portal = portaisPorPoi.get(poi.id);
    const ativo = portal?.ativo === true;
    return `<li class="rank-item">
      <span class="rank-item__nome">${escaparHtml(poi.nome)}</span>
      <span class="rank-item__nums">${ativo ? "Portal ativo" : "Portal não ativado"}</span>
      <button type="button" class="btn btn--secundario btn--mini" data-alternar-portal="${escaparHtml(poi.id)}">
        ${ativo ? "Suspender" : "Ativar"}
      </button>
    </li>`;
  }).join("") || '<li class="lista-vazia">Nenhum local cadastrado.</li>';

  lista.querySelectorAll("[data-alternar-portal]").forEach((botao) => {
    botao.addEventListener("click", async () => {
      const poiId = botao.dataset.alternarPortal;
      const atual = portaisPorPoi.get(poiId) || null;
      botao.disabled = true;
      try {
        const salvo = await definirAtivacaoPortal(poiId, !(atual?.ativo === true), atual);
        portaisPorPoi.set(poiId, salvo);
        renderizarLocais();
        status(salvo.ativo ? "Portal ativado." : "Portal suspenso — o parceiro perde o acesso na hora.");
      } catch (erro) {
        console.error("[admin-parceiros] Falha ao alternar portal:", erro);
        status("Não consegui salvar. As regras novas do Firestore já foram publicadas?", true);
        botao.disabled = false;
      }
    });
  });
}

function preencherSelectAcesso() {
  const select = document.getElementById("campo-acesso-local");
  if (!select) return;
  select.innerHTML = locais
    .map((poi) => `<option value="${escaparHtml(poi.id)}">${escaparHtml(poi.nome)}</option>`)
    .join("");
}

async function criarAcesso(evento) {
  evento.preventDefault();
  const poiId = document.getElementById("campo-acesso-local").value;
  const email = document.getElementById("campo-acesso-email").value.trim();
  const senha = document.getElementById("campo-acesso-senha").value;
  const uidExistente = document.getElementById("campo-acesso-uid").value.trim();
  if (!poiId || !email || (!uidExistente && senha.length < 6)) {
    status("Escolha o local, informe o e-mail e uma senha temporária (6+ caracteres) ou o UID de uma conta já criada.", true);
    return;
  }
  // Conta criada no Console do Firebase (cadastro público desligado, como
  // pede o README): só grava o vínculo.
  if (uidExistente) {
    try {
      await vincular(uidExistente, poiId, email);
      status(`Conta vinculada: ${email}.`);
      evento.target.reset();
      preencherSelectAcesso();
    } catch (erro) {
      console.error("[admin-parceiros] Falha ao vincular:", erro);
      status(`Não consegui vincular: ${erro.code || erro.message}`, true);
    }
    return;
  }
  // App secundário: criar a conta do parceiro sem trocar a sessão do admin.
  const appSecundario = initializeApp(app.options, `parceiro-${Date.now()}`);
  try {
    const authSecundario = getAuth(appSecundario);
    const credencial = await createUserWithEmailAndPassword(authSecundario, email, senha);
    await vincular(credencial.user.uid, poiId, email);
    await signOut(authSecundario).catch(() => {});
    status(`Acesso criado para ${email}. Passe a senha temporária ao parceiro por um canal seguro e peça para trocar no primeiro acesso.`);
    evento.target.reset();
    preencherSelectAcesso();
  } catch (erro) {
    console.error("[admin-parceiros] Falha ao criar acesso:", erro);
    status(erro.code === "auth/admin-restricted-operation"
      ? "O cadastro público está desligado no Firebase (correto). Crie a conta em Authentication → Add user e cole o UID no campo acima."
      : `Não consegui criar o acesso: ${erro.code || erro.message}`, true);
  } finally {
    await deleteApp(appSecundario).catch(() => {});
  }
}

async function vincular(uid, poiId, email) {
  await criarVinculoParceiro(uid, poiId, email);
  const atual = portaisPorPoi.get(poiId) || null;
  if (atual?.ativo !== true) {
    portaisPorPoi.set(poiId, await definirAtivacaoPortal(poiId, true, atual));
    renderizarLocais();
  }
}

async function renderizarFilas() {
  const nomeDoLocal = (poiId) => locais.find((p) => p.id === poiId)?.nome || poiId;
  const [propostas, cupons] = await Promise.all([
    buscarPropostas({ status: "pendente" }).catch(() => []),
    buscarCupons({ status: "pendente" }).catch(() => []),
  ]);

  const listaPropostas = document.getElementById("fila-propostas-parceiros");
  if (listaPropostas) {
    listaPropostas.innerHTML = propostas.map((proposta) => `
      <li class="rank-item">
        <span class="rank-item__nome">${escaparHtml(nomeDoLocal(proposta.poiId))}</span>
        <span class="rank-item__nums">${Object.entries(proposta.campos || {})
          .map(([campo, valor]) => `${escaparHtml(campo)}: ${escaparHtml(valor)}`).join(" · ")}</span>
        <button type="button" class="btn btn--principal btn--mini" data-aprovar-proposta="${escaparHtml(proposta.id)}">Aprovar</button>
        <button type="button" class="btn btn--secundario btn--mini" data-rejeitar-proposta="${escaparHtml(proposta.id)}">Rejeitar</button>
      </li>`).join("") || '<li class="lista-vazia">Nenhuma proposta aguardando.</li>';

    const ligar = (atributo, aprovada) => {
      listaPropostas.querySelectorAll(`[${atributo}]`).forEach((botao) => {
        botao.addEventListener("click", async () => {
          const proposta = propostas.find((p) => p.id === botao.getAttribute(atributo));
          botao.disabled = true;
          try {
            await revisarProposta(proposta, aprovada);
            status(aprovada ? "Proposta aprovada e aplicada no local." : "Proposta rejeitada.");
            await renderizarFilas();
          } catch (erro) {
            console.error("[admin-parceiros] Falha na revisão:", erro);
            status("Não consegui revisar a proposta.", true);
            botao.disabled = false;
          }
        });
      });
    };
    ligar("data-aprovar-proposta", true);
    ligar("data-rejeitar-proposta", false);
  }

  const listaCupons = document.getElementById("fila-cupons-parceiros");
  if (listaCupons) {
    listaCupons.innerHTML = cupons.map((cupom) => `
      <li class="rank-item">
        <span class="rank-item__nome">${escaparHtml(nomeDoLocal(cupom.poiId))}</span>
        <span class="rank-item__nums">${escaparHtml(cupom.beneficio)}${cupom.validade ? ` · até ${escaparHtml(cupom.validade)}` : ""}</span>
        <button type="button" class="btn btn--principal btn--mini" data-aprovar-cupom="${escaparHtml(cupom.id)}">Aprovar</button>
        <button type="button" class="btn btn--secundario btn--mini" data-rejeitar-cupom="${escaparHtml(cupom.id)}">Rejeitar</button>
      </li>`).join("") || '<li class="lista-vazia">Nenhum cupom aguardando.</li>';

    const ligarCupom = (atributo, aprovado) => {
      listaCupons.querySelectorAll(`[${atributo}]`).forEach((botao) => {
        botao.addEventListener("click", async () => {
          botao.disabled = true;
          try {
            await revisarCupom(botao.getAttribute(atributo), aprovado);
            status(aprovado ? "Cupom aprovado — já aparece na página do local." : "Cupom rejeitado.");
            await renderizarFilas();
          } catch (erro) {
            console.error("[admin-parceiros] Falha ao revisar cupom:", erro);
            status("Não consegui revisar o cupom.", true);
            botao.disabled = false;
          }
        });
      });
    };
    ligarCupom("data-aprovar-cupom", true);
    ligarCupom("data-rejeitar-cupom", false);
  }
}

document.addEventListener("DOMContentLoaded", iniciar);
