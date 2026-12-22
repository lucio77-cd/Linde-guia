// Praças e marcos são espaços abertos: não têm horário de funcionamento.
// Sem isso, um cadastro com os dias "fechado" tira o local das rotas.
// Para interditar um deles, use o status "Fechado temporariamente" no admin.
export function ehEspacoAberto({ nome = "", subcategoria = "" }) {
  return subcategoria === "praca" || subcategoria === "marco" || /^(praça|pórtico)\b/i.test(nome.trim());
}
