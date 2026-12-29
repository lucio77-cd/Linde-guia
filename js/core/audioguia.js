/**
 * audioguia.js — js/core/audioguia.js
 * Audioguia começando pequeno (passo 10): leitura em voz alta, pelo
 * próprio aparelho (speechSynthesis), da descrição JÁ cadastrada do
 * local — nenhum texto novo é inventado. A transcrição é o mesmo texto,
 * visível na página. Frases que parecem nota interna de curadoria são
 * descartadas, como no "Você sabia?" (curiosidade.js).
 */
const PADRAO_NOTA_INTERNA =
  /aguardando|confirm|recomend|curadoria|cadastr|admin|revis[ãa]o|manuten[çc][ãa]o/i;

function textoDoAudioguia(poi) {
  const bruto = (poi?.descricaoLonga || poi?.descricaoCurta || "").trim();
  if (!bruto) return null;
  const frases = bruto
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?])\s+/)
    .map((f) => f.trim())
    .filter((f) => f && !PADRAO_NOTA_INTERNA.test(f));
  const texto = frases.join(" ").trim();
  return texto.length >= 25 ? texto : null;
}

function audioguiaDisponivel() {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

/**
 * Controla a leitura. estados: parado | falando | pausado.
 * aoMudarEstado(estado) atualiza os botões da página.
 */
function criarAudioguia({ texto, idioma = "pt-BR", aoMudarEstado = () => {} }) {
  let estado = "parado";
  const mudar = (novo) => { estado = novo; aoMudarEstado(estado); };

  return {
    get estado() { return estado; },
    ouvir() {
      if (!audioguiaDisponivel() || !texto) return;
      if (estado === "pausado") {
        window.speechSynthesis.resume();
        mudar("falando");
        return;
      }
      window.speechSynthesis.cancel();
      const fala = new SpeechSynthesisUtterance(texto);
      fala.lang = idioma;
      const voz = window.speechSynthesis.getVoices()
        .find((v) => v.lang?.toLowerCase().startsWith(idioma.slice(0, 2)));
      if (voz) fala.voice = voz;
      fala.onend = () => mudar("parado");
      fala.onerror = () => mudar("parado");
      window.speechSynthesis.speak(fala);
      mudar("falando");
    },
    pausar() {
      if (estado !== "falando") return;
      window.speechSynthesis.pause();
      mudar("pausado");
    },
    parar() {
      if (!audioguiaDisponivel()) return;
      window.speechSynthesis.cancel();
      mudar("parado");
    },
  };
}

export { textoDoAudioguia, audioguiaDisponivel, criarAudioguia };
