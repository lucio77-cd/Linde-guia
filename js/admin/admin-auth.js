/**
 * admin-auth.js — js/admin/admin-auth.js
 *
 * ATUALIZADO: login real via Firebase Auth (antes era só senha local em
 * sessionStorage, o que fazia toda chamada do painel cair em
 * "permission-denied" — ver histórico em firestore.rules).
 *
 * Estratégia: uma ÚNICA conta de e-mail/senha do Firebase Auth,
 * compartilhada pela Secretaria de Turismo / ASTURTILIAS. O e-mail é fixo
 * aqui no código (não é segredo — quem protege o acesso é a senha da
 * conta, guardada só no Firebase Auth). O painel continua pedindo só a
 * senha, pra manter a mesma UX de antes.
 *
 * SETUP NECESSÁRIO (uma vez só, no Firebase Console):
 *   1. Authentication > Sign-in method > ativar "E-mail/senha".
 *   2. Authentication > Users > Add user, com o e-mail definido em
 *      EMAIL_ADMIN abaixo e a senha que a Secretaria vai usar.
 *   3. Copiar o UID gerado para esse usuário.
 *   4. Firestore > criar coleção "usuarios_admin" > documento com ID
 *      igual a esse UID (o conteúdo do documento pode ficar vazio, só a
 *      existência dele já libera ehAdmin() nas regras).
 *
 * Se precisar trocar a senha depois, isso é feito direto no Firebase
 * Console (Authentication > Users), sem precisar editar código.
 */
import { auth, db } from "../core/firebase-config.js";
import {
  signInWithEmailAndPassword,
  onAuthStateChanged,
  signOut,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  doc,
  getDoc,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// E-mail da conta de administrador criada no Firebase Auth (passo 2 do
// setup acima). Se a sua conta usa outro e-mail, troque aqui — o README
// explica como criar a conta e o documento usuarios_admin/{uid}.
const EMAIL_ADMIN = "admin@linde-guia.app";

function iniciarAuth() {
  const form = document.getElementById("form-senha");
  const inputSenha = document.getElementById("input-senha");
  const erroEl = document.getElementById("erro-senha");
  const btnSubmit = form.querySelector("button[type=submit]");

  // Fonte da verdade é o Firebase Auth, não mais o sessionStorage: se já
  // existe uma sessão válida (login anterior, ainda não expirado), libera
  // direto sem pedir senha de novo. Se não tem sessão, fica na tela de
  // senha até o submit abaixo logar com sucesso.
  onAuthStateChanged(auth, async (usuario) => {
    if (!usuario) return;
    // Sessão válida não basta: só libera a tela se existir o documento
    // usuarios_admin/{uid} (mesmo critério do ehAdmin() nas regras).
    // Sem isso, qualquer conta criada no Auth enxergaria o painel
    // (os dados continuam protegidos pelas regras, mas a interface não).
    try {
      const registro = await getDoc(doc(db, "usuarios_admin", usuario.uid));
      if (registro.exists()) {
        liberarAcesso();
        return;
      }
      console.warn("[admin-auth] Usuário sem registro em usuarios_admin.");
    } catch (erro) {
      console.error("[admin-auth] Não consegui conferir usuarios_admin:", erro);
    }
    erroEl.hidden = false;
    await signOut(auth).catch(() => {});
  });

  document.getElementById("btn-sair")?.addEventListener("click", async () => {
    try {
      await sair();
    } finally {
      window.location.reload();
    }
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    erroEl.hidden = true;
    btnSubmit.disabled = true;

    try {
      // onAuthStateChanged acima dispara liberarAcesso() assim que o login
      // for confirmado — não precisa chamar de novo aqui.
      await signInWithEmailAndPassword(auth, EMAIL_ADMIN, inputSenha.value);
    } catch (erro) {
      console.error("[admin-auth] Falha no login:", erro);
      erroEl.hidden = false;
      inputSenha.value = "";
      inputSenha.focus();
    } finally {
      btnSubmit.disabled = false;
    }
  });
}

function liberarAcesso() {
  document.getElementById("tela-senha").hidden = true;
  document.getElementById("conteudo-admin").hidden = false;
  document.dispatchEvent(new CustomEvent("linde-guia:admin-autenticado"));
}

// Usado pelo botão "Sair" do painel: desloga de verdade do Firebase Auth.
function sair() {
  return signOut(auth);
}

document.addEventListener("DOMContentLoaded", iniciarAuth);

export { sair };
