/**
 * parceiros-data.js — js/data/parceiros-data.js
 * Portal do Parceiro (passo 8):
 *  - portais_parceiros/{poiId}: interruptor administrativo (ativo/módulos)
 *  - parceiros/{uid}: vínculo da conta do parceiro com o local
 *  - propostas_edicao/{id}: edição sugerida pelo parceiro, aprovada no admin
 *    (parceiro NUNCA escreve direto em pois)
 *  - cupons/{id}: benefício proposto pelo parceiro, aprovado no admin
 *  - resgates/{codigo}: código de uso único gerado pelo turista e
 *    validado pelo parceiro
 * Regras em data/firestore.rules — precisam de revisão e publicação
 * antes do primeiro parceiro real.
 */
import { db } from "../core/firebase-config.js";
import {
  addDoc, collection, doc, getDoc, getDocs, query, runTransaction,
  serverTimestamp, setDoc, updateDoc, where, writeBatch,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { gerarCodigoResgate, codigoValido, cupomUtilizavel } from "../core/cupom-utils.js";
import { chaveDiaBrasilia } from "../core/data-brasilia.js";
import { invalidarCache } from "./pois-data.js";

// ---------- Interruptor administrativo ----------
async function buscarTodosPortaisParceiros() {
  const snapshot = await getDocs(collection(db, "portais_parceiros"));
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
}

async function definirAtivacaoPortal(poiId, ativo, portalAtual = null) {
  if (typeof poiId !== "string" || !poiId.trim()) throw new Error("Estabelecimento inválido.");
  if (typeof ativo !== "boolean") throw new Error("Estado de ativação inválido.");
  const referencia = doc(db, "portais_parceiros", poiId);
  await setDoc(referencia, {
    poiId,
    ativo,
    modulosAtivos: Array.isArray(portalAtual?.modulosAtivos) && portalAtual.modulosAtivos.length > 0
      ? portalAtual.modulosAtivos
      : ["edicao", "cupom"],
    criadoEm: portalAtual?.criadoEm || serverTimestamp(),
    atualizadoEm: serverTimestamp(),
  }, { merge: true });
  const salvo = await getDoc(referencia);
  if (!salvo.exists()) throw new Error("Não foi possível confirmar a gravação do portal.");
  return { id: salvo.id, ...salvo.data() };
}

// ---------- Vínculo conta -> local ----------
async function buscarVinculoParceiro(uid) {
  const snap = await getDoc(doc(db, "parceiros", uid));
  return snap.exists() ? { uid, ...snap.data() } : null;
}

async function criarVinculoParceiro(uid, poiId, email) {
  await setDoc(doc(db, "parceiros", uid), {
    poiId, email: email || null, criadoEm: serverTimestamp(),
  });
}

// ---------- Propostas de edição (fila de moderação) ----------
const CAMPOS_PROPOSTA = ["descricao_curta", "endereco", "whatsapp", "instagram"];

async function criarPropostaEdicao({ poiId, autorUid, campos }) {
  const limpos = {};
  for (const campo of CAMPOS_PROPOSTA) {
    if (typeof campos?.[campo] === "string" && campos[campo].trim()) {
      limpos[campo] = campos[campo].trim().slice(0, 500);
    }
  }
  if (Object.keys(limpos).length === 0) throw new Error("Nenhum campo preenchido.");
  const ref = await addDoc(collection(db, "propostas_edicao"), {
    poiId, autorUid, campos: limpos, status: "pendente",
    criadoEm: serverTimestamp(), revisadoEm: null, motivo: null,
  });
  return ref.id;
}

async function buscarPropostas({ autorUid = null, status = null } = {}) {
  const filtros = [];
  if (autorUid) filtros.push(where("autorUid", "==", autorUid));
  if (status) filtros.push(where("status", "==", status));
  const snapshot = await getDocs(query(collection(db, "propostas_edicao"), ...filtros));
  return snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
}

async function revisarProposta(proposta, aprovada, motivo = null) {
  // Lote atômico: ou aplica no local E marca a proposta, ou nada.
  const lote = writeBatch(db);
  if (aprovada) {
    lote.update(doc(db, "pois", proposta.poiId), {
      ...proposta.campos,
      atualizadoEm: new Date().toISOString(),
    });
  }
  lote.update(doc(db, "propostas_edicao", proposta.id), {
    status: aprovada ? "aprovada" : "rejeitada",
    revisadoEm: serverTimestamp(),
    motivo: motivo || null,
  });
  await lote.commit();
  if (aprovada) invalidarCache();
}

// ---------- Cupons ----------
async function criarCupom({ poiId, autorUid, beneficio, validade }) {
  if (!beneficio?.trim()) throw new Error("Descreva o benefício do cupom.");
  const ref = await addDoc(collection(db, "cupons"), {
    poiId, autorUid,
    beneficio: beneficio.trim().slice(0, 200),
    validade: validade || null,
    status: "pendente",
    criadoEm: serverTimestamp(), revisadoEm: null,
  });
  return ref.id;
}

async function buscarCupons({ poiId = null, status = null } = {}) {
  const filtros = [];
  if (poiId) filtros.push(where("poiId", "==", poiId));
  if (status) filtros.push(where("status", "==", status));
  const snapshot = await getDocs(query(collection(db, "cupons"), ...filtros));
  return snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
}

async function revisarCupom(cupomId, aprovado) {
  await updateDoc(doc(db, "cupons", cupomId), {
    status: aprovado ? "aprovado" : "rejeitado",
    revisadoEm: serverTimestamp(),
  });
}

// ---------- Resgate de uso único ----------
// Sem ler antes: o turista não tem permissão de leitura em resgates (nem de
// um código que não existe). Se o código já existir, a escrita vira "update",
// as regras negam e tentamos outro.
async function gerarResgate(cupom) {
  for (let tentativa = 0; tentativa < 3; tentativa++) {
    const codigo = gerarCodigoResgate();
    try {
      await setDoc(doc(db, "resgates", codigo), {
        cupomId: cupom.id, poiId: cupom.poiId,
        usado: false, criadoEm: serverTimestamp(),
        usadoEm: null, validadoPor: null,
      });
      return codigo;
    } catch (erro) {
      if (erro.code !== "permission-denied") throw erro;
    }
  }
  throw new Error("Não consegui gerar um código agora. Tente de novo.");
}

async function validarResgate(codigo, poiIdDoParceiro, uid) {
  const limpo = String(codigo || "").trim().toUpperCase();
  if (!codigoValido(limpo)) throw new Error("Código inválido. São 8 letras e números.");
  const ref = doc(db, "resgates", limpo);
  try {
    return await runTransaction(db, async (transacao) => {
      const snap = await transacao.get(ref);
      if (!snap.exists()) throw new Error("Código não encontrado.");
      const resgate = snap.data();
      if (resgate.poiId !== poiIdDoParceiro) throw new Error("Este código é de outro estabelecimento.");
      if (resgate.usado) throw new Error("Este código já foi usado.");
      const cupom = await transacao.get(doc(db, "cupons", resgate.cupomId));
      if (!cupom.exists() || !cupomUtilizavel(cupom.data(), chaveDiaBrasilia())) {
        throw new Error("Este cupom venceu ou não está mais aprovado.");
      }
      transacao.update(ref, { usado: true, usadoEm: serverTimestamp(), validadoPor: uid });
      return { cupomId: resgate.cupomId, beneficio: cupom.data().beneficio };
    });
  } catch (erro) {
    // Código inexistente ou de outro local: as regras negam a própria leitura.
    if (erro.code === "permission-denied") {
      throw new Error("Código não encontrado para este estabelecimento.");
    }
    throw erro;
  }
}

export {
  CAMPOS_PROPOSTA,
  buscarTodosPortaisParceiros, definirAtivacaoPortal,
  buscarVinculoParceiro, criarVinculoParceiro,
  criarPropostaEdicao, buscarPropostas, revisarProposta,
  criarCupom, buscarCupons, revisarCupom,
  gerarResgate, validarResgate,
};
