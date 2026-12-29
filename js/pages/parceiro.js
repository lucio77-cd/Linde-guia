/**
 * parceiro.js — Portal do Parceiro (pages/parceiro.html).
 * Login leve por e-mail/senha (conta criada pelo admin), propostas de
 * edição com aprovação, cupom com aprovação e validação de resgate.
 */
import { auth } from "../core/firebase-config.js";
import {
  onAuthStateChanged, sendPasswordResetEmail, signInWithEmailAndPassword, signOut,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { buscarPoiPorId } from "../data/pois-data.js";
import {
  buscarVinculoParceiro, criarPropostaEdicao, buscarPropostas,
  criarCupom, buscarCupons, validarResgate,
} from "../data/parceiros-data.js";
import { escaparHtml } from "../core/html-utils.js";

let usuarioAtual = null;
let vinculoAtual = null;

function status(texto) {
  const el = document.getElementById("portal-status");
  if (el) el.textContent = texto;
}

async function aoLogar(usuario) {
  usuarioAtual = usuario;
  document.getElementById("secao-login").hidden = Boolean(usuario);
  document.getElementById("secao-portal").hidden = !usuario;
  if (!usuario) return;

  try {
    vinculoAtual = await buscarVinculoParceiro(usuario.uid);
    if (!vinculoAtual) {
      status("Sua conta ainda não está vinculada a um estabelecimento. Fale com a Secretaria de Turismo.");
      return;
    }
    const poi = await buscarPoiPorId(vinculoAtual.poiId).catch(() => null);
    document.getElementById("portal-nome-local").textContent = poi?.nome || "Meu local";
    status("");
    await Promise.all([renderizarPropostas(), renderizarCupons()]);
  } catch (erro) {
    console.error("[parceiro] Falha ao abrir o portal:", erro);
    status("Não consegui abrir o portal. As regras novas do Firestore já foram publicadas?");
  }
}

async function renderizarPropostas() {
  const lista = document.getElementById("lista-minhas-propostas");
  const propostas = await buscarPropostas({ autorUid: usuarioAtual.uid }).catch(() => []);
  lista.innerHTML = propostas.map((p) =>
    `<li>${Object.keys(p.campos || {}).map(escaparHtml).join(", ")} — <strong>${escaparHtml(p.status)}</strong></li>`
  ).join("") || "<li>Nenhuma proposta ainda.</li>";
}

async function renderizarCupons() {
  const lista = document.getElementById("lista-meus-cupons");
  const cupons = await buscarCupons({ poiId: vinculoAtual.poiId }).catch(() => []);
  lista.innerHTML = cupons.map((c) =>
    `<li>${escaparHtml(c.beneficio)}${c.validade ? ` · até ${escaparHtml(c.validade)}` : ""} — <strong>${escaparHtml(c.status)}</strong></li>`
  ).join("") || "<li>Nenhum cupom ainda.</li>";
}

function iniciar() {
  const codigoDaUrl = new URLSearchParams(location.search).get("resgate");
  if (codigoDaUrl) {
    document.getElementById("campo-codigo-resgate").value = codigoDaUrl.toUpperCase();
  }

  document.getElementById("form-login-parceiro").addEventListener("submit", async (evento) => {
    evento.preventDefault();
    try {
      await signInWithEmailAndPassword(
        auth,
        document.getElementById("campo-parceiro-email").value.trim(),
        document.getElementById("campo-parceiro-senha").value
      );
    } catch {
      alert("E-mail ou senha incorretos.");
    }
  });

  document.getElementById("btn-senha-parceiro").addEventListener("click", async () => {
    const email = document.getElementById("campo-parceiro-email").value.trim();
    if (!email) { alert("Digite seu e-mail primeiro."); return; }
    try {
      await sendPasswordResetEmail(auth, email);
      alert("Se este e-mail tiver acesso, você vai receber um link para definir a senha.");
    } catch {
      alert("Não consegui enviar agora. Confira o e-mail e tente de novo.");
    }
  });

  document.getElementById("btn-sair-parceiro").addEventListener("click", () => signOut(auth));

  document.getElementById("form-validar-resgate").addEventListener("submit", async (evento) => {
    evento.preventDefault();
    if (!vinculoAtual) return;
    try {
      const { beneficio } = await validarResgate(
        document.getElementById("campo-codigo-resgate").value,
        vinculoAtual.poiId,
        usuarioAtual.uid
      );
      status(`Cupom validado e marcado como usado: ${beneficio}`);
      evento.target.reset();
    } catch (erro) {
      status(erro.message || "Não consegui validar o código.");
    }
  });

  document.getElementById("form-proposta").addEventListener("submit", async (evento) => {
    evento.preventDefault();
    if (!vinculoAtual) return;
    try {
      await criarPropostaEdicao({
        poiId: vinculoAtual.poiId,
        autorUid: usuarioAtual.uid,
        campos: {
          descricao_curta: document.getElementById("campo-proposta-descricao").value,
          endereco: document.getElementById("campo-proposta-endereco").value,
          whatsapp: document.getElementById("campo-proposta-whatsapp").value.replace(/\D/g, ""),
          instagram: document.getElementById("campo-proposta-instagram").value.replace(/^@/, ""),
        },
      });
      status("Proposta enviada. Ela entra no ar depois da aprovação da Secretaria.");
      evento.target.reset();
      await renderizarPropostas();
    } catch (erro) {
      status(erro.message || "Não consegui enviar a proposta.");
    }
  });

  document.getElementById("form-cupom").addEventListener("submit", async (evento) => {
    evento.preventDefault();
    if (!vinculoAtual) return;
    try {
      await criarCupom({
        poiId: vinculoAtual.poiId,
        autorUid: usuarioAtual.uid,
        beneficio: document.getElementById("campo-cupom-beneficio").value,
        validade: document.getElementById("campo-cupom-validade").value || null,
      });
      status("Cupom enviado para aprovação.");
      evento.target.reset();
      await renderizarCupons();
    } catch (erro) {
      status(erro.message || "Não consegui criar o cupom.");
    }
  });

  onAuthStateChanged(auth, aoLogar);
}

document.addEventListener("DOMContentLoaded", iniciar);
